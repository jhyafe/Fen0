'use strict';
const menu = document.querySelector('#main-nav');
const menuToggle = document.querySelector('#menu-toggle');
menuToggle.addEventListener('click', () => {
  const open = menuToggle.getAttribute('aria-expanded') !== 'true';
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? '關閉選單' : '開啟選單');
  menu.classList.toggle('open', open);
});
menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  menu.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', '開啟選單');
}));
const searchToggle = document.querySelector('#search-toggle');
const searchPanel = document.querySelector('#search-panel');
const searchInput = document.querySelector('#search-input');
searchToggle.addEventListener('click', () => {
  searchPanel.hidden = !searchPanel.hidden;
  searchToggle.setAttribute('aria-expanded', String(!searchPanel.hidden));
  if (!searchPanel.hidden) searchInput.focus();
});
let category = 'all';
let query = '';
const cards = [...document.querySelectorAll('.product-card')];
const filters = [...document.querySelectorAll('[data-filter]')];
function filterProducts() {
  let count = 0;
  cards.forEach(card => {
    const match = (category === 'all' || card.dataset.category === category) && card.dataset.name.toLocaleLowerCase().includes(query);
    card.hidden = !match;
    if (match) count++;
  });
  document.querySelector('#result-count').textContent = `${count} 件選品`;
  document.querySelector('#no-results').hidden = count > 0;
}
filters.forEach(button => button.addEventListener('click', () => {
  category = button.dataset.filter;
  filters.forEach(filter => {
    const active = filter === button;
    filter.classList.toggle('active', active);
    filter.setAttribute('aria-pressed', String(active));
  });
  filterProducts();
}));
searchPanel.addEventListener('submit', event => {
  event.preventDefault();
  query = searchInput.value.trim().toLocaleLowerCase();
  filterProducts();
  document.querySelector('#products').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
});
document.querySelector('#reset-search').addEventListener('click', () => {
  query = '';
  searchInput.value = '';
  filters[0].click();
});
const products = [
  { image: 'pho-chips.png', name: 'Lay’s 河內牛肉河粉風味洋芋片', description: '圖片包裝標示為 HANOI BEEF PHO 口味，將河粉主題呈現在洋芋片包裝上。' },
  { image: 'milk-original.png', name: 'TH true MILK 乳飲品', description: '原味與低糖兩款口味，可切換查看商品圖片與介紹。', flavors: {
    original: { image: 'milk-original.png', label: '原味', description: '原味款圖片包裝標示 NGUYÊN CHẤT，搭配早餐與水果的生活情境呈現。' },
    'less-sugar': { image: 'milk-less-sugar.png', label: '低糖', description: '低糖款圖片包裝標示 ÍT ĐƯỜNG，藍白包裝搭配日常餐桌情境。' }
  } },
  { image: 'corn-snack.png', name: 'Oishi 玉米起司風味點心', description: '圖片包裝標示 Snack Bắp Vị Phô Mai，以玉米與起司圖像呈現風味。' }
];
const dialog = document.querySelector('#product-dialog');
const productContent = window.VietContentStore.load();
const productContentKeys = ['pho', 'milk', 'corn'];
function showProductContent(key) {
  const entry = productContent.entries[key];
  document.querySelector('#dialog-description').textContent = entry.description;
  document.querySelector('.dialog-note').textContent = productContent.note;
}
const flavorOptions = document.querySelector('#flavor-options');
const selectedFlavor = document.querySelector('#selected-flavor');
function showMilkFlavor(flavorKey) {
  const product = products[1];
  const flavor = product.flavors[flavorKey];
  const image = document.querySelector('#dialog-image');
  image.src = `assets/images/${flavor.image}`;
  image.alt = `${product.name}（${flavor.label}）`;
  showProductContent(`milk.${flavorKey}`);
  selectedFlavor.textContent = `目前口味：${flavor.label}`;
}
flavorOptions.addEventListener('change', event => {
  if (event.target.matches('input[name="milk-flavor"]')) showMilkFlavor(event.target.value);
});
document.querySelectorAll('[data-product]').forEach(button => button.addEventListener('click', () => {
  const product = products[Number(button.dataset.product)];
  const image = document.querySelector('#dialog-image');
  image.src = `assets/images/${product.image}`;
  image.alt = product.name;
  document.querySelector('#dialog-title').textContent = product.name;
  showProductContent(productContentKeys[Number(button.dataset.product)]);
  flavorOptions.hidden = !product.flavors;
  selectedFlavor.hidden = !product.flavors;
  if (product.flavors) {
    flavorOptions.querySelector('input[value="original"]').checked = true;
    showMilkFlavor('original');
  }
  dialog.showModal();
}));
document.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
document.querySelector('.dialog-done').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) { const box = dialog.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close(); } });
document.querySelector('#year').textContent = new Date().getFullYear();
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      menu.querySelectorAll('a').forEach(link => link.classList.toggle('active', link.hash === `#${entry.target.id}`));
    });
  }, { rootMargin: '-15% 0px -60% 0px', threshold: 0 });
  ['home', 'products', 'moments', 'story'].forEach(id => observer.observe(document.getElementById(id)));
}
