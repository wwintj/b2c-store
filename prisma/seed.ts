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
      name: "B2C Store",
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

async function main() {
  await seedSystemSettings();
  await seedSuperAdmin();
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
