import { PrismaClient, type Prisma } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

const defaultSettings: Array<{
  key: string;
  value: Prisma.InputJsonValue;
  description: string;
}> = [
  {
    key: "store.profile",
    value: {
      name: process.env.NEXT_PUBLIC_SITE_NAME?.trim() || "Online Store",
      defaultLocale: "en",
      supportedLocales: ["zh", "en", "es", "fr", "ru", "ar"]
    },
    description: "Basic storefront profile and locale defaults."
  },
  {
    key: "checkout.providers",
    value: {
      stripe: true,
      paypal: true,
      alipay: false,
      wechatPay: false
    },
    description: "Checkout provider feature flags."
  },
  {
    key: "storage.paths",
    value: {
      uploadBaseDir: "/var/lib/b2c-store",
      productImageDir: "/var/lib/b2c-store/uploads/products/images",
      digitalFileDir: "/var/lib/b2c-store/private/digital-files",
      tempUploadDir: "/var/lib/b2c-store/temp/uploads"
    },
    description: "Reserved local file storage paths."
  }
];

async function seedSystemSettings() {
  for (const setting of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: {
        key: setting.key
      },
      update: {
        value: setting.value,
        description: setting.description
      },
      create: setting
    });
  }
}

async function seedSuperAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME?.trim() || "Super Admin";

  if (!email || !password) {
    console.log("Skipping super_admin seed: SEED_ADMIN_EMAIL or SEED_ADMIN_PASSWORD is missing.");
    return;
  }

  const passwordHash = await hashPassword(password);

  await prisma.user.upsert({
    where: {
      email
    },
    update: {
      name,
      passwordHash,
      role: "super_admin",
      status: "active"
    },
    create: {
      email,
      name,
      passwordHash,
      role: "super_admin",
      status: "active",
      emailVerifiedAt: new Date()
    }
  });
}

async function upsertCategory({
  slug,
  name,
  description,
  sortOrder
}: {
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}) {
  const category = await prisma.category.upsert({
    where: {
      slug
    },
    update: {
      sortOrder,
      isActive: true
    },
    create: {
      slug,
      sortOrder,
      isActive: true
    }
  });

  await prisma.categoryTranslation.upsert({
    where: {
      categoryId_locale: {
        categoryId: category.id,
        locale: "en"
      }
    },
    update: {
      name,
      slug,
      description
    },
    create: {
      categoryId: category.id,
      locale: "en",
      name,
      slug,
      description
    }
  });

  return category;
}

async function upsertProduct({
  slug,
  title,
  shortDescription,
  description,
  type,
  categoryId,
  basePriceCents,
  sortOrder
}: {
  slug: string;
  title: string;
  shortDescription: string;
  description: string;
  type: "PHYSICAL" | "DIGITAL" | "SERVICE";
  categoryId: string;
  basePriceCents: bigint;
  sortOrder: number;
}) {
  const product = await prisma.product.upsert({
    where: {
      slug
    },
    update: {
      categoryId,
      type,
      status: "ACTIVE",
      basePriceCents,
      currency: "USD",
      metadata: {
        sortOrder
      }
    },
    create: {
      categoryId,
      slug,
      type,
      status: "ACTIVE",
      basePriceCents,
      currency: "USD",
      metadata: {
        sortOrder
      }
    }
  });

  await prisma.productTranslation.upsert({
    where: {
      productId_locale: {
        productId: product.id,
        locale: "en"
      }
    },
    update: {
      name: title,
      slug,
      shortDescription,
      description
    },
    create: {
      productId: product.id,
      locale: "en",
      name: title,
      slug,
      shortDescription,
      description
    }
  });

  return product;
}

async function seedCatalogSamples() {
  const physicalCategory = await upsertCategory({
    slug: "physical-products",
    name: "Physical Products",
    description: "Sample category for shippable products.",
    sortOrder: 10
  });
  const digitalCategory = await upsertCategory({
    slug: "digital-products",
    name: "Digital Products",
    description: "Sample category for digital downloads.",
    sortOrder: 20
  });
  const servicesCategory = await upsertCategory({
    slug: "services",
    name: "Services",
    description: "Sample category for service products.",
    sortOrder: 30
  });

  await upsertProduct({
    slug: "sample-physical-product",
    title: "Sample Physical Product",
    shortDescription: "A sample shippable product for storefront testing.",
    description: "This placeholder product demonstrates the product listing and detail page layout.",
    type: "PHYSICAL",
    categoryId: physicalCategory.id,
    basePriceCents: BigInt(1999),
    sortOrder: 10
  });
  await upsertProduct({
    slug: "sample-digital-download",
    title: "Sample Digital Download",
    shortDescription: "A sample digital product for storefront testing.",
    description: "Digital delivery and protected file access will be implemented in a later phase.",
    type: "DIGITAL",
    categoryId: digitalCategory.id,
    basePriceCents: BigInt(999),
    sortOrder: 20
  });
  await upsertProduct({
    slug: "sample-consultation-service",
    title: "Sample Consultation Service",
    shortDescription: "A sample service product for storefront testing.",
    description: "Scheduling and service fulfillment are placeholders for a future phase.",
    type: "SERVICE",
    categoryId: servicesCategory.id,
    basePriceCents: BigInt(4900),
    sortOrder: 30
  });
}

async function main() {
  await seedSystemSettings();
  await seedSuperAdmin();
  await seedCatalogSamples();
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
