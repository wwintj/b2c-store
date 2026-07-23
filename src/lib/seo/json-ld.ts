import type { Locale } from "@/i18n/routing";
import { absoluteUrl, getCanonicalUrl, truncateSeoDescription } from "@/lib/seo/metadata";
import { isCurrencyCode, minorToMajor } from "@/lib/currency";

export type JsonLdValue =
  | string
  | number
  | bigint
  | boolean
  | Date
  | null
  | undefined
  | JsonLdValue[]
  | { [key: string]: JsonLdValue };

type BreadcrumbItem = {
  name: string;
  path: string;
};

type SiteJsonLdOptions = {
  siteName: string;
  siteUrl: string;
  description?: string | null;
  logoUrl?: string | null;
  sameAs?: string[];
};

type ContactJsonLdOptions = {
  email?: string | null;
  phone?: string | null;
  address?: string | null;
};

type ProductJsonLdInput = {
  id?: string;
  slug: string;
  title: string;
  shortDescription?: string | null;
  description?: string | null;
  images?: Array<{ url: string; alt?: string | null; title?: string | null; caption?: string | null; description?: string | null }>;
  imageUrl?: string | null;
  currency: string;
  basePriceCents: bigint | number;
  inventoryStatus: string;
  categoryName?: string | null;
  type?: string | null;
};

type ProductReviewJsonLdInput = {
  rating: number;
  title?: string | null;
  content?: string | null;
  name?: string | null;
  createdAt?: Date | null;
  isVerifiedPurchase?: boolean | null;
};

type BlogPostJsonLdInput = {
  slug: string;
  title: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  metaDescription?: string | null;
  excerpt?: string | null;
  content?: string | null;
  coverImageUrl?: string | null;
  ogImageUrl?: string | null;
  tags?: Array<{ name: string } | string>;
  publishedAt?: Date | null;
  createdAt?: Date | null;
  updatedAt?: Date | null;
};

type FaqJsonLdInput = {
  question?: string | null;
  answer?: string | null;
};

function isPlainObject(value: unknown): value is Record<string, JsonLdValue> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date);
}

function isEmptyValue(value: unknown) {
  return value === null || value === undefined || value === "";
}

export function cleanJsonLd(value: JsonLdValue): JsonLdValue {
  if (isEmptyValue(value)) {
    return undefined;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (Array.isArray(value)) {
    const items = value
      .map((item) => cleanJsonLd(item))
      .filter((item) => !isEmptyValue(item));
    return items.length ? items : undefined;
  }

  if (isPlainObject(value)) {
    const entries = Object.entries(value)
      .map(([key, item]) => [key, cleanJsonLd(item)] as const)
      .filter(([, item]) => !isEmptyValue(item));
    return entries.length ? Object.fromEntries(entries) : undefined;
  }

  return value;
}

export function buildBreadcrumbJsonLd({
  items,
  locale = "zh",
  siteUrl
}: {
  items: BreadcrumbItem[];
  locale?: Locale;
  siteUrl: string;
}) {
  return cleanJsonLd({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: getCanonicalUrl(item.path, locale, siteUrl)
    }))
  });
}

export function buildOrganizationJsonLd({
  siteName,
  siteUrl,
  description,
  logoUrl,
  sameAs
}: SiteJsonLdOptions) {
  return cleanJsonLd({
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteName,
    url: siteUrl,
    description,
    logo: absoluteUrl(logoUrl, siteUrl),
    sameAs
  });
}

export function buildWebsiteJsonLd({
  siteName,
  siteUrl,
  description,
  searchPath = "/search"
}: SiteJsonLdOptions & { searchPath?: string }) {
  return cleanJsonLd({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteName,
    url: siteUrl,
    description,
    potentialAction: {
      "@type": "SearchAction",
      target: `${absoluteUrl(searchPath, siteUrl) || siteUrl}?q={search_term_string}`,
      "query-input": "required name=search_term_string"
    }
  });
}

export function buildLocalBusinessJsonLd({
  siteName,
  siteUrl,
  description,
  logoUrl,
  email,
  phone,
  address
}: SiteJsonLdOptions & ContactJsonLdOptions) {
  if (!address?.trim()) {
    return undefined;
  }

  return cleanJsonLd({
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: siteName,
    url: siteUrl,
    description,
    image: absoluteUrl(logoUrl, siteUrl),
    email,
    telephone: phone,
    address: address
      ? {
          "@type": "PostalAddress",
          streetAddress: address
        }
      : undefined
  });
}

function schemaAvailability(inventoryStatus: string) {
  if (inventoryStatus === "out_of_stock") return "https://schema.org/OutOfStock";
  if (inventoryStatus === "backorder") return "https://schema.org/BackOrder";
  return "https://schema.org/InStock";
}

function priceFromCents(cents: bigint | number, currency: string) {
  return isCurrencyCode(currency) ? minorToMajor(cents, currency) : Number(cents) / 100;
}

function productImages(product: ProductJsonLdInput, siteUrl: string) {
  const images = product.images?.length
    ? product.images
    : product.imageUrl
      ? [{ url: product.imageUrl }]
      : [];

  return images
    .map((image) => {
      const url = absoluteUrl(image.url, siteUrl);
      if (!url) return null;
      if (!image.alt && !image.title && !image.caption && !image.description) return url;
      return {
        "@type": "ImageObject",
        url,
        contentUrl: url,
        name: image.title || image.alt,
        caption: image.caption,
        description: image.description || image.alt
      };
    })
    .filter((image): image is NonNullable<typeof image> => Boolean(image))
    .slice(0, 8);
}

function decodeHtmlEntities(value: string) {
  const namedEntities: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: "\"",
    apos: "'",
    nbsp: " "
  };

  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    const lowerEntity = entity.toLowerCase();

    if (lowerEntity.startsWith("#x")) {
      const codePoint = Number.parseInt(lowerEntity.slice(2), 16);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
    }

    if (lowerEntity.startsWith("#")) {
      const codePoint = Number.parseInt(lowerEntity.slice(1), 10);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
    }

    return namedEntities[lowerEntity] ?? match;
  });
}

function stripHtmlToText(value: string | null | undefined) {
  return decodeHtmlEntities(
    String(value ?? "")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

export function buildFaqPageJsonLd(faqs: FaqJsonLdInput[] | null | undefined) {
  const mainEntity = (faqs || [])
    .map((faq) => {
      const question = stripHtmlToText(faq.question);
      const answer = stripHtmlToText(faq.answer);

      if (!question || !answer) {
        return null;
      }

      return {
        "@type": "Question",
        name: question,
        acceptedAnswer: {
          "@type": "Answer",
          text: answer
        }
      };
    })
    .filter((faq): faq is NonNullable<typeof faq> => Boolean(faq));

  if (!mainEntity.length) {
    return undefined;
  }

  return cleanJsonLd({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity
  });
}

export function buildProductJsonLd({
  product,
  reviews = [],
  locale = "zh",
  siteName,
  siteUrl,
  includeOffers = true,
  canonicalPath
}: {
  product: ProductJsonLdInput;
  reviews?: ProductReviewJsonLdInput[];
  locale?: Locale;
  siteName: string;
  siteUrl: string;
  includeOffers?: boolean;
  canonicalPath?: string;
}) {
  const validReviews = reviews.filter((review) => review.rating >= 1 && review.rating <= 5);
  const averageRating = validReviews.length
    ? validReviews.reduce((sum, review) => sum + review.rating, 0) / validReviews.length
    : null;
  const validOffer = includeOffers && product.currency && priceFromCents(product.basePriceCents, product.currency) >= 0;

  return cleanJsonLd({
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: truncateSeoDescription(product.shortDescription || product.description || product.title),
    image: productImages(product, siteUrl),
    brand: {
      "@type": "Brand",
      name: siteName
    },
    sku: product.id || product.slug,
    productID: product.id,
    category: product.categoryName,
    url: getCanonicalUrl(canonicalPath || `/products/${product.slug}`, locale, siteUrl),
    offers: validOffer
      ? {
      "@type": "Offer",
      priceCurrency: product.currency,
      price: priceFromCents(product.basePriceCents, product.currency),
      availability: schemaAvailability(product.inventoryStatus),
      itemCondition: "https://schema.org/NewCondition",
      url: getCanonicalUrl(canonicalPath || `/products/${product.slug}`, locale, siteUrl),
      seller: {
        "@type": "Organization",
        name: siteName
      }
    }
      : undefined,
    aggregateRating: averageRating
      ? {
          "@type": "AggregateRating",
          ratingValue: averageRating.toFixed(1),
          reviewCount: validReviews.length
        }
      : undefined,
    review: validReviews.slice(0, 5).map((review) => ({
      "@type": "Review",
      name: review.title,
      reviewBody: review.content,
      datePublished: review.createdAt,
      author: review.name ? { "@type": "Person", name: review.name } : undefined,
      reviewRating: {
        "@type": "Rating",
        ratingValue: review.rating,
        bestRating: 5,
        worstRating: 1
      }
    }))
  });
}

export function buildArticleJsonLd({
  post,
  locale = "zh",
  siteName,
  siteUrl,
  logoUrl,
  authorName,
  defaultImageUrl,
  canonicalPath
}: {
  post: BlogPostJsonLdInput;
  locale?: Locale;
  siteName: string;
  siteUrl: string;
  logoUrl?: string | null;
  authorName?: string | null;
  defaultImageUrl?: string | null;
  canonicalPath?: string;
}) {
  const headline = (post.seoTitle || post.title || "").trim();
  if (!headline) {
    return undefined;
  }

  const description = truncateSeoDescription(
    post.seoDescription || post.metaDescription || post.excerpt || post.content || headline
  );
  const imageUrls = [post.ogImageUrl, post.coverImageUrl, defaultImageUrl, logoUrl]
    .map((imageUrl) => absoluteUrl(imageUrl, siteUrl))
    .filter((imageUrl): imageUrl is string => Boolean(imageUrl));
  const keywords = Array.from(new Set(
    (post.tags || [])
      .map((tag) => (typeof tag === "string" ? tag : tag.name))
      .map((tag) => tag.trim())
      .filter(Boolean)
  ));
  const datePublished = post.publishedAt || post.createdAt;
  const dateModified =
    post.updatedAt && datePublished && post.updatedAt < datePublished
      ? datePublished
      : post.updatedAt || datePublished;
  const publisherLogo = absoluteUrl(logoUrl, siteUrl);
  const canonicalUrl = getCanonicalUrl(canonicalPath || `/blog/${post.slug}`, locale, siteUrl);

  return cleanJsonLd({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline,
    description,
    image: imageUrls.length ? imageUrls : undefined,
    keywords,
    url: canonicalUrl,
    datePublished,
    dateModified,
    author: authorName?.trim()
      ? { "@type": "Person", name: authorName.trim() }
      : { "@type": "Organization", name: siteName },
    publisher: {
      "@type": "Organization",
      name: siteName,
      logo: publisherLogo
        ? {
            "@type": "ImageObject",
            url: publisherLogo
          }
        : undefined
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl
    }
  });
}

export function buildCollectionPageJsonLd({
  name,
  description,
  path,
  locale = "zh",
  siteUrl
}: {
  name: string;
  description?: string | null;
  path: string;
  locale?: Locale;
  siteUrl: string;
}) {
  return cleanJsonLd({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    url: getCanonicalUrl(path, locale, siteUrl)
  });
}
