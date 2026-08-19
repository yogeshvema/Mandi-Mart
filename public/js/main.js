/**
 * MandiMart — Client-side interactions
 */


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


async function toggleFavorite(productId, button) {
  const wasActive = button.classList.contains('card__fav-btn--active');

  
  button.classList.toggle('card__fav-btn--active');

  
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
    
    button.classList.toggle('card__fav-btn--active');
    if (textEl) textEl.textContent = wasActive ? 'Saved' : 'Save';
    showToast('Could not update favourites', 'error');
  }
}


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


async function deleteProduct(productId) {
  if (!confirm('Delete this listing? This cannot be undone.')) return;

  try {
    const res = await fetch(`/delete-product/${productId}`, { method: 'POST' });
    if (!res.ok) throw new Error('Delete failed');

    
    const card = document.querySelector(`.card[data-product-id="${productId}"]`);
    if (card) {
      card.style.transition = 'opacity 0.3s, transform 0.3s';
      card.style.opacity = '0';
      card.style.transform = 'scale(0.95)';
      setTimeout(() => card.remove(), 300);
    } else {
      
      window.location.href = '/my_products';
      return;
    }

    showToast('Product deleted');
  } catch (err) {
    showToast('Error deleting product', 'error');
  }
}


async function buyProduct(productId) {
  if (!confirm('Confirm purchase of this item?')) return;

  try {
    const res = await fetch(`/buy/${productId}`, { method: 'POST' });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Purchase failed');
    }

    showToast('Purchase successful! 🎉');

    
    setTimeout(() => window.location.reload(), 1200);
  } catch (err) {
    showToast(err.message || 'Error purchasing product', 'error');
  }
}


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

  
  menu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      menu.classList.remove('mobile-menu--open');
      toggle.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    });
  });
}


document.addEventListener('DOMContentLoaded', () => {
  initSearch();
  initCategoryChips();
  initCardAnimations();
  initModals();
  initNavbarScroll();
  initMobileMenu();

  
  window.showToast = showToast;
  window.openModal = openModal;
  window.closeModal = closeModal;
  window.toggleFavorite = toggleFavorite;
  window.deleteProduct = deleteProduct;
  window.buyProduct = buyProduct;
});
