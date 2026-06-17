import { StorefrontShell } from "@/components/storefront-shell";
import type { Locale } from "@/i18n/routing";

export type PolicyPageKey =
  | "privacy-policy"
  | "terms-of-service"
  | "shipping-policy"
  | "refund-policy"
  | "payment-policy";

type PolicySection = {
  title: string;
  body: string;
};

type PolicyPage = {
  title: string;
  description: string;
  sections: PolicySection[];
};

export const policyPages: Record<PolicyPageKey, PolicyPage> = {
  "privacy-policy": {
    title: "Privacy Policy",
    description: "How we collect, use, retain, and protect information when you use our website and store.",
    sections: [
      {
        title: "What information we collect",
        body: "We may collect information you provide directly, such as your name, email address, phone number, shipping details, account information, contact form messages, and order details. We may also collect technical information such as IP address, browser type, device information, pages visited, and basic usage data."
      },
      {
        title: "How we use information",
        body: "We use information to operate the website, process orders, provide customer support, respond to inquiries, improve our services, prevent fraud, and comply with legal or operational requirements."
      },
      {
        title: "Cookies and analytics",
        body: "Our website may use cookies or similar technologies for essential site functions, account sessions, checkout, analytics, security, and performance. You can adjust cookie preferences in your browser, but some features may not work correctly without required cookies."
      },
      {
        title: "Order and payment information",
        body: "Order and payment-related information is used to process purchases, confirm payment status, prevent abuse, and provide support. Payment details may be processed by third-party payment providers shown at checkout. We do not intentionally publish or expose private payment credentials."
      },
      {
        title: "Data retention",
        body: "We retain information for as long as reasonably necessary to provide services, maintain business records, resolve disputes, comply with applicable requirements, and protect the security of the store."
      },
      {
        title: "Contact information",
        body: "If you have questions about this Privacy Policy or want to contact us about your information, please use the contact details or contact form available on our Contact Us page."
      }
    ]
  },
  "terms-of-service": {
    title: "Terms of Service",
    description: "General terms for using this website, browsing products, creating accounts, and placing orders.",
    sections: [
      {
        title: "Website use",
        body: "You agree to use this website only for lawful purposes and in a way that does not interfere with the security, availability, or normal operation of the store."
      },
      {
        title: "Product information",
        body: "We aim to keep product information, images, pricing, and availability accurate, but errors or updates may occur. Product details may be changed or corrected without prior notice."
      },
      {
        title: "Orders and payment",
        body: "Orders are subject to acceptance, availability, payment confirmation, and any required review. Available payment methods are shown at checkout. We may contact you if additional information is required to process an order."
      },
      {
        title: "Account responsibility",
        body: "If you create an account, you are responsible for keeping your login information secure and for activity under your account. Please contact us promptly if you believe your account has been accessed without permission."
      },
      {
        title: "Limitation of liability",
        body: "To the extent permitted by applicable law, we are not responsible for indirect, incidental, or consequential losses arising from website use, delayed access, product availability changes, or third-party service interruptions."
      },
      {
        title: "Changes to terms",
        body: "We may update these Terms of Service from time to time. Continued use of the website after updates means you accept the revised terms."
      },
      {
        title: "Contact information",
        body: "If you have questions about these terms, please contact us through the Contact Us page."
      }
    ]
  },
  "shipping-policy": {
    title: "Shipping Policy",
    description: "General information about order processing, shipping options, tracking, and delivery issues.",
    sections: [
      {
        title: "Order processing time",
        body: "Orders are typically reviewed and processed after order submission and payment confirmation where applicable. Processing time may vary depending on product availability, order volume, destination, and manual payment review."
      },
      {
        title: "Shipping methods",
        body: "Available shipping methods, if applicable, are shown during checkout or confirmed by our team. Some products or services may not require physical shipping."
      },
      {
        title: "Shipping regions",
        body: "Shipping availability may vary by destination, product type, carrier limitations, and local regulations. If we cannot ship to your address, we will contact you to discuss available options."
      },
      {
        title: "Tracking information",
        body: "When tracking information is available, it may be provided by email, account order details, or customer support after shipment has been arranged."
      },
      {
        title: "Delays and incorrect addresses",
        body: "Delivery may be delayed by customs, carrier issues, weather, incorrect address information, or other events outside our control. Please ensure your shipping address and contact information are accurate before placing an order."
      },
      {
        title: "Contact support",
        body: "If you have questions about shipping or need help with an order, please contact us through the Contact Us page."
      }
    ]
  },
  "refund-policy": {
    title: "Refund Policy",
    description: "General guidance about return and refund requests, eligibility, review, and timing.",
    sections: [
      {
        title: "Return and refund eligibility",
        body: "Refund or return eligibility depends on the product type, order status, payment status, condition of the item, and the reason for the request. Requests are reviewed case by case."
      },
      {
        title: "Non-returnable items",
        body: "Some items may not be returnable, including customized products, used or damaged items, digital goods after access or delivery, services already provided, clearance items, or products restricted by hygiene, safety, or legal requirements."
      },
      {
        title: "How to request a return/refund",
        body: "To request a return or refund, contact us with your order number, email address, reason for the request, and any relevant photos or details. We may ask for additional information before approving a request."
      },
      {
        title: "Inspection and approval",
        body: "Returned products may need to be inspected before a refund is approved. Approval is not guaranteed until the request and any returned item have been reviewed."
      },
      {
        title: "Refund timing",
        body: "Approved refunds are processed using an appropriate method based on the original payment method and operational requirements. Processing times may vary by payment provider or bank."
      },
      {
        title: "Contact support",
        body: "If you have questions about returns or refunds, please contact us through the Contact Us page."
      }
    ]
  },
  "payment-policy": {
    title: "Payment Policy",
    description: "General payment terms, payment confirmation, manual payment handling, currency, and security notes.",
    sections: [
      {
        title: "Accepted payment methods",
        body: "Available payment methods are shown at checkout and may vary by country, currency, order type, and store configuration. The store may support card payments, PayPal, manual payment, or QR-based payment methods when enabled."
      },
      {
        title: "Manual payment / QR payment",
        body: "If manual payment or QR payment is available at checkout, please follow the displayed instructions carefully. Orders using manual payment may remain pending until payment proof or payment confirmation has been reviewed."
      },
      {
        title: "Payment confirmation",
        body: "An order may require payment confirmation before processing begins. If payment information is incomplete or cannot be verified, we may contact you or place the order on hold."
      },
      {
        title: "Failed or pending payments",
        body: "If a payment fails, expires, or remains pending, the order may not be processed until payment is completed or verified. You may contact support if you are unsure about payment status."
      },
      {
        title: "Currency and pricing",
        body: "Product prices and checkout totals are shown in the currency configured for the store or payment method. Currency conversion fees, bank charges, or payment provider fees may be handled by your bank or payment provider."
      },
      {
        title: "Payment security",
        body: "Payment processing may be handled by third-party payment providers or by manual confirmation workflows. We do not ask customers to share sensitive card information through email or contact forms."
      },
      {
        title: "Contact support",
        body: "If you have questions about payment or need help with an order, please contact us through the Contact Us page."
      }
    ]
  }
};

export function getPolicyPage(key: PolicyPageKey) {
  return policyPages[key];
}

export function PolicyPageContent({
  pageKey,
  locale = "zh"
}: {
  pageKey: PolicyPageKey;
  locale?: Locale;
}) {
  const page = getPolicyPage(pageKey);
  const lastUpdated = "2026-06-18";

  return (
    <StorefrontShell locale={locale}>
      <main className="py-12">
        <article className="mx-auto max-w-3xl space-y-8">
          <header className="space-y-3">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-primary">
              Policy
            </p>
            <h1 className="text-4xl font-semibold tracking-tight">{page.title}</h1>
            <p className="text-muted-foreground">{page.description}</p>
            <p className="text-sm text-muted-foreground">Last updated: {lastUpdated}</p>
          </header>

          <div className="space-y-6">
            {page.sections.map((section) => (
              <section key={section.title} className="rounded-2xl border bg-card p-5 shadow-sm">
                <h2 className="text-xl font-semibold">{section.title}</h2>
                <p className="mt-3 leading-7 text-muted-foreground">{section.body}</p>
              </section>
            ))}
          </div>
        </article>
      </main>
    </StorefrontShell>
  );
}
