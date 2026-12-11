/**
 * VÉLISSÉ Storefront Web Components & Editorial Choreography
 * Zero external runtime dependencies — native Custom Elements + Shopify Ajax API
 */

const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const moneyFormat = (cents, currencySymbol) => {
  const symbol = currencySymbol || window.VELISSE?.currencySymbol || '€';
  const amount = Number(cents || 0) / 100;
  return `${symbol}${amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2)}`;
};

function initRevealObserver(root = document) {
  const targets = root.querySelectorAll('[data-reveal]:not(.is-revealed)');
  if (!targets.length) return;

  if (window.Shopify?.designMode || prefersReducedMotion() || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-revealed'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
  );

  targets.forEach((el) => observer.observe(el));
}

/* --------------------------------------------------------------------------
   1. <velisse-header> — Sticky Header & Responsive Editorial Drawer
   -------------------------------------------------------------------------- */
class VelisseHeader extends HTMLElement {
  connectedCallback() {
    this.sectionWrapper = this.closest('.shopify-section');
    if (this.sectionWrapper) {
      this.sectionWrapper.classList.toggle('is-sticky', this.dataset.sticky === 'true');
    }

    this.toggleBtn = this.querySelector('[data-menu-toggle]');
    this.drawer = this.querySelector('[data-mobile-drawer]');
    this.labelEl = this.querySelector('[data-menu-label]');
    this.bagCounters = this.querySelectorAll('[data-cart-count]');
    this.bagTriggers = this.querySelectorAll('[data-cart-drawer-trigger]');

    if (this.toggleBtn && this.drawer) {
      this.toggleBtn.addEventListener('click', () => this.toggleMenu());
    }

    this.bagTriggers.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const drawer = document.querySelector('velisse-cart-drawer');
        if (drawer && window.VELISSE?.enableCartDrawer !== false) {
          e.preventDefault();
          drawer.openDrawer();
        }
      });
    });

    this.onKeydown = (e) => {
      if (e.key === 'Escape' && this.hasAttribute('data-menu-open')) {
        this.closeMenu();
      }
    };
    document.addEventListener('keydown', this.onKeydown);

    this.onCartUpdated = (e) => {
      const count = e.detail?.item_count ?? 0;
      this.bagCounters.forEach((el) => {
        el.textContent = `BAG (${count})`;
      });
    };
    document.addEventListener('velisse:cart-updated', this.onCartUpdated);
  }

  disconnectedCallback() {
    document.removeEventListener('keydown', this.onKeydown);
    document.removeEventListener('velisse:cart-updated', this.onCartUpdated);
  }

  toggleMenu() {
    if (this.hasAttribute('data-menu-open')) {
      this.closeMenu();
    } else {
      this.openMenu();
    }
  }

  openMenu() {
    this.setAttribute('data-menu-open', '');
    if (this.toggleBtn) this.toggleBtn.setAttribute('aria-expanded', 'true');
    if (this.drawer) this.drawer.hidden = false;
    if (this.labelEl) this.labelEl.textContent = this.labelEl.dataset.closeText || 'CLOSE';
  }

  closeMenu() {
    this.removeAttribute('data-menu-open');
    if (this.toggleBtn) this.toggleBtn.setAttribute('aria-expanded', 'false');
    if (this.drawer) this.drawer.hidden = true;
    if (this.labelEl) this.labelEl.textContent = this.labelEl.dataset.openText || 'MENU';
  }
}

/* --------------------------------------------------------------------------
   2. <velisse-cart-drawer> — Slide-Over Bag Drawer via Shopify Ajax API
   -------------------------------------------------------------------------- */
class VelisseCartDrawer extends HTMLElement {
  connectedCallback() {
    this.backdrop = this.querySelector('[data-drawer-close]');
    this.closeBtns = this.querySelectorAll('[data-drawer-close]');
    this.bodyEl = this.querySelector('[data-drawer-body]');
    this.subtotalEl = this.querySelector('[data-drawer-subtotal]');
    this.shippingTextEl = this.querySelector('[data-drawer-shipping-text]');
    this.shippingBarEl = this.querySelector('[data-drawer-shipping-bar]');
    this.footerEl = this.querySelector('[data-drawer-footer]');

    this.closeBtns.forEach((el) => el.addEventListener('click', () => this.closeDrawer()));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.hasAttribute('open')) this.closeDrawer();
    });

    document.addEventListener('velisse:cart-updated', (e) => {
      if (e.detail) this.renderCart(e.detail);
    });
  }

  async openDrawer() {
    this.setAttribute('open', '');
    this.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    await this.refresh();
  }

  closeDrawer() {
    this.removeAttribute('open');
    this.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  async refresh() {
    try {
      const root = window.Shopify?.routes?.root || '/';
      const res = await fetch(`${root}cart.js`);
      if (!res.ok) return;
      const cart = await res.json();
      this.renderCart(cart);
      document.dispatchEvent(new CustomEvent('velisse:cart-updated', { detail: cart }));
    } catch (_) {
      // Fail gracefully in offline preview
    }
  }

  async changeQty(key, qty) {
    if (this._updating) return;
    this._updating = true;
    try {
      const root = window.Shopify?.routes?.root || '/';
      const res = await fetch(`${root}cart/change.js`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: key, quantity: Math.max(0, Number(qty || 0)) }),
      });
      if (res.ok) {
        const cart = await res.json();
        this.renderCart(cart);
        document.dispatchEvent(new CustomEvent('velisse:cart-updated', { detail: cart }));
        document.dispatchEvent(new CustomEvent('cart:updated', { detail: cart }));
      }
    } catch (_) {
      // Fail gracefully on transient network hiccups
    } finally {
      this._updating = false;
    }
  }

  renderCart(cart) {
    if (!this.bodyEl) return;
    const totalCents = Number(cart?.total_price || 0);
    const items = Array.isArray(cart?.items) ? cart.items : [];
    const itemCount = Number(cart?.item_count ?? items.length ?? 0);
    const isEmpty = items.length === 0 || itemCount === 0;

    const thresholdCents = Number(window.VELISSE?.freeShippingThreshold || 150) * 100;
    const pct = isEmpty ? 0 : Math.min(100, Math.round((totalCents / Math.max(1, thresholdCents)) * 100));

    if (this.shippingBarEl) this.shippingBarEl.style.width = `${pct}%`;
    if (this.shippingTextEl) {
      if (!isEmpty && totalCents >= thresholdCents) {
        this.shippingTextEl.textContent =
          '✓ COMPLIMENTARY EXPRESS SHIPPING UNLOCKED · CHAMPAGNE KEEPSAKE BOX INCLUDED';
      } else {
        const remaining = moneyFormat(Math.max(0, thresholdCents - totalCents));
        this.shippingTextEl.textContent = `ADD ${remaining} FOR COMPLIMENTARY EXPRESS SHIPPING · KEEPSAKE BOX INCLUDED`;
      }
    }

    if (this.subtotalEl) {
      this.subtotalEl.textContent = moneyFormat(isEmpty ? 0 : totalCents);
    }

    if (isEmpty) {
      this.bodyEl.innerHTML = `
        <div style="padding: 40px 0; display: flex; flex-direction: column; gap: 16px;">
          <p class="v-sub-title" style="font-size: 1.5rem;">Your bag is quietly empty.</p>
          <p class="v-body">Explore The Intimate Edit or Nuit de Calais to begin curating your silk wardrobe.</p>
          <a href="${window.Shopify?.routes?.root || '/'}collections/all" class="v-btn v-btn--primary">SHOP ALL SILHOUETTES</a>
        </div>`;
      if (this.footerEl) {
        this.footerEl.hidden = true;
        this.footerEl.setAttribute('aria-hidden', 'true');
      }
      return;
    }

    if (this.footerEl) {
      this.footerEl.hidden = false;
      this.footerEl.removeAttribute('aria-hidden');
    }

    this.bodyEl.innerHTML = items
      .map(
        (item) => `
      <div class="v-cart-drawer__item">
        <a href="${item.url}">
          ${
            item.image
              ? `<img class="v-cart-drawer__thumb" src="${item.image}" alt="${item.title.replace(/"/g, '&quot;')}" width="76" height="92" loading="lazy">`
              : `<div class="v-cart-drawer__thumb" style="background: var(--v-champagne);"></div>`
          }
        </a>
        <div style="display:flex; flex-direction:column; gap:6px; justify-content:space-between;">
          <div style="display:flex; justify-content:space-between; gap:12px; align-items:baseline;">
            <a href="${item.url}" style="font-family: var(--font-display); font-size: 1.125rem; line-height: 1.2;">${item.product_title}</a>
            <span style="font-size: 0.8125rem; font-weight: 500;">${moneyFormat(item.final_line_price)}</span>
          </div>
          ${
            item.variant_title && item.variant_title !== 'Default Title'
              ? `<span style="font-size: 0.75rem; color: var(--v-cocoa);">${item.variant_title}</span>`
              : ''
          }
          <div style="display:flex; align-items:center; gap:14px; margin-top:4px;">
            <div class="v-qty">
              <button type="button" class="v-qty__btn" data-qty-minus="${item.key}" data-qty="${item.quantity}" aria-label="Decrease quantity">−</button>
              <span class="v-qty__val">${item.quantity}</span>
              <button type="button" class="v-qty__btn" data-qty-plus="${item.key}" data-qty="${item.quantity}" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" data-qty-remove="${item.key}" style="font-size: 0.625rem; font-weight: 500; letter-spacing: 0.16em; color: var(--v-cocoa); text-transform: uppercase;">REMOVE</button>
          </div>
        </div>
      </div>`
      )
      .join('');

    this.bodyEl.querySelectorAll('[data-qty-minus]').forEach((btn) => {
      btn.addEventListener('click', () =>
        this.changeQty(btn.dataset.qtyMinus, Number(btn.dataset.qty) - 1)
      );
    });
    this.bodyEl.querySelectorAll('[data-qty-plus]').forEach((btn) => {
      btn.addEventListener('click', () =>
        this.changeQty(btn.dataset.qtyPlus, Number(btn.dataset.qty) + 1)
      );
    });
    this.bodyEl.querySelectorAll('[data-qty-remove]').forEach((btn) => {
      btn.addEventListener('click', () => this.changeQty(btn.dataset.qtyRemove, 0));
    });
  }
}

/* --------------------------------------------------------------------------
   3. <velisse-product-form> — PDP Variant Swatches, Size Chips & Ajax Bag
   -------------------------------------------------------------------------- */
class VelisseProductForm extends HTMLElement {
  connectedCallback() {
    this.form = this.querySelector('form');
    this.variantsJson = this.querySelector('[data-variants-json]');
    this.variants = this.variantsJson ? JSON.parse(this.variantsJson.textContent) : [];
    this.idInput = this.querySelector('input[name="id"]');
    this.submitBtn = this.querySelector('[data-add-to-bag]');
    this.priceEl = this.querySelector('[data-pdp-price]');
    this.btnPriceEl = this.querySelector('[data-btn-price]');
    this.statusEl = this.querySelector('[data-pdp-status]');
    this.optionButtons = this.querySelectorAll('[data-option-index][data-option-value]');

    this.selectedOptions = {};
    this.optionButtons.forEach((btn) => {
      const idx = btn.dataset.optionIndex;
      if (btn.getAttribute('aria-pressed') === 'true') {
        this.selectedOptions[idx] = btn.dataset.optionValue;
      }
      btn.addEventListener('click', () => {
        this.selectOption(idx, btn.dataset.optionValue);
      });
    });

    if (this.form && !this.hasAttribute('data-static-demo')) {
      this.form.addEventListener('submit', (e) => this.handleSubmit(e));
    } else if (this.submitBtn && this.hasAttribute('data-static-demo')) {
      this.submitBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (this.statusEl) {
          this.statusEl.hidden = false;
          this.statusEl.textContent =
            'Preview Mode: Connect a Shopify product in your store catalog to enable live checkout.';
        }
      });
    }
  }

  selectOption(index, value) {
    this.selectedOptions[index] = value;
    this.querySelectorAll(`[data-option-index="${index}"]`).forEach((btn) => {
      const active = btn.dataset.optionValue === value;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('is-active', active);
    });

    if (!this.variants.length) return;
    const match = this.variants.find((v) =>
      v.options.every((opt, i) => !this.selectedOptions[i] || this.selectedOptions[i] === opt)
    );

    if (match) {
      if (this.idInput) {
        this.idInput.value = match.id;
        this.idInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (window.history?.replaceState && !this.hasAttribute('data-static-demo')) {
        const url = new URL(window.location.href);
        url.searchParams.set('variant', match.id);
        window.history.replaceState({}, '', url.toString());
      }
      const formatted = moneyFormat(match.price);
      if (this.priceEl) this.priceEl.textContent = formatted;
      if (this.btnPriceEl) this.btnPriceEl.textContent = formatted;
      if (this.submitBtn) {
        this.submitBtn.disabled = !match.available;
        const label = this.submitBtn.querySelector('[data-btn-label]');
        if (label) {
          label.textContent = match.available ? 'ADD TO BAG  —' : 'SOLD OUT  —';
        }
      }
    }
  }

  async handleSubmit(e) {
    e.preventDefault();
    if (!this.form || !this.submitBtn) return;

    const labelEl = this.submitBtn.querySelector('[data-btn-label]');
    const originalText = labelEl ? labelEl.textContent : 'ADD TO BAG  —';
    this.submitBtn.disabled = true;
    if (labelEl) labelEl.textContent = 'ADDING TO BAG...';

    try {
      const root = window.Shopify?.routes?.root || '/';
      const formData = new FormData(this.form);
      const res = await fetch(`${root}cart/add.js`, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.description || 'Could not add item to bag');
      }

      const cartRes = await fetch(`${root}cart.js`);
      const cart = await cartRes.json();
      document.dispatchEvent(new CustomEvent('velisse:cart-updated', { detail: cart }));
      document.dispatchEvent(new CustomEvent('cart:updated', { detail: cart }));

      if (labelEl) labelEl.textContent = 'ADDED TO BAG';
      const drawer = document.querySelector('velisse-cart-drawer');
      if (drawer && window.VELISSE?.enableCartDrawer !== false) {
        await drawer.openDrawer();
      }
      setTimeout(() => {
        if (labelEl) labelEl.textContent = originalText;
        this.submitBtn.disabled = false;
      }, 1200);
    } catch (err) {
      if (this.statusEl) {
        this.statusEl.hidden = false;
        this.statusEl.textContent = err.message;
      }
      if (labelEl) labelEl.textContent = originalText;
      this.submitBtn.disabled = false;
    }
  }
}

/* --------------------------------------------------------------------------
   4. <velisse-catalog-filter> — Minimal Responsive Edition, Silhouette, Sort & Storefront Filters
   -------------------------------------------------------------------------- */
class VelisseCatalogFilter extends HTMLElement {
  connectedCallback() {
    this.activeEdition = 'all';
    this.activeCategory = 'all';
    this.sectionId = this.dataset.sectionId || '';
    this.editionTabs = this.querySelectorAll('[data-filter-edition]');
    this.categoryTabs = this.querySelectorAll('[data-filter-category]');
    this.resetBtns = this.querySelectorAll('[data-filter-reset]');
    this.sortSelect = this.querySelector('[data-filter-sort]');
    this.countEl = this.querySelector('[data-filter-count]');
    this.gridEl = this.querySelector('[data-filter-grid]');
    this.cards = Array.from(this.querySelectorAll('[data-product-card]'));
    this.emptyState = this.querySelector('[data-filter-empty]');
    this.storefrontForm = this.querySelector('[data-storefront-filters]');

    this.cards.forEach((card, idx) => {
      if (!card.dataset.sortOrder) card.dataset.sortOrder = String(idx);
    });

    this.editionTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activeEdition = (tab.dataset.filterEdition || 'all').toLowerCase();
        this.updateTabStates(this.editionTabs, tab);
        this.applyFilters();
      });
    });

    this.categoryTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activeCategory = (tab.dataset.filterCategory || 'all').toLowerCase();
        this.updateTabStates(this.categoryTabs, tab);
        this.applyFilters();
      });
    });

    this.resetBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        if (this.hasActiveStorefrontFilters()) return;
        e.preventDefault();
        this.activeEdition = 'all';
        this.activeCategory = 'all';
        this.resetTabGroup(this.editionTabs);
        this.resetTabGroup(this.categoryTabs);
        if (this.sortSelect) {
          this.sortSelect.value = 'manual';
          this.applySort('manual');
        }
        this.applyFilters();
      });
    });

    if (this.sortSelect) {
      this.sortSelect.addEventListener('change', () => {
        const val = this.sortSelect.value;
        if (this.storefrontForm && window.location.pathname.includes('/collections/') && this.dataset.hasLiveCollection === 'true') {
          this.submitStorefrontQuery(val);
        } else {
          this.applySort(val);
        }
      });
    }

    if (this.storefrontForm) {
      this.storefrontForm.addEventListener('change', (e) => {
        if (e.target.matches('input[type="checkbox"], input[type="number"]')) {
          this.submitStorefrontQuery(this.sortSelect?.value);
        }
      });
    }

    this.applyFilters();
  }

  hasActiveStorefrontFilters() {
    return this.storefrontForm?.dataset.hasActive === 'true';
  }

  normalizeEdition(val) {
    const clean = (val || '').toLowerCase().trim();
    if (clean === 'the-intimate-edit') return 'intimate-edit';
    return clean;
  }

  updateTabStates(list, activeTab) {
    list.forEach((t) => {
      const isMatch = t === activeTab;
      t.classList.toggle('is-active', isMatch);
      t.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });
  }

  resetTabGroup(list) {
    list.forEach((t, idx) => {
      const isFirst = idx === 0;
      t.classList.toggle('is-active', isFirst);
      t.setAttribute('aria-pressed', isFirst ? 'true' : 'false');
    });
  }

  applySort(mode) {
    if (!this.gridEl || !this.cards.length) return;
    const sorted = [...this.cards].sort((a, b) => {
      const pa = Number(a.dataset.priceCents || 0);
      const pb = Number(b.dataset.priceCents || 0);
      const oa = Number(a.dataset.sortOrder || 0);
      const ob = Number(b.dataset.sortOrder || 0);
      if (mode === 'price-ascending') return pa - pb;
      if (mode === 'price-descending') return pb - pa;
      if (mode === 'title-ascending') {
        return (a.dataset.title || '').localeCompare(b.dataset.title || '');
      }
      return oa - ob;
    });
    sorted.forEach((card) => this.gridEl.appendChild(card));
  }

  async submitStorefrontQuery(sortVal) {
    const url = new URL(window.location.href);
    const params = new URLSearchParams();
    if (this.storefrontForm) {
      const data = new FormData(this.storefrontForm);
      for (const [k, v] of data.entries()) {
        if (String(v).trim() !== '') params.append(k, v);
      }
    }
    if (sortVal && sortVal !== 'manual') params.set('sort_by', sortVal);
    url.search = params.toString();

    if (!this.sectionId) {
      window.location.assign(url.toString());
      return;
    }

    try {
      const fetchUrl = new URL(url.toString());
      fetchUrl.searchParams.set('section_id', this.sectionId);
      const res = await fetch(fetchUrl.toString());
      if (!res.ok) throw new Error('Filter fetch failed');
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const incoming = doc.querySelector('velisse-catalog-filter');
      if (incoming) {
        this.replaceWith(incoming);
        window.history.replaceState({}, '', url.toString());
        initRevealObserver(incoming);
      } else {
        window.location.assign(url.toString());
      }
    } catch (_) {
      window.location.assign(url.toString());
    }
  }

  applyFilters() {
    const targetEd = this.normalizeEdition(this.activeEdition);
    let visibleCount = 0;

    this.cards.forEach((card) => {
      const ed = this.normalizeEdition(card.dataset.edition);
      const cat = (card.dataset.category || '').toLowerCase();
      const matchEd = targetEd === 'all' || ed === targetEd;
      const matchCat = this.activeCategory === 'all' || cat === this.activeCategory;
      const show = matchEd && matchCat;
      card.hidden = !show;
      if (show) {
        card.classList.add('is-revealed');
        visibleCount += 1;
      }
    });

    if (this.countEl) {
      const noun = visibleCount === 1 ? 'silhouette' : 'silhouettes';
      this.countEl.textContent = `${visibleCount} ${noun}`;
    }

    const hasActiveClient = targetEd !== 'all' || this.activeCategory !== 'all';
    const hasResettable = hasActiveClient || this.hasActiveStorefrontFilters();
    this.resetBtns.forEach((btn) => {
      if (!btn.closest('[data-filter-empty]')) {
        btn.hidden = !hasResettable;
      }
    });

    if (this.emptyState) {
      this.emptyState.hidden = visibleCount > 0;
    }
  }
}

/* --------------------------------------------------------------------------
   5. <velisse-cart-page> — Full Bag Page Quantity & Gift Note Sync
   -------------------------------------------------------------------------- */
class VelisseCartPage extends HTMLElement {
  connectedCallback() {
    this.noteInput = this.querySelector('[data-cart-note]');
    let noteTimer;

    if (this.noteInput) {
      this.noteInput.addEventListener('input', () => {
        clearTimeout(noteTimer);
        noteTimer = setTimeout(async () => {
          const root = window.Shopify?.routes?.root || '/';
          await fetch(`${root}cart/update.js`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ note: this.noteInput.value }),
          });
        }, 450);
      });
    }

    this.querySelectorAll('[data-line-qty-btn]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const line = Number(btn.dataset.line);
        const qty = Math.max(0, Number(btn.dataset.qty));
        const root = window.Shopify?.routes?.root || '/';
        const res = await fetch(`${root}cart/change.js`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ line, quantity: qty }),
        });
        if (res.ok) window.location.reload();
      });
    });
  }
}

/* Register Custom Elements */
const register = (name, cls) => {
  if (!customElements.get(name)) customElements.define(name, cls);
};

register('velisse-header', VelisseHeader);
register('velisse-cart-drawer', VelisseCartDrawer);
register('velisse-product-form', VelisseProductForm);
register('velisse-catalog-filter', VelisseCatalogFilter);
register('velisse-cart-page', VelisseCartPage);

/* Initialize Editorial Reveals */
document.addEventListener('DOMContentLoaded', () => initRevealObserver());
document.addEventListener('shopify:section:load', (e) => initRevealObserver(e.target));
document.addEventListener('shopify:block:select', (e) => {
  initRevealObserver(e.target);
  const revealParent = e.target.closest('[data-reveal]');
  if (revealParent) revealParent.classList.add('is-revealed');
});
