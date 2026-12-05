const search = document.querySelector('#search');
const sort = document.querySelector('#sort');
const grid = document.querySelector('#products');
const filters = [...document.querySelectorAll('[data-category]')];
const more = document.querySelector('#more');
const cartDialog = document.querySelector('#cart-dialog');
const detailDialog = document.querySelector('#product-dialog');
const cartItems = document.querySelector('#cart-items');
const toast = document.querySelector('#toast');
const labels = { hogar: 'Hogar', cuidado: 'Cuidado personal', alimentos: 'Alimentos' };
const currency = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const collator = new Intl.Collator('es', { sensitivity: 'base' });
const byId = new Map(products.map(product => [product.id, product]));
const pageSize = 8;
const maxQuantity = 99;
const cartKey = 'ecomarket-carrito-v1';

let activeCategory = 'todo';
let limit = pageSize;
let toastTimer;
const cart = readCart();

function readCart() {
  try {
    const entries = JSON.parse(localStorage.getItem(cartKey));
    if (!entries || typeof entries !== 'object') return {};
    return Object.fromEntries(Object.entries(entries).filter(([id, quantity]) =>
      byId.has(id) && Number.isInteger(quantity) && quantity > 0 && quantity <= maxQuantity
    ));
  } catch {
    return {};
  }
}

function normalize(text) {
  return text.toLocaleLowerCase('es').normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

function getResults() {
  const words = normalize(search.value).trim().split(/\s+/);
  const results = products.filter(product => {
    const text = normalize([product.name, product.description, ...product.categories.map(key => labels[key])].join(' '));
    return (activeCategory === 'todo' || product.categories.includes(activeCategory))
      && words.every(word => text.includes(word));
  });

  if (sort.value === 'price-up') results.sort((a, b) => a.price - b.price);
  if (sort.value === 'price-down') results.sort((a, b) => b.price - a.price);
  if (sort.value === 'name') results.sort((a, b) => collator.compare(a.name, b.name));
  return results;
}

// Product markup uses only the bundled catalog. Search text is never interpolated.
function cardMarkup(product) {
  return `<article class="card">
    <button class="product-image" type="button" data-detail="${product.id}" aria-label="Ver detalles de ${product.name}">
      <img src="catalogo/${encodeURIComponent(product.image)}" alt="" width="1024" height="1024" loading="lazy" decoding="async">
    </button>
    <div class="card-copy">
      <p>${product.categories.map(key => labels[key]).join(' · ')}</p>
      <h3>${product.name}</h3>
      <div class="card-actions"><strong>${currency.format(product.price)}</strong>
        <button type="button" class="button outline" data-add="${product.id}" aria-label="Añadir ${product.name} al carrito">Añadir <span aria-hidden="true">+</span></button>
      </div>
    </div>
  </article>`;
}

function renderCatalog(append = false) {
  const results = getResults();
  const firstNew = append ? grid.children.length : 0;
  const markup = results.slice(firstNew, limit).map(cardMarkup).join('');
  if (append) {
    grid.insertAdjacentHTML('beforeend', markup);
  } else {
    grid.innerHTML = markup;
  }
  const total = results.length;
  const shown = Math.min(limit, total);
  document.querySelector('#result-count').textContent = shown === total
    ? `${total} ${total === 1 ? 'producto' : 'productos'}`
    : `${shown} de ${total} productos`;
  document.querySelector('#no-results').hidden = total > 0;
  more.hidden = total <= limit;
  filters.forEach(button => button.setAttribute('aria-pressed', button.dataset.category === activeCategory));
  if (append) grid.children[firstNew]?.querySelector('button').focus();
}

function refreshCatalog() {
  limit = pageSize;
  renderCatalog();
}

function showDetail(product) {
  document.querySelector('#detail-title').textContent = product.name;
  document.querySelector('#detail-body').innerHTML = `<div class="detail">
    <img src="catalogo/${encodeURIComponent(product.image)}" alt="${product.name}" width="1024" height="1024">
    <div><p>${product.description}</p><p><strong>${currency.format(product.price)} COP</strong></p>
    <button type="button" class="button primary" data-add="${product.id}">Añadir al carrito</button>
    <p class="result-count" id="detail-status" role="status"></p></div>
  </div>`;
  detailDialog.showModal();
}

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = '';
  const status = detailDialog.open ? document.querySelector('#detail-status') : toast;
  status.textContent = message;
  toastTimer = setTimeout(() => { status.textContent = ''; }, 2800);
}

function updateCart(id, quantity) {
  if (quantity > maxQuantity) {
    notify('El máximo es de 99 unidades por producto.');
    return;
  }
  if (quantity > 0) cart[id] = quantity;
  else delete cart[id];
  try {
    localStorage.setItem(cartKey, JSON.stringify(cart));
  } catch {
    // The current cart stays usable when browser storage is unavailable.
  }
  renderCart();
}

function getCartRows() {
  return Object.entries(cart).map(([id, quantity]) => ({ product: byId.get(id), quantity }));
}

function renderCart() {
  const rows = getCartRows();
  const count = rows.reduce((sum, { quantity }) => sum + quantity, 0);
  const subtotal = rows.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);
  document.querySelector('#cart-count').textContent = count;
  document.querySelector('#cart-summary').hidden = count === 0;
  document.querySelector('#subtotal').textContent = `${currency.format(subtotal)} COP`;
  cartItems.innerHTML = rows.map(({ product, quantity }) => `<article class="cart-line">
    <img src="catalogo/${encodeURIComponent(product.image)}" alt="" width="56" height="56">
    <div><h3>${product.name}</h3><p>${currency.format(product.price * quantity)}</p>
      <div class="quantity" role="group" aria-label="Cantidad de ${product.name}">
        <button type="button" data-id="${product.id}" data-action="minus" aria-label="Disminuir cantidad de ${product.name}">−</button>
        <span>${quantity}</span>
        <button type="button" data-id="${product.id}" data-action="plus" aria-label="Aumentar cantidad de ${product.name}" ${quantity >= maxQuantity ? 'disabled' : ''}>+</button>
        <button type="button" class="remove" data-id="${product.id}" data-action="remove" aria-label="Quitar ${product.name}">Quitar</button>
      </div>
    </div></article>`).join('') || '<p>Tu carrito está vacío. Añade productos desde el catálogo.</p>';
}

filters.forEach(button => button.addEventListener('click', () => {
  activeCategory = button.dataset.category;
  refreshCatalog();
}));
search.addEventListener('input', refreshCatalog);
sort.addEventListener('change', refreshCatalog);
more.addEventListener('click', () => {
  limit += pageSize;
  renderCatalog(true);
});
document.querySelector('#reset').addEventListener('click', () => {
  search.value = '';
  sort.value = 'featured';
  activeCategory = 'todo';
  refreshCatalog();
  search.focus();
});
document.addEventListener('click', event => {
  const detail = event.target.closest('[data-detail]');
  const add = event.target.closest('[data-add]');
  if (detail) showDetail(byId.get(detail.dataset.detail));
  if (add) {
    const id = add.dataset.add;
    const previous = cart[id] || 0;
    updateCart(id, previous + 1);
    if (cart[id] !== previous) notify('Producto añadido al carrito.');
  }
});
document.querySelector('#open-cart').addEventListener('click', () => cartDialog.showModal());
cartItems.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { id, action } = button.dataset;
  const changes = { minus: cart[id] - 1, plus: cart[id] + 1, remove: 0 };
  updateCart(id, changes[action]);
  const next = Array.from(cartItems.querySelectorAll('button:not(:disabled)'));
  const focusTarget = next.find(item => item.dataset.id === id && item.dataset.action === action)
    || next.find(item => item.dataset.id === id) || next[0] || cartDialog.querySelector('.close');
  focusTarget.focus();
});
document.querySelector('#download-cart').addEventListener('click', () => {
  const rows = getCartRows();
  const subtotal = rows.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);
  const lines = rows.map(({ product, quantity }) => `${quantity} × ${product.name} — ${currency.format(product.price * quantity)} COP`);
  const contents = ['Mi lista de EcoMarket', '', ...lines, '', `Subtotal: ${currency.format(subtotal)} COP`].join('\n');
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'lista-ecomarket.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

const navLinks = [...document.querySelectorAll('nav a')];
function markCurrentSection() {
  const active = navLinks.find(link => link.hash === location.hash) || navLinks[0];
  navLinks.forEach(link => {
    if (link === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('hashchange', markCurrentSection);
markCurrentSection();
renderCatalog();
renderCart();
