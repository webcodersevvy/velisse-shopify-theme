/**
 * VÉLISSÉ Storefront Web Components & Editorial Choreography
 * Zero external runtime dependencies — native Custom Elements + Shopify Ajax API
 */

const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const moneyFormat = (cents, currencySymbol = '€') => {
  const amount = (Number(cents || 0) / 100);
  return `${currencySymbol}${amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2)}`;
};

function initRevealObserver(root = document) {
  const targets = root.querySelectorAll('[data-reveal]:not(.is-revealed)');
  if (!targets.length) return;

  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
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
    const root = window.Shopify?.routes?.root || '/';
    const res = await fetch(`${root}cart/change.js`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: key, quantity: Math.max(0, qty) }),
    });
    if (res.ok) {
      const cart = await res.json();
      this.renderCart(cart);
      document.dispatchEvent(new CustomEvent('velisse:cart-updated', { detail: cart }));
    }
  }

  renderCart(cart) {
    if (!this.bodyEl) return;
    const thresholdCents = Number(window.VELISSE?.freeShippingThreshold || 150) * 100;
    const pct = Math.min(100, Math.round((cart.total_price / Math.max(1, thresholdCents)) * 100));

    if (this.shippingBarEl) this.shippingBarEl.style.width = `${pct}%`;
    if (this.shippingTextEl) {
      if (cart.total_price >= thresholdCents) {
        this.shippingTextEl.textContent =
          '✓ COMPLIMENTARY EXPRESS SHIPPING UNLOCKED · CHAMPAGNE KEEPSAKE BOX INCLUDED';
      } else {
        const remaining = moneyFormat(thresholdCents - cart.total_price);
        this.shippingTextEl.textContent = `ADD ${remaining} FOR COMPLIMENTARY EXPRESS SHIPPING · KEEPSAKE BOX INCLUDED`;
      }
    }

    if (!cart.items || cart.items.length === 0) {
      this.bodyEl.innerHTML = `
        <div style="padding: 40px 0; display: flex; flex-direction: column; gap: 16px;">
          <p class="v-sub-title" style="font-size: 1.5rem;">Your bag is quietly empty.</p>
          <p class="v-body">Explore The Intimate Edit or Nuit de Calais to begin curating your silk wardrobe.</p>
          <a href="${window.Shopify?.routes?.root || '/'}collections/all" class="v-btn v-btn--primary">SHOP ALL SILHOUETTES</a>
        </div>`;
      if (this.footerEl) this.footerEl.hidden = true;
      return;
    }

    if (this.footerEl) this.footerEl.hidden = false;
    if (this.subtotalEl) this.subtotalEl.textContent = moneyFormat(cart.total_price);

    this.bodyEl.innerHTML = cart.items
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
      if (this.idInput) this.idInput.value = match.id;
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
   4. <velisse-catalog-filter> — Dual Edition & Silhouette Filter Tabs
   -------------------------------------------------------------------------- */
class VelisseCatalogFilter extends HTMLElement {
  connectedCallback() {
    this.activeEdition = 'all';
    this.activeCategory = 'all';
    this.editionTabs = this.querySelectorAll('[data-filter-edition]');
    this.categoryTabs = this.querySelectorAll('[data-filter-category]');
    this.cards = this.querySelectorAll('[data-product-card]');
    this.emptyState = this.querySelector('[data-filter-empty]');

    this.editionTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activeEdition = tab.dataset.filterEdition;
        this.updateTabStates(this.editionTabs, tab);
        this.applyFilters();
      });
    });

    this.categoryTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activeCategory = tab.dataset.filterCategory;
        this.updateTabStates(this.categoryTabs, tab);
        this.applyFilters();
      });
    });
  }

  updateTabStates(list, activeTab) {
    list.forEach((t) => {
      const isMatch = t === activeTab;
      t.classList.toggle('is-active', isMatch);
      t.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });
  }

  applyFilters() {
    let visibleCount = 0;
    this.cards.forEach((card) => {
      const ed = (card.dataset.edition || '').toLowerCase();
      const cat = (card.dataset.category || '').toLowerCase();
      const matchEd = this.activeEdition === 'all' || ed === this.activeEdition;
      const matchCat = this.activeCategory === 'all' || cat === this.activeCategory;
      const show = matchEd && matchCat;
      card.hidden = !show;
      if (show) visibleCount += 1;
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
