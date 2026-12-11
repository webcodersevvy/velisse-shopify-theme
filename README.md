# VÉLISSÉ — Custom Shopify Online Store 2.0 Theme

Custom luxury lingerie & intimate apparel theme built from scratch following Shopify's Online Store 2.0 architecture, Theme Blocks, Section Groups, Color Schemes, Web Components, and Core Web Vitals best practices.

## Brand System
- **Palette:** Porcelain (`#FAF8F5`), Deep Espresso (`#302522`), Champagne (`#E9DFD2`), Cocoa (`#6D514A`), Soft Blush (`#F0E5E1`), Muted Rose (`#C9A6A1`)
- **Typography:** Self-hosted on Shopify CDN (`Mazius Display` Regular & Extra Italic, `Switzer` 400/500/600, `IBM Plex Mono`) with optional Shopify `font_picker` override in Theme Settings (`config/settings_schema.json`)

## Theme Architecture
- **Layouts (`layout/`):** `theme.liquid`, `password.liquid`
- **Section Groups (`sections/`):** `header-group.json`, `footer-group.json`
- **Theme Blocks (`blocks/`):** `eyebrow.liquid`, `heading.liquid`, `text.liquid`, `button.liquid`, `accordion-item.liquid`, `feature-card.liquid`, `image.liquid`, `group.liquid` (supports nested `@theme` and `@app` blocks)
- **Sections (`sections/`):**
  - *Storefront Chrome:* `announcement-bar.liquid`, `header.liquid`, `footer.liquid`
  - *Editorial & Brand:* `maison-opening.liquid`, `brand-philosophy.liquid`, `philosophy-page.liquid`, `craftsmanship-highlights.liquid`, `editorial-campaign.liquid`, `nocturnal-capsule.liquid`, `atelier-newsletter.liquid`, `custom-blocks.liquid`
  - *Merchandising & Collections:* `featured-products.liquid`, `collection-intro.liquid`, `collection-archive-grid.liquid`, `complete-the-look.liquid`, `main-collection.liquid`, `main-list-collections.liquid`, `main-product.liquid`
  - *Client Care, Account & Policies:* `client-care.liquid`, `client-portal.liquid`, `size-guide.liquid`, `care-ritual.liquid`, `policy-document.liquid`
  - *Core Templates:* `main-cart.liquid`, `main-search.liquid`, `main-blog.liquid`, `main-article.liquid`, `main-page.liquid`, `main-password.liquid`, `main-404.liquid`
- **Snippets (`snippets/`):** `velisse-account-nav.liquid`, `velisse-cart-drawer.liquid`, `velisse-checkout-stepper.liquid`, `velisse-image.liquid`, `velisse-meta-tags.liquid`, `velisse-product-card.liquid`
- **Web Components (`assets/velisse-components.js`):** `<velisse-header>`, `<velisse-cart-drawer>`, `<velisse-product-form>`, `<velisse-catalog-filter>`, `<velisse-cart-page>`
- **Styles & Localization:** `assets/velisse-base.css`, `locales/en.default.json`
- **Bundled Assets:** 48 files in `assets/` (CSS, JS, self-hosted fonts, and editorial/product imagery) so sections render gracefully even before Shopify store products, collections, or articles are populated.

## Recommended Shopify Admin Setup
1. **Collections:** Create `the-intimate-edit` and `nuit-de-calais` (and optionally populate collection metafields `velisse.edition_label`, `velisse.subtitle`, `velisse.atelier_note`, `velisse.colour_story`, `velisse.piece_count`).
2. **Products:** Add variants with `Colour` and `Size` options, and optionally populate product metafields (`velisse.edition_index`, `velisse.product_type`, `velisse.tagline`, `velisse.colour_1_hex`, `velisse.colour_2_hex`, `velisse.fit_construction`, `velisse.composition`, `velisse.care_instructions`).
3. **Blog:** Create a blog with handle `journal` (optional article metafield `velisse.issue`).
4. **Customer Accounts:** `/pages/account` and `/pages/orders` use `client-portal.liquid` and are gated behind Shopify customer login with live dynamic customer and order data.
5. **Pages (assign alternate templates in Shopify Admin):**
   - `/pages/philosophy` → `philosophy` (`templates/page.philosophy.json`)
   - `/pages/size-guide` → `size-guide` (`templates/page.size-guide.json`)
   - `/pages/care-guide` → `care-guide` (`templates/page.care-guide.json`)
   - `/pages/contact` → `contact` (`templates/page.contact.json`)
   - `/pages/shipping` → `shipping` (`templates/page.shipping.json`)
   - `/pages/returns` → `returns` (`templates/page.returns.json`)
   - `/pages/terms` → `terms` (`templates/page.terms.json`)
   - `/pages/disclaimer` → `disclaimer` (`templates/page.disclaimer.json`)
   - `/pages/account` → `account` (`templates/page.account.json`)
   - `/pages/orders` → `orders` (`templates/page.orders.json`)

## Local Development & Validation
- **Preview locally:** `shopify theme dev --store <your-store>.myshopify.com`
- **Run Theme Check:** `shopify theme check`

Validated with `shopify theme check` and Shopify Dev MCP `validate_theme` with zero errors and zero warnings.
