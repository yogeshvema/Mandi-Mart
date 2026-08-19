/**
 * MandiMart — Client-side interactions
 */

// --- 1. Toast Notification System ---
function showToast(message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast__item toast--${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'slideOutRight 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// --- 2. Modal System ---
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('modal--active');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('modal--active');
    document.body.style.overflow = '';
  }
}

function initModals() {
  document.querySelectorAll('.modal__overlay').forEach(overlay => {
    overlay.addEventListener('click', () => {
      const modal = overlay.closest('.modal');
      if (modal) closeModal(modal.id);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const active = document.querySelector('.modal--active');
      if (active) closeModal(active.id);
    }
  });
}

// --- 3. Favourite Toggle ---
async function toggleFavorite(productId, button) {
  const wasActive = button.classList.contains('card__fav-btn--active');

  // Optimistic update
  button.classList.toggle('card__fav-btn--active');

  // Update text if on detail page
  const textEl = button.querySelector('.fav-text');
  if (textEl) textEl.textContent = wasActive ? 'Save' : 'Saved';

  try {
    const res = await fetch('/toggle-favorite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId })
    });

    if (!res.ok) throw new Error('Failed');
    showToast(wasActive ? 'Removed from favourites' : 'Added to favourites');
  } catch (err) {
    // Revert
    button.classList.toggle('card__fav-btn--active');
    if (textEl) textEl.textContent = wasActive ? 'Saved' : 'Save';
    showToast('Could not update favourites', 'error');
  }
}

// --- 4. Search + Category Filtering ---
let searchTerm = '';
let activeCategory = 'all';

function applyFilters() {
  const grid = document.getElementById('products-grid');
  const noResults = document.getElementById('no-results');
  if (!grid) return;

  const cards = grid.querySelectorAll('.card');
  let visible = 0;

  cards.forEach(card => {
    const title = (card.dataset.title || '').toLowerCase();
    const category = (card.dataset.category || '').toLowerCase();

    const matchSearch = !searchTerm || title.includes(searchTerm.toLowerCase());
    const matchCat = activeCategory === 'all' || category === activeCategory;

    if (matchSearch && matchCat) {
      card.style.display = '';
      visible++;
    } else {
      card.style.display = 'none';
    }
  });

  if (noResults) {
    noResults.style.display = (visible === 0 && cards.length > 0) ? 'block' : 'none';
  }
}

function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

function initSearch() {
  const input = document.getElementById('search-input');
  if (!input) return;

  input.addEventListener('input', debounce((e) => {
    searchTerm = e.target.value.trim();
    applyFilters();
  }, 250));
}

function initCategoryChips() {
  const chips = document.querySelectorAll('.chip[data-category]');
  chips.forEach(chip => {
    chip.addEventListener('click', () => {
      chips.forEach(c => c.classList.remove('chip--active'));
      chip.classList.add('chip--active');
      activeCategory = chip.dataset.category;
      applyFilters();
    });
  });
}

// --- 5. Card Entrance Animation ---
function initCardAnimations() {
  const cards = document.querySelectorAll('.card');
  if (!cards.length) return;

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('animate-in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.05, rootMargin: '0px 0px 40px 0px' });

    cards.forEach((card, i) => {
      card.style.animationDelay = `${(i % 8) * 60}ms`;
      observer.observe(card);
    });
  } else {
    cards.forEach(card => card.classList.add('animate-in'));
  }
}

// --- 6. Delete Product ---
async function deleteProduct(productId) {
  if (!confirm('Delete this listing? This cannot be undone.')) return;

  try {
    const res = await fetch(`/delete-product/${productId}`, { method: 'POST' });
    if (!res.ok) throw new Error('Delete failed');

    // Remove card with animation
    const card = document.querySelector(`.card[data-product-id="${productId}"]`);
    if (card) {
      card.style.transition = 'opacity 0.3s, transform 0.3s';
      card.style.opacity = '0';
      card.style.transform = 'scale(0.95)';
      setTimeout(() => card.remove(), 300);
    } else {
      // On detail page, redirect to my products
      window.location.href = '/my_products';
      return;
    }

    showToast('Product deleted');
  } catch (err) {
    showToast('Error deleting product', 'error');
  }
}

// --- 7. Buy Product ---
async function buyProduct(productId) {
  if (!confirm('Confirm purchase of this item?')) return;

  try {
    const res = await fetch(`/buy/${productId}`, { method: 'POST' });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Purchase failed');
    }

    showToast('Purchase successful! 🎉');

    // Reload after short delay so user sees the toast
    setTimeout(() => window.location.reload(), 1200);
  } catch (err) {
    showToast(err.message || 'Error purchasing product', 'error');
  }
}

// --- 8. Navbar scroll shadow ---
function initNavbarScroll() {
  const nav = document.getElementById('main-navbar');
  if (!nav) return;

  const handleScroll = () => {
    if (window.scrollY > 10) {
      nav.classList.add('navbar--scrolled');
    } else {
      nav.classList.remove('navbar--scrolled');
    }
  };

  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();
}

// --- 9. Mobile Menu ---
function initMobileMenu() {
  const toggle = document.getElementById('mobile-menu-toggle');
  const menu = document.getElementById('mobile-menu');
  if (!toggle || !menu) return;

  toggle.addEventListener('click', () => {
    const isOpen = menu.classList.contains('mobile-menu--open');
    menu.classList.toggle('mobile-menu--open');
    toggle.setAttribute('aria-expanded', !isOpen);
    document.body.style.overflow = isOpen ? '' : 'hidden';
  });

  // Close when clicking a link
  menu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      menu.classList.remove('mobile-menu--open');
      toggle.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    });
  });
}

// --- 10. Init ---
document.addEventListener('DOMContentLoaded', () => {
  initSearch();
  initCategoryChips();
  initCardAnimations();
  initModals();
  initNavbarScroll();
  initMobileMenu();

  // Expose for inline handlers
  window.showToast = showToast;
  window.openModal = openModal;
  window.closeModal = closeModal;
  window.toggleFavorite = toggleFavorite;
  window.deleteProduct = deleteProduct;
  window.buyProduct = buyProduct;
});
