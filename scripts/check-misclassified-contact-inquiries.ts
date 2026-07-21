import {
  parseProductInquiryMessage,
  parseProductInquiryNotificationContext
} from "../src/lib/contact-product-context";

type Candidate = {
  id: string;
  createdAt: Date;
  userId: string | null;
  name: string;
  email: string;
  subject: string | null;
  message: string;
};

type Classification = {
  type: "product_inquiry" | "contact_us" | "unclear";
  productTitle?: string;
  productSlug?: string;
  sourcePath?: string;
};

const sampleLimit = 10;

function classify(message: string): Classification {
  const product = parseProductInquiryMessage(message);
  const source = parseProductInquiryNotificationContext(message);

  if (product.context || source.isProductInquiry) {
    return {
      type: "product_inquiry",
      productTitle: product.context?.productTitle || source.productTitle,
      productSlug: product.context?.productSlug || source.productSlug,
      sourcePath: product.context?.sourcePath || source.sourcePath
    };
  }

  if (source.sourceLocale || source.sourcePath) {
    return {
      type: "contact_us",
      sourcePath: source.sourcePath
    };
  }

  return { type: "unclear" };
}

function maskEmail(email: string) {
  const [localPart = "", domain = ""] = email.trim().split("@", 2);
  if (!domain) return "(invalid email)";

  const visible = localPart.slice(0, Math.min(2, localPart.length));
  return `${visible}${"*".repeat(Math.max(3, localPart.length - visible.length))}@${domain}`;
}

function printSamples(label: string, samples: Array<{ record: Candidate; classification: Classification }>) {
  console.log(`\n${label}（最多 ${sampleLimit} 条）`);

  if (samples.length === 0) {
    console.log("  无");
    return;
  }

  console.table(samples.map(({ record, classification }) => ({
    id: record.id,
    createdAt: record.createdAt.toISOString(),
    userId: record.userId,
    name: record.name,
    email: maskEmail(record.email),
    subject: record.subject || "",
    type: classification.type,
    productTitle: classification.productTitle || "",
    productSlug: classification.productSlug || "",
    sourcePath: classification.sourcePath || ""
  })));
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("缺少 DATABASE_URL，无法执行历史 Contact 询盘只读检查。");
    process.exitCode = 1;
    return;
  }

  const { prisma } = await import("../src/lib/prisma");

  try {
    const candidates = await prisma.contactMessage.findMany({
      where: {
        userId: { not: null }
      },
      orderBy: {
        createdAt: "desc"
      },
      select: {
        id: true,
        createdAt: true,
        userId: true,
        name: true,
        email: true,
        subject: true,
        message: true
      }
    });

    const grouped = {
      product_inquiry: [] as Array<{ record: Candidate; classification: Classification }>,
      contact_us: [] as Array<{ record: Candidate; classification: Classification }>,
      unclear: [] as Array<{ record: Candidate; classification: Classification }>
    };
    const counts = {
      product_inquiry: 0,
      contact_us: 0,
      unclear: 0
    };

    for (const record of candidates) {
      const classification = classify(record.message);
      counts[classification.type] += 1;
      if (grouped[classification.type].length < sampleLimit) {
        grouped[classification.type].push({ record, classification });
      }
    }

    console.log("Contact 询盘历史归类只读检查");
    console.log(`已扫描 userId 非空记录：${candidates.length}`);
    console.log(`疑似错误归类总数：${counts.product_inquiry + counts.contact_us}`);
    console.log(`商品咨询数量：${counts.product_inquiry}`);
    console.log(`普通 Contact Us 数量：${counts.contact_us}`);
    console.log(`无法明确识别数量：${counts.unclear}`);

    printSamples("商品咨询样本", grouped.product_inquiry);
    printSamples("普通 Contact Us 样本", grouped.contact_us);
    printSamples("无法明确识别样本", grouped.unclear);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Contact 询盘历史归类只读检查失败：", error instanceof Error ? error.message : "未知错误");
  process.exitCode = 1;
});
