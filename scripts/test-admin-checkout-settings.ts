import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function run() {
  const [
    overview,
    subnav,
    currencyPage,
    shippingPage,
    taxPage,
    orderActions,
    paymentSubnav,
    couponsPage
  ] = await Promise.all([
    readFile("src/app/admin/checkout-settings/page.tsx", "utf8"),
    readFile("src/components/admin/checkout-settings-subnav.tsx", "utf8"),
    readFile("src/app/admin/settings/currency/page.tsx", "utf8"),
    readFile("src/app/admin/shipping/page.tsx", "utf8"),
    readFile("src/app/admin/tax/page.tsx", "utf8"),
    readFile("src/lib/order-actions.ts", "utf8"),
    readFile("src/components/admin/payment-settings-form.tsx", "utf8"),
    readFile("src/app/admin/coupons/page.tsx", "utf8")
  ]);

  assert.ok(overview.includes('await requireSuperAdmin("/admin/checkout-settings")'));
  assert.ok(overview.includes("getCurrencySettings()"));
  assert.ok(overview.includes("getShippingSettings()"));
  assert.ok(overview.includes("getTaxSettings()"));
  assert.ok(overview.includes('title="结账与计费"'));
  for (const label of [
    "基础币种",
    "默认显示币种",
    "启用币种",
    "默认运费",
    "配送币种",
    "国家 / 地区规则",
    "满额包邮",
    "默认税率",
    "商品价格",
    "配送费计税",
    "订单金额计算顺序",
    "优惠码折扣"
  ]) {
    assert.ok(overview.includes(label), `checkout overview must include ${label}`);
  }
  for (const forbidden of ["saveCurrency", "saveShipping", "saveTax", "updateCurrency", "updateShipping", "updateTax"]) {
    assert.equal(overview.includes(forbidden), false, "checkout overview must remain read-only");
  }

  assert.ok(subnav.includes('aria-label="结账与计费设置"'));
  assert.ok(subnav.includes('aria-current={active ? "page" : undefined}'));
  assert.ok(subnav.includes("flex flex-wrap"));
  const expectedTabs = [
    ["/admin/checkout-settings", "结账概览"],
    ["/admin/settings/currency", "货币与汇率"],
    ["/admin/shipping", "配送"],
    ["/admin/tax", "税费"]
  ];
  for (const [href, label] of expectedTabs) {
    assert.ok(subnav.includes(`{ href: "${href}", label: "${label}" }`));
  }

  for (const source of [currencyPage, shippingPage, taxPage]) {
    assert.ok(source.includes('import { CheckoutSettingsSubnav } from "@/components/admin/checkout-settings-subnav"'));
    assert.ok(source.includes("<CheckoutSettingsSubnav />"));
  }
  assert.ok(currencyPage.includes('title="货币与汇率"'));
  assert.ok(shippingPage.includes('title="配送设置"'));
  assert.ok(shippingPage.includes("配置默认运费、满额包邮"));
  assert.ok(taxPage.includes('title="税费设置"'));
  assert.ok(taxPage.includes("配置默认税率、价格含税、运费计税"));

  const priceConversionIndex = orderActions.indexOf("getProductPriceForCurrency");
  const shippingIndex = orderActions.indexOf("calculateShipping({");
  const taxIndex = orderActions.indexOf("calculateTax({");
  const discountIndex = orderActions.indexOf("const discountCents");
  const totalIndex = orderActions.indexOf("const totalCents");
  assert.ok(priceConversionIndex >= 0 && priceConversionIndex < shippingIndex);
  assert.ok(shippingIndex < taxIndex && taxIndex < discountIndex && discountIndex < totalIndex);

  for (const label of ["支付概览", "Stripe", "PayPal", "支付宝", "微信支付"]) {
    assert.ok(paymentSubnav.includes(`label: "${label}"`), `payment workspace must retain ${label}`);
  }
  assert.ok(couponsPage.includes('callbackUrl="/admin/coupons"'));
  assert.ok(couponsPage.includes("prisma.coupon.findMany"));

  console.log("Admin checkout settings checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
