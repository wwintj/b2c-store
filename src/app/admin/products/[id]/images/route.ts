import { randomUUID } from "crypto";
import path from "path";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { writeAuditLog } from "@/lib/admin/audit-log";
import { prisma } from "@/lib/prisma";
import { generateImageVariants } from "@/lib/media-image-variants";
import { saveMediaImageManifestEntry } from "@/lib/media-image-manifest";
import { saveUploadedFile } from "@/lib/uploads/file-storage";

async function requireActiveSuperAdmin() {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  return prisma.user.findFirst({
    where: {
      id: session.user.id,
      role: "super_admin",
      status: "active"
    },
    select: {
      id: true
    }
  });
}

async function saveProductImageFile(file: File) {
  const metadata = await saveUploadedFile(file, "productImage", path.join("uploads", "products", "images"));

  return {
    id: randomUUID(),
    fileName: metadata.originalFileName,
    originalFileName: metadata.originalFileName,
    storedFileName: metadata.storedFileName,
    url: metadata.url,
    contentType: metadata.mimeType,
    mimeType: metadata.mimeType,
    size: metadata.size
  };
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireActiveSuperAdmin();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const { id: productId } = await params;
  const formData = await request.formData();
  const file = formData.get("imageFile");
  const imageFile = file instanceof File && file.name && file.size > 0 ? file : null;

  if (!imageFile) {
    return NextResponse.json({ ok: false, error: "missing_required_fields" }, { status: 400 });
  }

  try {
    const uploadedImage = await saveProductImageFile(imageFile);
    let imageOptimization = null;
    try {
      imageOptimization = await generateImageVariants(uploadedImage.url);
      if (imageOptimization) {
        await saveMediaImageManifestEntry(uploadedImage.url, imageOptimization);
      }
    } catch (error) {
      console.warn("Product image optimization failed; using original upload", error);
    }
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        slug: true,
        translations: true,
        _count: {
          select: {
            images: true
          }
        }
      }
    });

    if (!product) {
      return NextResponse.json({ ok: false, error: "product_not_found" }, { status: 404 });
    }

    const title = product.translations.find((item) => item.locale === "en")?.name ?? product.slug;
    const image = await prisma.productImage.create({
      data: {
        productId,
        url: uploadedImage.url,
        alt: title,
        sortOrder: product._count.images,
        isPrimary: product._count.images === 0,
        metadata: {
          originalFileName: uploadedImage.originalFileName,
          storedFileName: uploadedImage.storedFileName,
          mimeType: uploadedImage.mimeType,
          size: uploadedImage.size,
          displayName: uploadedImage.originalFileName,
          imageOptimization
        }
      }
    });

    await writeAuditLog({
      action: "update_product_images",
      entityType: "product",
      entityId: productId,
      entityLabel: title,
      after: {
        imageUrl: uploadedImage.url,
        originalFileName: uploadedImage.originalFileName,
        mimeType: uploadedImage.mimeType,
        size: uploadedImage.size
      }
    });

    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${productId}/edit`);
    revalidatePath("/products");

    return NextResponse.json({ ok: true, imageId: image.id, url: image.url });
  } catch (error) {
    if (
      error instanceof Error &&
      ["unsupported_file_type", "file_too_large", "invalid_file_content", "invalid_file_name", "invalid_file_path"].includes(error.message)
    ) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: false, error: "upload_failed" }, { status: 500 });
  }
}
