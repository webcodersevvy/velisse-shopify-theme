# VÉLISSÉ — Custom Shopify Online Store 2.0 Theme

Custom luxury lingerie & intimate apparel theme built from scratch following Shopify's latest Online Store 2.0 architecture, Theme Blocks, Section Groups, Color Schemes, Web Components, and Core Web Vitals best practices.

## Brand System
- **Palette:** Porcelain (`#FAF8F5`), Deep Espresso (`#302522`), Champagne (`#E9DFD2`), Cocoa (`#6D514A`), Soft Blush (`#F0E5E1`), Muted Rose (`#C9A6A1`)
- **Typography:** Self-hosted on Shopify CDN (`Mazius Display` Regular & Extra Italic, `Switzer` 400/500/600, `IBM Plex Mono`) with optional Shopify `font_picker` override in Theme Settings

## Theme Architecture
- **Layout:** `layout/theme.liquid`, `layout/password.liquid`
- **Section Groups:** `sections/header-group.json`, `sections/footer-group.json`
- **Theme Blocks (`blocks/`):** `eyebrow`, `heading`, `text`, `button`, `accordion-item`, `feature-card`, `image`, `group` (supports nested `@theme` and `@app` blocks)
- **Web Components (`assets/velisse-components.js`):** `<velisse-header>`, `<velisse-cart-drawer>`, `<velisse-product-form>`, `<velisse-catalog-filter>`, `<velisse-cart-page>`
- **Backup Content:** All 39 VÉLISSÉ images and complete editorial/catalog copy are bundled locally so sections render gracefully even before Shopify store products, collections, or articles are populated.

## Recommended Shopify Admin Setup
1. **Collections:** Create `the-intimate-edit` and `nuit-de-calais` (and optionally populate collection metafields `velisse.edition_label`, `velisse.subtitle`, `velisse.atelier_note`, `velisse.colour_story`, `velisse.piece_count`).
2. **Products:** Add variants with `Colour` and `Size` options, and optionally populate product metafields (`velisse.edition_index`, `velisse.product_type`, `velisse.tagline`, `velisse.colour_1_hex`, `velisse.colour_2_hex`, `velisse.fit_construction`, `velisse.composition`, `velisse.care_instructions`).
3. **Blog:** Create a blog with handle `journal` (optional article metafield `velisse.issue`).
4. **Pages (assign alternate templates in Shopify Admin):**
   - `/pages/philosophy` → `philosophy`
   - `/pages/size-guide` → `size-guide`
   - `/pages/care-guide` → `care-guide`
   - `/pages/contact` → `contact`
   - `/pages/shipping` → `shipping`
   - `/pages/returns` → `returns`
   - `/pages/terms` → `terms`
   - `/pages/disclaimer` → `disclaimer`
   - `/pages/account` → `account`
   - `/pages/orders` → `orders`

## Validation
Validated with `shopify theme check` and Shopify Dev MCP `validate_theme` with zero errors and zero warnings.
