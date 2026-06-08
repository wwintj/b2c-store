"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

function parseSortOrder(value: FormDataEntryValue | null) {
  const parsed = Number(text(value));
  return Number.isFinite(parsed) ? parsed : 0;
}

function parsePriceCents(value: FormDataEntryValue | null) {
  const amount = Number(text(value));
  return BigInt(Math.max(0, Math.round((Number.isFinite(amount) ? amount : 0) * 100)));
}

function redirectWithError(path: string, error: string) {
  redirect(`${path}?error=${encodeURIComponent(error)}`);
}

export async function saveCategory(formData: FormData) {
  await requireSuperAdmin("/admin/categories");

  const id = text(formData.get("id"));
  const name = text(formData.get("name"));
  const slug = text(formData.get("slug"));
  const description = text(formData.get("description"));
  const sortOrder = parseSortOrder(formData.get("sortOrder"));
  const isActive = text(formData.get("status")) === "active";

  if (!name || !slug) {
    redirectWithError("/admin/categories", "missing_required_fields");
  }

  try {
    await prisma.$transaction(async (tx) => {
      const category = id
        ? await tx.category.update({
            where: { id },
            data: {
              slug,
              sortOrder,
              isActive
            }
          })
        : await tx.category.create({
            data: {
              slug,
              sortOrder,
              isActive
            }
          });

      await tx.categoryTranslation.upsert({
        where: {
          categoryId_locale: {
            categoryId: category.id,
            locale: "en"
          }
        },
        update: {
          name,
          description: description || null
        },
        create: {
          categoryId: category.id,
          locale: "en",
          name,
          description: description || null
        }
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirectWithError("/admin/categories", "slug_exists");
    }

    throw error;
  }

  revalidatePath("/admin/categories");
  revalidatePath("/products");
  redirect("/admin/categories");
}

export async function deleteCategory(formData: FormData) {
  await requireSuperAdmin("/admin/categories");

  const id = text(formData.get("id"));
  if (!id) {
    redirectWithError("/admin/categories", "missing_required_fields");
  }

  const productCount = await prisma.product.count({
    where: {
      categoryId: id
    }
  });

  if (productCount > 0) {
    redirectWithError("/admin/categories", "category_has_products");
  }

  await prisma.category.delete({
    where: {
      id
    }
  });

  revalidatePath("/admin/categories");
  redirect("/admin/categories");
}

export async function toggleCategoryStatus(formData: FormData) {
  await requireSuperAdmin("/admin/categories");

  const id = text(formData.get("id"));
  if (!id) {
    redirectWithError("/admin/categories", "missing_required_fields");
  }

  const isActive = text(formData.get("isActive")) === "true";

  await prisma.category.update({
    where: {
      id
    },
    data: {
      isActive
    }
  });

  revalidatePath("/admin/categories");
  redirect("/admin/categories");
}

export async function saveProduct(formData: FormData) {
  await requireSuperAdmin("/admin/products");

  const id = text(formData.get("id"));
  const title = text(formData.get("title"));
  const slug = text(formData.get("slug"));
  const type = text(formData.get("productType"));
  const categoryId = text(formData.get("categoryId")) || null;
  const basePriceCents = parsePriceCents(formData.get("basePrice"));
  const currency = text(formData.get("currency")) || "USD";
  const shortDescription = text(formData.get("shortDescription"));
  const description = text(formData.get("description"));
  const status = text(formData.get("status"));
  const imageUrl = text(formData.get("imageUrl"));
  const sortOrder = parseSortOrder(formData.get("sortOrder"));

  if (!title || !slug || !["PHYSICAL", "DIGITAL", "SERVICE"].includes(type)) {
    redirectWithError("/admin/products", "missing_required_fields");
  }

  try {
    await prisma.$transaction(async (tx) => {
      const product = id
        ? await tx.product.update({
            where: { id },
            data: {
              categoryId,
              slug,
              type: type as "PHYSICAL" | "DIGITAL" | "SERVICE",
              status: status === "ACTIVE" || status === "ARCHIVED" ? status : "DRAFT",
              basePriceCents,
              currency,
              metadata: {
                sortOrder
              }
            }
          })
        : await tx.product.create({
            data: {
              categoryId,
              slug,
              type: type as "PHYSICAL" | "DIGITAL" | "SERVICE",
              status: status === "ACTIVE" || status === "ARCHIVED" ? status : "DRAFT",
              basePriceCents,
              currency,
              metadata: {
                sortOrder
              }
            }
          });

      await tx.productTranslation.upsert({
        where: {
          productId_locale: {
            productId: product.id,
            locale: "en"
          }
        },
        update: {
          name: title,
          shortDescription: shortDescription || null,
          description: description || null
        },
        create: {
          productId: product.id,
          locale: "en",
          name: title,
          shortDescription: shortDescription || null,
          description: description || null
        }
      });

      await tx.productImage.deleteMany({
        where: {
          productId: product.id
        }
      });

      if (imageUrl) {
        await tx.productImage.create({
          data: {
            productId: product.id,
            url: imageUrl,
            alt: title,
            sortOrder: 0
          }
        });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      redirectWithError("/admin/products", "slug_exists");
    }

    throw error;
  }

  revalidatePath("/admin/products");
  revalidatePath("/products");
  redirect("/admin/products");
}

export async function deleteProduct(formData: FormData) {
  await requireSuperAdmin("/admin/products");

  const id = text(formData.get("id"));
  if (!id) {
    redirectWithError("/admin/products", "missing_required_fields");
  }

  await prisma.product.delete({
    where: {
      id
    }
  });

  revalidatePath("/admin/products");
  revalidatePath("/products");
  redirect("/admin/products");
}

export async function toggleProductStatus(formData: FormData) {
  await requireSuperAdmin("/admin/products");

  const id = text(formData.get("id"));
  if (!id) {
    redirectWithError("/admin/products", "missing_required_fields");
  }

  const status = text(formData.get("status")) === "ACTIVE" ? "ACTIVE" : "DRAFT";

  await prisma.product.update({
    where: {
      id
    },
    data: {
      status
    }
  });

  revalidatePath("/admin/products");
  revalidatePath("/products");
  redirect("/admin/products");
}
