# SEO URL Lifecycle Design Audit v1

Date: 2026-07-12

This audit reviews the current URL lifecycle behavior for Blog, Product, sitemap, canonical / hreflang, IndexNow, and the existing URL Lifecycle manager. It is intentionally read-only and does not change runtime behavior.

## Executive Summary

The project already has a useful manual URL Lifecycle / Redirect Manager:

- Rules are stored in `SystemSetting` under `seo_url_lifecycle_settings`.
- The catch-all route can return 308, 307, 410, or 404.
- 404 and 410 lifecycle responses include `x-robots-tag: noindex`.
- `sitemap.xml` filters out source paths configured in enabled lifecycle rules.

However, the lifecycle system is not yet connected to high-risk content operations such as:

- Blog unpublish / archive / permanent delete.
- Blog slug changes.
- Product unpublish / archive / soft delete.
- Product slug changes.

As a result, many SEO-sensitive operations currently become a plain 404 unless an administrator manually creates URL Lifecycle rules before or after changing content. That is safe for application correctness, but not yet safe enough for production SEO workflows.

Recommended next step: build **Blog SEO Safe Delete v1** first, because Blog already has publish status, archive / restore flows, localized slugs, and IndexNow submission on published saves. It is the lowest-risk place to connect content status changes to lifecycle choices.

## Current URL Lifecycle Capabilities

### Manual URL Lifecycle Rules

Evidence:

- `src/lib/seo/url-lifecycle-settings.ts`
- `src/lib/seo/url-lifecycle-types.ts`
- `src/lib/seo/url-lifecycle-actions.ts`
- `src/components/admin/url-lifecycle-manager.tsx`
- `src/app/admin/seo/url-lifecycle/page.tsx`
- `src/app/[...path]/route.ts`

Current behavior:

- Admins can manually create exact-match source path rules.
- Supported actions are:
  - `permanent_redirect`
  - `temporary_redirect`
  - `gone`
  - `not_found`
- Status code mapping is:
  - `permanent_redirect` -> `308`
  - `temporary_redirect` -> `307`
  - `gone` -> `410`
  - `not_found` -> `404`
- Source paths such as `/`, `/sitemap.xml`, `/robots.txt`, `/favicon.ico`, `/admin`, `/api`, `/_next`, `/static`, and `/uploads` are blocked.
- Redirect targets must be internal relative paths.
- The catch-all route returns lifecycle redirect / gone / not-found responses only when no concrete app route matched first.

Important note:

The admin UI says "Permanent Redirect", but the implementation uses `308`, not the more commonly expected SEO label `301`. This is not necessarily wrong, but future UX should make the 308/301 policy explicit.

### Lifecycle Response Headers

Evidence:

- `src/app/[...path]/route.ts`

Current behavior:

- 404 and 410 lifecycle responses include:
  - `content-type: text/plain; charset=utf-8`
  - `x-robots-tag: noindex`
- This is good for deleted / invalid URLs that should leave the index.

### Sitemap Filtering

Evidence:

- `src/app/sitemap.ts`

Current behavior:

- `sitemap.xml` is dynamic.
- It uses enabled locales from site language settings.
- Product URLs are included only when:
  - `status = ACTIVE`
  - `deletedAt = null`
- Blog URLs are included only when:
  - `status = published`
  - `publishedAt` is not null
- Blog category URLs are included only when:
  - `status = active`
- Enabled URL Lifecycle source paths are filtered out of sitemap entries.

Limitation:

If a product or blog post is deleted / archived without creating a lifecycle rule, it disappears from the sitemap but the old indexed URL becomes a plain 404. There is no guided 410 or redirect decision.

## Blog URL Lifecycle Audit

### Data Model

Evidence:

- `prisma/schema.prisma`

Relevant models:

- `BlogPost`
- `BlogPostTranslation`
- `BlogCategory`
- `BlogTag`

Current fields:

- `BlogPost.slug` is unique.
- `BlogPost.status` is a string with values handled in application code such as `draft`, `published`, and `archived`.
- `BlogPost.publishedAt` controls published visibility.
- `BlogPostTranslation` has localized `slug` with `@@unique([locale, slug])`.

Missing lifecycle-specific fields:

- No `deletedAt` field on `BlogPost`.
- No `noindex` field.
- No redirect target field.
- No URL history table.
- No lifecycle event table.

### Public Blog Resolution

Evidence:

- `src/lib/blog.ts`
- `src/lib/blog-post-seo.ts`
- `src/app/blog/[slug]/page.tsx`
- `src/app/[locale]/blog/[slug]/page.tsx`
- `src/components/storefront/page-content.tsx`

Current behavior:

- Public Blog detail pages load only published posts.
- A non-published, archived, or missing post resolves to not found.
- Metadata is generated through `buildBlogPostMetadata`.
- Canonical and alternate language paths use localized blog slugs.

### Blog Admin Status Operations

Evidence:

- `src/lib/admin/blog-actions.ts`

Current behavior:

- `saveBlogPost` saves content and, if the post is `published`, submits published localized URLs to IndexNow.
- `toggleBlogPostStatus` toggles published / draft.
- `archiveBlogPost` changes status to `archived` and clears `publishedAt`.
- `restoreBlogPost` restores archived posts to `draft`.
- `permanentlyDeleteBlogPost` physically deletes archived blog posts and translations.
- Bulk operations can publish, draft, archive, restore, and permanently delete.

Gap:

None of the unpublish, archive, or permanent delete flows creates a URL Lifecycle rule. They also do not submit old URLs to IndexNow as removed / changed URLs. This means old indexed URLs can become plain 404s.

### Blog Slug Change Risk

Current behavior:

- `saveBlogPost` updates the canonical slug and localized translation slugs.
- Published saves submit current published URLs to IndexNow.

Gap:

There is no slug history and no automatic redirect from the old slug to the new slug. If a published Blog slug changes, the old URL becomes a plain 404 unless an admin manually creates lifecycle rules for every affected locale path.

## Product URL Lifecycle Audit

### Data Model

Evidence:

- `prisma/schema.prisma`

Relevant model:

- `Product`

Current fields:

- `Product.slug` is unique.
- `Product.status` uses `ProductStatus`, with active frontend products filtered as `ACTIVE`.
- `Product.deletedAt` and `Product.deletedById` support soft delete.
- `Product.metadata` can hold structured extra fields.

Missing lifecycle-specific fields:

- No product-level `noindex` field.
- No redirect target field.
- No slug history table.
- No lifecycle event table.
- No explicit discontinued SEO state.

### Public Product Resolution

Evidence:

- `src/lib/catalog.ts`
- `src/app/products/[slug]/page.tsx`
- `src/app/[locale]/products/[slug]/page.tsx`

Current behavior:

- Product list queries include only:
  - `status = ACTIVE`
  - `deletedAt = null`
- Product detail queries include only:
  - `slug`
  - `status = ACTIVE`
  - `deletedAt = null`
- Missing, draft, archived, or soft-deleted products resolve as not found.
- Product metadata is built with `buildPageMetadata`.

### Product Admin Delete / Status Operations

Evidence:

- `src/lib/admin/catalog-actions.ts`

Current behavior:

- `deleteProduct` soft-deletes a product by setting `deletedAt` and `deletedById`, and clears pinned fields.
- `restoreProduct` clears `deletedAt` and `deletedById`.
- `toggleProductStatus` switches between `ACTIVE` and `DRAFT`.
- These actions write audit logs and revalidate admin / product pages.

Gap:

Product soft delete and unpublish do not create URL Lifecycle rules. They do not guide the admin to choose 410, redirect, or noindex. They also do not submit affected URLs through IndexNow.

### Product Slug Change Risk

Current behavior:

- Product `slug` is editable and used as the public URL.

Gap:

There is no automatic old-slug redirect, no slug history table, and no prompt when changing a live product slug. Old product URLs can become plain 404s.

## Canonical and Hreflang Audit

Evidence:

- `src/lib/seo/metadata.ts`
- `src/lib/seo/alternate-languages.ts`
- `src/lib/blog-post-seo.ts`
- `src/app/sitemap.ts`

Current behavior:

- Canonical URLs are generated from normalized paths and enabled language settings.
- Alternates / hreflang are generated only for public SEO paths.
- Private paths such as `/admin`, `/account`, `/cart`, `/checkout`, `/login`, `/register`, and `/order-lookup` are excluded from alternate generation.
- Blog detail metadata uses localized slugs.
- Product detail metadata uses the product slug.

Gap:

Canonical / hreflang generation is not aware of entity lifecycle decisions beyond whether the page can be loaded. If content becomes archived / deleted, the page falls out of normal rendering and the lifecycle fallback is only applied if a manual URL Lifecycle rule exists.

## IndexNow Audit

Evidence:

- `src/lib/seo/indexnow.ts`
- `src/lib/seo/search-engine-submission-settings.ts`
- `src/lib/seo/search-engine-submission-actions.ts`
- `src/lib/admin/blog-actions.ts`
- `src/lib/blog-url.ts`

Current behavior:

- IndexNow settings support enabled state, key, key file route, and manual URL submission.
- Blog published saves submit localized published Blog URLs to IndexNow.
- Blog publish checklist warns when IndexNow is not configured.
- SEO readiness and launch checklist surface IndexNow setup status.

Gaps:

- Product publish / unpublish / delete actions do not submit IndexNow URLs.
- Blog unpublish / archive / permanent delete actions do not submit old URLs to IndexNow.
- URL Lifecycle rule creation / update does not appear to submit source or target URLs to IndexNow.
- IndexNow currently helps new / updated published Blog URLs more than deleted / redirected URLs.

## Admin UX Audit

Current strengths:

- There is an admin URL Lifecycle manager under `/admin/seo/url-lifecycle`.
- The page explains that multilingual pages need per-locale rules.
- Rules have audit logs.
- Invalid system paths are blocked.

Current risks:

- The flow is manual and disconnected from high-risk actions.
- Blog/Product archive/delete screens do not ask what should happen to the public URL.
- There is no warning when changing a slug for a live Blog or Product.
- Bulk archive / delete operations can create many plain 404s.
- Admins may not know they need to create per-locale lifecycle rules.

## SEO Risk Matrix

| Area | Risk | Severity | Current Result |
| --- | --- | --- | --- |
| Blog archive / unpublish | Published URL becomes plain 404 without lifecycle choice | High | Not in sitemap, no automatic 410/redirect |
| Blog permanent delete | URL history is lost after physical delete | High | No automatic lifecycle record |
| Blog slug change | Old URL becomes plain 404 | High | New URL submitted to IndexNow, old URL not handled |
| Product soft delete | Product URL becomes plain 404 | High | Not in sitemap, no automatic 410/redirect |
| Product unpublish | Product URL becomes plain 404 | Medium-High | Not in sitemap, no lifecycle choice |
| Product slug change | Old URL becomes plain 404 | High | No redirect/history |
| URL Lifecycle permanent redirect | Uses 308 while admins may expect 301 | Medium | Functionally valid, but UX needs clarity |
| IndexNow delete/update | Deleted/redirected URLs are not automatically submitted | Medium | Manual submission only, Blog save only for published URLs |
| Sitemap cleanup | Sitemap excludes non-public items | Low | Good baseline, but not enough for already indexed URLs |

## Recommended Data Model Direction

The existing `SystemSetting` JSON implementation is adequate for a lightweight manual redirect manager. For deeper lifecycle integration, a table-backed model would be more reliable and auditable.

Recommended future model:

```prisma
model SeoUrlRedirect {
  id          String   @id @default(cuid())
  sourcePath String   @unique
  targetPath String?
  statusCode Int
  reason     String?
  enabled    Boolean  @default(true)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
}

model SeoUrlLifecycleEvent {
  id          String   @id @default(cuid())
  entityType  String
  entityId    String?
  oldUrl      String
  newUrl      String?
  action      String
  statusCode  Int?
  createdById String?
  createdAt   DateTime @default(now())
}
```

Possible action values:

- `redirect_301` or `redirect_308`
- `redirect_302` or `redirect_307`
- `gone_410`
- `not_found_404`
- `noindex`
- `slug_changed`
- `archived`
- `soft_deleted`
- `permanently_deleted`

If the team wants the lowest-risk implementation first, it can reuse the current `seo_url_lifecycle_settings` JSON rules and add entity-aware helpers before introducing new tables.

## Recommended Admin Workflow

For any indexed or potentially indexed URL, admin destructive actions should ask:

1. Redirect to a replacement page.
2. Return 410 Gone.
3. Return 404 Not Found.
4. Keep page accessible but set noindex, if the entity still has a viewable page.

For slug changes:

1. Detect old URL and new URL.
2. Offer to create a redirect automatically.
3. Apply this per enabled locale.
4. Submit old and new URLs to IndexNow when enabled.

For bulk operations:

1. Warn how many public URLs are affected.
2. Prefer 410 for no replacement.
3. Prefer redirect only when a relevant replacement is selected.
4. Do not silently redirect everything to homepage.

## Recommended Implementation Phases

### Phase 1: Blog SEO Safe Delete v1

Goal:

Connect Blog archive / unpublish / permanent delete / slug change to URL Lifecycle choices.

Suggested scope:

- When archiving a published Blog post, show a SEO-safe action choice.
- When unpublishing a published Blog post, show a warning and lifecycle choice.
- When permanently deleting an archived Blog post, preserve old URL lifecycle behavior before deleting.
- When changing a published Blog slug, offer old-to-new redirects.
- Generate per-locale lifecycle rules based on enabled languages and localized slugs.
- Submit affected old and new URLs to IndexNow when enabled.
- Write audit logs.

Why first:

- Blog URLs are content-heavy and SEO-sensitive.
- Blog already has localized slugs.
- Blog already has IndexNow submission on published saves.
- The operational surface is narrower than Product commerce.

### Phase 2: Product SEO Safe Delete v1

Goal:

Connect Product soft delete / unpublish / slug change to URL Lifecycle choices.

Suggested scope:

- When soft-deleting an active product, ask redirect vs 410 vs 404.
- When unpublishing an active product, warn that the public product URL will disappear.
- When changing a live product slug, offer old-to-new redirect.
- Add a discontinued-product strategy:
  - keep page live with noindex, or
  - redirect to category / successor product, or
  - return 410.
- Submit affected URLs to IndexNow when enabled.

Why second:

- Product deletion affects commerce, inventory, structured data, and customer expectations.
- Product pages may need more nuanced choices than Blog posts.

### Phase 3: Table-backed Redirect Manager

Goal:

Move from JSON settings to a durable, queryable redirect / lifecycle table.

Suggested scope:

- Add `SeoUrlRedirect`.
- Add `SeoUrlLifecycleEvent`.
- Migrate existing JSON rules into the table.
- Keep the admin UI mostly unchanged.
- Add list filters by action, entity type, enabled status, and date.

### Phase 4: Sitemap and IndexNow Cleanup

Goal:

Ensure lifecycle changes propagate across discovery systems.

Suggested scope:

- Revalidate sitemap after lifecycle changes.
- Submit source URL and target URL to IndexNow when lifecycle rules change.
- Add optional batch submission for recently changed lifecycle events.
- Ensure deleted / gone URLs are not in sitemap.

### Phase 5: SEO Cleanup Checklist v1

Goal:

Expose lifecycle health to admins.

Suggested checks:

- Published Blog posts with recent slug changes but no redirect.
- Active products with recent slug changes but no redirect.
- Archived Blog posts that were previously published and have no lifecycle rule.
- Soft-deleted products that were previously active and have no lifecycle rule.
- Redirect rules pointing to missing targets.
- Redirect chains and simple loops.

## Minimum Next Task Recommendation

Build **Blog SEO Safe Delete v1** next.

Minimum viable implementation:

- Reuse current `seo_url_lifecycle_settings` JSON rules.
- Add helper functions to create lifecycle rules from Blog paths.
- Add admin confirmation UI for:
  - archive published post
  - unpublish published post
  - permanent delete archived post
  - change slug on published post
- Offer:
  - redirect to new URL or selected target
  - 410 Gone
  - 404 Not Found
- Submit affected URLs to IndexNow if configured.
- Do not add schema yet unless slug history or durable events are required.

This keeps the next phase useful, narrow, and reversible.

## Files Reviewed

- `prisma/schema.prisma`
- `src/app/[...path]/route.ts`
- `src/app/sitemap.ts`
- `src/app/robots.ts`
- `src/app/admin/seo/url-lifecycle/page.tsx`
- `src/components/admin/url-lifecycle-manager.tsx`
- `src/lib/seo/url-lifecycle-settings.ts`
- `src/lib/seo/url-lifecycle-types.ts`
- `src/lib/seo/url-lifecycle-actions.ts`
- `src/lib/seo/metadata.ts`
- `src/lib/seo/alternate-languages.ts`
- `src/lib/seo/indexnow.ts`
- `src/lib/seo/search-engine-submission-settings.ts`
- `src/lib/seo/search-engine-submission-actions.ts`
- `src/lib/admin/blog-actions.ts`
- `src/lib/blog.ts`
- `src/lib/blog-post-seo.ts`
- `src/lib/blog-url.ts`
- `src/lib/catalog.ts`
- `src/lib/admin/catalog-actions.ts`
- `src/lib/admin/site-launch-checklist.ts`
- `src/lib/admin/seo-readiness.ts`
- `src/lib/blog-publish-checklist.ts`

## Non-Changes Confirmed

This audit did not modify:

- Prisma schema.
- Migrations.
- Runtime routes.
- Blog logic.
- Product logic.
- Sitemap logic.
- Robots logic.
- IndexNow logic.
- Admin UI behavior.
- Deployment scripts.
- Environment files or secrets.
