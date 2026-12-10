(() => {
  'use strict';
  const products = window.SHOP_PRODUCTS || [], $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  function formatPrice(value) {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount < 0)
      return 'Цена не указана';
    return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(amount);
  }
  function calculateDiscount(price, oldPrice) {
    const current = Number(price), previous = Number(oldPrice);
    if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0 || current < 0 || current >= previous)
      return 0;
    return Math.round((previous - current) / previous * 100);
  }
  function getProductStatus(product) {
    const quantity = Number(product?.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0)
      return 'Нет в наличии';
    if (quantity <= 5)
      return 'Заканчивается';
    return 'В наличии';
  }
  function createProductSummary(product, maxLength = 120) {
    const name = String(product?.name || 'Товар');
    const description = String(product?.short || product?.description || '');
    const clean = description.replace(/\s+/g, ' ').trim();
    const limit = Math.max(20, Number(maxLength) || 120);
    const summary = clean || `${name} — товар из каталога VoltMarket.`;
    return summary.length > limit ? `${summary.slice(0, limit - 1).trimEnd()}…` : summary;
  }
  const money = formatPrice;
  function buildProductSeoDescription(product) {
    const details = (product.specs || []).slice(0, 3).join(', ');
    return `${product.name} — ${product.category.toLowerCase()}. ${product.description || product.short} ${details}`.slice(0, 320);
  }
  function findProducts(query) {
    const normalized = String(query || '').trim().toLocaleLowerCase('ru-RU');
    if (!normalized) return [];
    return products.filter(product => [product.name, product.category, product.short, product.description, ...(product.specs || [])]
      .join(' ').toLocaleLowerCase('ru-RU').includes(normalized));
  }
  function responsiveImageAttrs(src, alt, loading = 'lazy') {
    const safeSrc = String(src || '');
    const safeAlt = String(alt || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const match = safeSrc.match(/^(images\/product-photos\/)([^/]+)\.webp$/);
    const responsive = match ? ` srcset="${match[1]}${match[2]}-120w.webp 120w, ${safeSrc} ${getImageWidth(safeSrc)}w" sizes="(max-width: 600px) 46vw, (max-width: 1000px) 30vw, 240px"` : '';
    return `src="${safeSrc}"${responsive} alt="${safeAlt}" loading="${loading}" decoding="async"`;
  }
  function getImageWidth(src) {
    const product = products.find(item => item.image === src);
    return Number(product?.imageWidth) || 240;
  }
  const volatileStore = new Map();
  const STORAGE_KEYS = ['voltmarket-favorites', 'voltmarket-cart', 'voltmarket-orders', 'voltmarket-theme', 'voltmarket-user'];
  const read = (k, d = []) => {
    try {
      const raw = window.localStorage.getItem(k);
      if (raw !== null) {
        const value = JSON.parse(raw);
        volatileStore.set(k, value);
        return value;
      }
    }
    catch (e) {
      console.warn('VoltMarket: localStorage недоступен', e);
    }
    try {
      const raw = window.sessionStorage.getItem(k);
      if (raw !== null) {
        const value = JSON.parse(raw);
        volatileStore.set(k, value);
        return value;
      }
    }
    catch (e) { }
    return volatileStore.has(k) ? volatileStore.get(k) : d;
  };
  const write = (k, v) => {
    volatileStore.set(k, v);
    const raw = JSON.stringify(v);
    let saved = false;
    try {
      window.localStorage.setItem(k, raw);
      saved = true;
    }
    catch (e) {
      console.warn('VoltMarket: не удалось записать localStorage', e);
    }
    try {
      window.sessionStorage.setItem(k, raw);
    }
    catch (e) { }
    return saved;
  };
  let favorites = new Set(read('voltmarket-favorites', [])), cart = normalizeCart(read('voltmarket-cart', [])), orders = read('voltmarket-orders', []);
  if (!Array.isArray(orders))
    orders = [];
  function normalizeCart(value) {
    if (!Array.isArray(value))
      return [];
    const merged = new Map();
    value.forEach(x => {
      if (!x || typeof x !== 'object')
        return;
      const id = String(x.id || x.productId || x.product_id || '');
      const qty = Math.max(0, Math.floor(+(x.qty ?? x.quantity ?? 1) || 0));
      if (id && qty)
        merged.set(id, (merged.get(id) || 0) + qty);
    });
    return [...merged].map(([id, qty]) => ({ id, qty }));
  }
  const productById = id => products.find(p => p.id === id);
  function toast(msg) {
    const e = $('#toast'); if (!e)
      return; e.textContent = msg; e.classList.add('is-visible'); clearTimeout(e._hideTimer); e._hideTimer = setTimeout(() => e.classList.remove('is-visible'), 2400);
  }
  function syncState() {
    favorites = new Set(read('voltmarket-favorites', []));
    cart = normalizeCart(read('voltmarket-cart', []));
    orders = read('voltmarket-orders', []);
    if (!Array.isArray(orders))
      orders = [];
  }
  function updateCounts() {
    const favoriteTotal = favorites.size, cartTotal = cart.reduce((n, x) => n + (+x.qty || 0), 0), orderTotal = Array.isArray(orders) ? orders.length : 0;
    $$('#favorite-count').forEach(el => el.textContent = favoriteTotal);
    $$('#cart-count').forEach(el => el.textContent = cartTotal);
    $$('#orders-count').forEach(el => el.textContent = orderTotal);
    const fc = $('#favorites-filter-count');
    if (fc)
      fc.textContent = `(${favoriteTotal})`;
  }
  function average(p) { const all = [...(p.reviewList || []), ...read('voltmarket-user-reviews-' + p.id, [])]; return all.length ? all.reduce((s, r) => s + (+r.rating || 0), 0) / all.length : 0; }
  function reviewCount(p) { return (p.reviewList || []).length + read('voltmarket-user-reviews-' + p.id, []).length; }
  function href(p) { return ['nova-x', 'pulse', 'soundmax', 'tabpro'].includes(p.id) ? `product-${p.id}.html` : `product.html?id=${encodeURIComponent(p.id)}`; }
  function cartQty(id) { return cart.find(x => x.id === id)?.qty || 0; }
  function cartButton(p) { return cartQty(p.id) > 0 ? `<a class="cart-add in-cart" href="cart.html">✓ В корзине · ${cartQty(p.id)}</a>` : `<button class="cart-add" type="button" data-cart-add="${p.id}">＋ В корзину</button>`; }
  function card(p) {
    const status = getProductStatus(p), low = status === 'Заканчивается', avg = average(p), discount = calculateDiscount(p.price, p.oldPrice);
    return `<article class="product-card reveal-card"><div class="product-card-media"><a href="${href(p)}"><img ${responsiveImageAttrs(p.image, p.name)}></a><span class="product-badge">${discount ? `−${discount}%` : p.tag}</span><button class="favorite-button ${favorites.has(p.id) ? 'is-favorite' : ''}" type="button" data-favorite-id="${p.id}" aria-label="${favorites.has(p.id) ? 'Убрать из избранного' : 'В избранное'}" aria-pressed="${String(favorites.has(p.id))}">${favorites.has(p.id) ? '♥' : '♡'}</button></div><div class="product-card-body"><span class="product-category">${p.category}</span><h3><a href="${href(p)}">${p.name}</a></h3><p class="product-summary">${createProductSummary(p, 105)}</p><div class="product-rating"><span class="stars" aria-label="Рейтинг товара">★★★★★</span> <span class="rating-number" data-rating="${avg.toFixed(2)}">0.0</span><span class="rating-count">(${reviewCount(p)})</span></div><p class="stock-line ${low ? 'low' : ''}">${low ? `⚠ Количество ограничено — осталось ${p.quantity} шт.` : status === 'Нет в наличии' ? status : `В наличии: ${p.quantity} шт.`}</p><div class="product-price-row"><strong class="product-price">${money(p.price)}</strong>${p.oldPrice ? `<del class="product-old-price">${money(p.oldPrice)}</del>` : ''}</div><div class="product-card-actions"><button class="button button-primary" type="button" data-order-id="${p.id}" ${status === 'Нет в наличии' ? 'disabled' : ''}>Заказать</button><a class="product-more" href="${href(p)}">Подробнее ↗</a></div>${cartButton(p)}</div></article>`;
  }
  function observeCards() {
    const cards = $$('.reveal-card'); if (!('IntersectionObserver' in window)) {
      cards.forEach(c => { c.classList.add('is-visible'); animateRating(c); });
      return;
    } const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        animateRating(entry.target);
        io.unobserve(entry.target);
      }
    }), { threshold: .12 }); cards.forEach(c => io.observe(c));
  }
  function animateHeroStats() {
    const nodes = $$('[data-count-target]'); if (!nodes.length)
      return; nodes.forEach(el => {
        if (el.dataset.animated)
          return; el.dataset.animated = '1'; const target = Number(el.dataset.countTarget), decimals = Number(el.dataset.countDecimals || 0), suffix = el.dataset.countSuffix || '', start = performance.now(), duration = 1250; function tick(now) {
            const t = Math.min(1, (now - start) / duration), ease = 1 - Math.pow(1 - t, 3), value = target * ease; el.textContent = value.toFixed(decimals) + suffix; if (t < 1)
              requestAnimationFrame(tick);
          } requestAnimationFrame(tick);
      });
  }
  function animateRating(card) {
    const el = $('.rating-number', card); if (!el || el.dataset.done)
      return; el.dataset.done = '1'; const target = +el.dataset.rating, start = performance.now(), duration = 900; function frame(now) {
        const t = Math.min(1, (now - start) / duration), ease = 1 - Math.pow(1 - t, 3); el.textContent = (target * ease).toFixed(1); if (t < 1)
          requestAnimationFrame(frame);
      } requestAnimationFrame(frame);
  }
  function renderLists() { $$('[data-product-list]').forEach(el => { let t = el.dataset.productList, arr = t === 'promo' ? products.filter(p => p.promo).slice(0, 4) : t === 'featured' ? products.filter(p => p.featured).slice(0, 4) : products; el.innerHTML = arr.map(card).join(''); }); renderCatalog(); observeCards(); }
  function renderCatalog() {
    let grid = $('#catalog-grid'); if (!grid)
      return; const params = new URLSearchParams(location.search), q = ($('#catalog-search')?.value || '').trim().toLowerCase(), cat = $('input[name=category]:checked')?.value || 'all', favOnly = $('#favorites-only')?.checked || params.get('favorites') === '1', promoOnly = $('#promo-only')?.checked || params.get('promo') === '1'; if ($('#favorites-only'))
      $('#favorites-only').checked = favOnly; if ($('#promo-only'))
      $('#promo-only').checked = promoOnly; let arr = products.filter(p => (cat === 'all' || p.category === cat) && (!promoOnly || p.promo) && (!favOnly || favorites.has(p.id)) && (!q || `${p.name} ${p.category} ${p.short} ${p.description || ''} ${(p.specs || []).join(' ')}`.toLowerCase().includes(q))); let sort = $('#catalog-sort')?.value || 'popular'; if (sort === 'price-asc')
      arr.sort((a, b) => a.price - b.price); if (sort === 'price-desc')
      arr.sort((a, b) => b.price - a.price); if (sort === 'rating')
      arr.sort((a, b) => average(b) - average(a)); if (sort === 'popular')
      arr.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || reviewCount(b) - reviewCount(a)); grid.innerHTML = arr.map(card).join(''); if ($('#results-count'))
      $('#results-count').textContent = `Найдено товаров: ${arr.length}`; if ($('#empty-state'))
      $('#empty-state').hidden = !!arr.length; updateCounts(); observeCards();
  }
  function addCart(id) {
    const p = productById(id);
    if (!p)
      return;
    const saved = normalizeCart(read('voltmarket-cart', cart));
    cart = saved;
    let item = cart.find(x => x.id === id);
    if (item) {
      if (item.qty >= p.quantity) {
        toast('Достигнуто максимальное количество товара');
        return;
      }
      item.qty++;
    }
    else {
      if (p.quantity < 1) {
        toast('Товара временно нет в наличии');
        return;
      }
      cart.push({ id, qty: 1 });
    }
    write('voltmarket-cart', cart);
    favorites = new Set(read('voltmarket-favorites', []));
    updateCounts();
    renderLists();
    renderCart();
    toast('Товар добавлен в корзину');
  }
  let currentUser = read('voltmarket-user', null);
  function validPersonName(v) { return /^[A-Za-zА-Яа-яЁё ]{2,40}$/.test(v.trim()); }
  function phoneDigits(v) { return String(v || '').replace(/\D/g, '').slice(0, 11); }
  function formatPhone(v) {
    let d = phoneDigits(v); if (!d)
      return '79'; if (!d.startsWith('79'))
      d = '79' + d.replace(/^7?9?/, ''); d = d.slice(0, 11); return `7 (9${d.slice(2, 4)}) ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9, 11)}`.trim();
  }
  function initAccount() {
    const host = $('.header-actions');
    if (!host)
      return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'account-trigger';
    btn.id = 'account-trigger';
    btn.textContent = currentUser ? `☺ ${currentUser.nickname}` : 'Войти';
    host.insertBefore(btn, host.firstChild);
    const dlg = document.createElement('dialog');
    dlg.className = 'account-dialog';
    dlg.id = 'account-dialog';
    dlg.innerHTML = `<form method="dialog" class="dialog-close-form"><button class="dialog-close" aria-label="Закрыть">×</button></form><div class="dialog-content"><span class="eyebrow">АККАУНТ VOLTMARKET</span><h2 id="account-heading">Вход или регистрация</h2><p class="dialog-intro">Профиль и ваши данные сохраняются в этом браузере.</p><div class="account-tabs"><button type="button" data-auth-mode="register" class="is-active">Регистрация</button><button type="button" data-auth-mode="login">Вход</button></div><form id="account-form" class="order-form"><label>Имя<input name="name" maxlength="40" autocomplete="name" placeholder="Ваше имя" required></label><label>Никнейм<input name="nickname" maxlength="24" autocomplete="nickname" placeholder="Ваш никнейм" required></label><label>Почта<input name="email" type="email" autocomplete="email" placeholder="name@example.com" required></label><button class="button button-primary button-wide" type="submit">Создать аккаунт</button><p class="form-hint">Демо-аккаунт без пароля и серверной проверки почты. Доступен только в этом браузере.</p><p class="form-success" id="account-status" role="status" hidden></p></form><button type="button" class="text-link account-logout" hidden>Выйти из аккаунта</button></div>`;
    document.body.append(dlg);
    const form = $('#account-form'), modeBtns = $$('[data-auth-mode]', dlg);
    function setMode(mode) { dlg.dataset.mode = mode; modeBtns.forEach(b => b.classList.toggle('is-active', b.dataset.authMode === mode)); form.elements.name.closest('label').hidden = mode === 'login'; form.elements.name.required = mode === 'register'; form.querySelector('button[type=submit]').textContent = mode === 'login' ? 'Войти' : 'Создать аккаунт'; $('#account-heading').textContent = mode === 'login' ? 'Вход в аккаунт' : 'Регистрация'; }
    modeBtns.forEach(b => b.addEventListener('click', () => setMode(b.dataset.authMode)));
    function update() {
      currentUser = read('voltmarket-user', null); btn.textContent = currentUser ? `☺ ${currentUser.nickname}` : 'Войти'; $('.account-logout', dlg).hidden = !currentUser; form.hidden = !!currentUser; $('#account-status').hidden = !currentUser; if (currentUser)
        $('#account-status').textContent = `Вы вошли как ${currentUser.name} (@${currentUser.nickname}) · ${currentUser.email}`;
    }
    btn.addEventListener('click', () => {
      update(); setMode(currentUser ? 'login' : 'register'); if (dlg.showModal)
        dlg.showModal();
      else
        dlg.setAttribute('open', '');
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const f = form.elements, mode = dlg.dataset.mode, name = f.name.value.trim(), nickname = f.nickname.value.trim(), email = f.email.value.trim().toLowerCase();
      if (mode === 'register' && !validPersonName(name)) {
        f.name.setCustomValidity('Только русские или английские буквы и пробелы');
        f.name.reportValidity();
        f.name.setCustomValidity('');
        return;
      }
      if (!/^[A-Za-zА-Яа-яЁё0-9_]{2,24}$/.test(nickname)) {
        f.nickname.setCustomValidity('2–24 символа: буквы, цифры или _');
        f.nickname.reportValidity();
        f.nickname.setCustomValidity('');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        f.email.reportValidity();
        return;
      }
      if (mode === 'register') {
        currentUser = { name, nickname, email, createdAt: Date.now() };
        write('voltmarket-user', currentUser);
        update();
        toast('Аккаунт создан в этом браузере');
        dlg.close();
      }
      else {
        const saved = read('voltmarket-user', null);
        if (!saved || saved.nickname.toLowerCase() !== nickname.toLowerCase() || saved.email !== email) {
          toast('Профиль с такими никнеймом и почтой не найден в этом браузере');
          return;
        }
        currentUser = saved;
        update();
        toast('Вы вошли в аккаунт');
        dlg.close();
      }
    });
    $('.account-logout', dlg).addEventListener('click', () => {
      currentUser = null; try {
        localStorage.removeItem('voltmarket-user');
      }
        catch (e) { } volatileStore.delete('voltmarket-user'); update(); toast('Вы вышли из аккаунта');
    });
    update();
    setMode('register');
  }
  function openOrder(id) {
    if (!currentUser) {
      toast('Для оформления заказа войдите или зарегистрируйтесь');
      $('#account-trigger')?.click();
      return;
    } const d = $('#order-dialog'); if (!d) {
      location.href = 'cart.html';
      return;
    } const p = productById(id), cartMode = id === '__cart__'; $('#order-success').hidden = true; const form = $('#order-form'); form.reset(); if (currentUser)
      form.elements.name.value = currentUser.name; form.elements.phone.value = '79'; $('#order-product-id').value = id; $('#order-product-name').value = cartMode ? `Корзина · ${cart.reduce((n, x) => n + x.qty, 0)} товар(ов)` : p ? `${p.name} — ${money(p.price)}` : ''; if (d.showModal)
      d.showModal();
    else
      d.setAttribute('open', '');
  }
  function renderCart() {
    const root = $('#cart-content');
    if (!root)
      return;
    cart = normalizeCart(cart).filter(x => productById(x.id));
    let total = 0;
    if (cart.length) {
      const rows = cart.map(x => {
        const p = productById(x.id), lineTotal = p.price * x.qty;
        total += lineTotal;
        return `<tr><th scope="row"><div class="cart-product-cell"><img ${responsiveImageAttrs(p.image, p.name)}><a href="${href(p)}">${p.name}</a></div></th><td data-label="Цена">${money(p.price)}</td><td data-label="Количество"><div class="quantity-control"><button type="button" data-qty="${p.id}" data-delta="-1" aria-label="Уменьшить количество товара ${p.name}" ${x.qty <= 1 ? 'disabled' : ''}>−</button><b aria-live="polite">${x.qty}</b><button type="button" data-qty="${p.id}" data-delta="1" aria-label="Увеличить количество товара ${p.name}" ${x.qty >= p.quantity ? 'disabled' : ''}>＋</button></div></td><td data-label="Сумма">${money(lineTotal)}</td><td data-label="Действие"><button class="remove-item" type="button" data-remove="${p.id}" aria-label="Удалить ${p.name} из корзины">Удалить</button></td></tr>`;
      }).join('');
      root.innerHTML = `<div class="responsive-table-wrap" role="region" aria-label="Содержимое корзины" tabindex="0"><table class="cart-table"><caption>Выбранные товары</caption><thead><tr><th scope="col">Товар</th><th scope="col">Цена</th><th scope="col">Количество</th><th scope="col">Сумма</th><th scope="col">Действие</th></tr></thead><tbody>${rows}</tbody></table></div><div class="cart-summary"><span>Итого</span><strong>${money(total)}</strong></div><button class="button button-primary" id="checkout-cart" type="button">Оформить заявку ↗</button>`;
    }
    else {
      root.innerHTML = '<div class="empty-cart"><h2>Корзина пока пуста</h2><p>Добавьте товары из каталога — они появятся здесь.</p><a class="button button-primary" href="catalog.html">Перейти в каталог</a></div>';
    }
    write('voltmarket-cart', cart);
    updateCounts();
  }
  function renderOrders() {
    const el = $('#orders-content');
    if (!el)
      return;
    orders = Array.isArray(read('voltmarket-orders', orders)) ? read('voltmarket-orders', orders) : [];
    el.innerHTML = orders.length ? orders.slice().reverse().map(o => {
      const items = Array.isArray(o.items) ? o.items : [];
      const rows = items.map(i => `${String(i.name || productById(i.id)?.name || 'Товар')} × ${Math.max(1, +i.qty || 1)}`).join(', ');
      return `<article class="order-item"><strong>Заявка №${String(o.id || '—')}</strong><p>${String(o.date || '')} · ${String(o.status || 'Заявка принята')}</p><p>${rows}</p><p>Получатель: ${String(o.name || '—')} · ${String(o.phone || '—')}</p><p>Пункт выдачи: ${String(o.store || '—')}</p></article>`;
    }).join('') : '<div class="empty-cart"><h2>Заявок пока нет</h2><p>Оформленные заявки будут отображаться здесь.</p><a class="button button-primary" href="catalog.html">Выбрать товары</a></div>';
  }
  function renderReviews(p) {
    const el = $('#product-reviews'); if (!el)
      return; const seeded = p.reviewList || [], user = read('voltmarket-user-reviews-' + p.id, []), reviews = [...seeded, ...user]; el.innerHTML = reviews.map(r => `<article class="review-card"><div class="review-meta"><strong>${r.name}</strong><span class="review-stars">${'★'.repeat(+r.rating)}${'☆'.repeat(5 - (+r.rating))}</span></div>${r.text ? `<p>${String(r.text).replace(/[<>]/g, '')}</p>` : '<p class="rating-only">Покупатель оставил только оценку</p>'}<small>${r.date || ''}</small></article>`).join(''); const avg = reviews.reduce((s, r) => s + (+r.rating), 0) / reviews.length; $('#detail-rating').innerHTML = `<span class="stars">★★★★★</span> ${avg.toFixed(2)} <span>${reviews.length} отзывов покупателей</span>`; $('#detail-rating').dataset.average = avg.toFixed(2);
  }
  function initProduct() {
    const root = $('[data-product-page]');
    if (!root)
      return;
    const id = root.dataset.productPage === 'query' ? new URLSearchParams(location.search).get('id') : root.dataset.productPage, p = productById(id) || products[0];
    document.title = p.name + ' — VoltMarket';
    $('#product-crumb').textContent = p.name;
    $('#detail-category').textContent = p.category.toUpperCase();
    $('#detail-name').textContent = p.name;
    $('#detail-description').textContent = p.description || p.short;
    const descriptionMeta = document.querySelector('meta[name="description"]');
    if (descriptionMeta) descriptionMeta.content = buildProductSeoDescription(p) + ' Купить в VoltMarket.';
    document.title = `${p.name} — купить в VoltMarket`;
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = location.href;
    const gallery = (p.gallery && p.gallery.length ? p.gallery : [p.image]).filter(Boolean);
    $('#detail-image').src = gallery[0] || p.image;
    $('#detail-image').alt = p.name;
    $('#detail-image').setAttribute('decoding', 'async');
    const detailAttrs = responsiveImageAttrs(p.image, p.name, 'eager');
    const srcsetMatch = detailAttrs.match(/srcset="([^"]+)"/), sizesMatch = detailAttrs.match(/sizes="([^"]+)"/);
    if (srcsetMatch)
      $('#detail-image').setAttribute('srcset', srcsetMatch[1]);
    else
      $('#detail-image').removeAttribute('srcset');
    if (sizesMatch)
      $('#detail-image').setAttribute('sizes', sizesMatch[1]);
    const galleryRoot = $('#detail-gallery');
    if (galleryRoot) {
      galleryRoot.innerHTML = gallery.map((src, i) => `<button class="gallery-thumb ${i === 0 ? 'is-active' : ''}" type="button" data-gallery-index="${i}" aria-label="Показать фото ${i + 1} товара ${p.name}" aria-pressed="${String(i === 0)}"><img ${responsiveImageAttrs(src, `${p.name} — фото ${i + 1}`)}></button>`).join('');
      galleryRoot.dataset.images = JSON.stringify(gallery);
    }
    $('#detail-tag').textContent = p.tag.toUpperCase();
    $('#detail-price').textContent = money(p.price);
    $('#detail-old-price').textContent = p.oldPrice ? money(p.oldPrice) : '';
    $('#detail-stock').textContent = p.quantity <= 5 ? `⚠ Количество ограничено — осталось ${p.quantity} шт.` : `В наличии: ${p.quantity} шт.`;
    $('#detail-spec-list').innerHTML = p.specs.map(s => `<li>${s}</li>`).join('');
    const detailMore = $('#detail-extra');
    if (detailMore)
      detailMore.innerHTML = `<div><b>Категория</b><span>${p.category}</span></div><div><b>Артикул</b><span>VM-${p.id.toUpperCase()}</span></div><div><b>Остаток</b><span>${p.quantity} шт.</span></div><div><b>Отзывы</b><span>${reviewCount(p)}</span></div>`;
    const order = $('#detail-order');
    order?.addEventListener('click', () => openOrder(p.id));
    const cartBtn = $('#detail-cart');
    function refreshCartBtn() {
      if (!cartBtn)
        return; syncState(); const qty = cartQty(p.id); cartBtn.textContent = qty ? `✓ В корзине (${qty}) — перейти` : '＋ В корзину'; cartBtn.classList.toggle('in-cart', qty > 0); cartBtn.onclick = () => {
          if (cartQty(p.id)) {
            location.href = 'cart.html';
          }
          else {
            addCart(p.id);
            refreshCartBtn();
          }
        };
    }
    refreshCartBtn();
    const fav = $('#detail-favorite');
    function refreshFav() {
      syncState(); if (fav) {
        fav.textContent = favorites.has(p.id) ? '♥ В избранном' : '♡ В избранное';
        fav.classList.toggle('is-favorite', favorites.has(p.id));
        fav.setAttribute('aria-pressed', String(favorites.has(p.id)));
      }
    }
    refreshFav();
    fav?.addEventListener('click', () => { syncState(); favorites.has(p.id) ? favorites.delete(p.id) : favorites.add(p.id); write('voltmarket-favorites', [...favorites]); refreshFav(); updateCounts(); renderLists(); });
    renderReviews(p);
    $('#product-review-form')?.addEventListener('submit', e => { e.preventDefault(); const f = e.currentTarget, arr = read('voltmarket-user-reviews-' + p.id, []); arr.push({ name: f.elements.name.value, rating: +f.elements.rating.value, text: f.elements.text.value, date: new Date().toLocaleDateString('ru-RU') }); write('voltmarket-user-reviews-' + p.id, arr); f.reset(); renderReviews(p); toast('Отзыв добавлен'); });
  }
  function renderStoreReviews() {
    const el = $('#store-reviews'); if (!el)
      return; const defaults = [['Ирина', 5, 'Понравилось, что характеристики и наличие видны сразу.'], ['Денис', 4, 'Удобно сравнивать товары. Хотелось бы больше способов доставки.'], ['Ольга', 5, 'Быстро нашла нужные наушники, оформление понятное.'], ['Михаил', 3, 'Каталог хороший, но некоторые описания хотелось бы подробнее.'], ['Артём', 5, 'Понравилась аккуратная подача и простая корзина.'], ['Виктория', 4, 'Понравился выбор аксессуаров и возможность читать отзывы.'], ['Елена', 5, 'Понятный сайт, легко найти нужную категорию.'], ['Павел', 2, 'Не сразу разобрался с фильтрами, но в остальном всё нормально.'], ['Алина', 5, 'Понравилось, что можно заранее посмотреть характеристики и сравнить несколько моделей.'], ['Сергей', 4, 'Страница товара понятная, нужная информация собрана в одном месте.'], ['Марина', 5, 'Удобно, что избранное помогает вернуться к понравившимся устройствам.'], ['Игорь', 4, 'Каталог выглядит аккуратно, категории легко найти.'], ['Полина', 5, 'Понравилось оформление сайта и подробные карточки техники.'], ['Роман', 4, 'Быстро нашёл подходящий аксессуар, фильтры помогают с выбором.'], ['Дарья', 5, 'Удобно изучать отзывы перед выбором товара.'], ['Кирилл', 4, 'Понравилась возможность выбрать пункт самовывоза.'], ['Наталья', 5, 'Всё выглядит понятно даже без долгого изучения сайта.'], ['Евгений', 4, 'Хорошая структура каталога, ничего лишнего.'], ['София', 5, 'Приятно, что цена и скидка отображаются рядом.'], ['Тимур', 4, 'Понравился общий подход к оформлению и описанию товаров.']].map(x => ({ name: x[0], rating: x[1], text: x[2] })); const rs = [...defaults, ...read('voltmarket-store-reviews', [])]; el.innerHTML = rs.map(r => `<article class="review-card"><div class="review-meta"><strong>${r.name}</strong><span class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span></div><p>${String(r.text || '').replace(/[<>]/g, '')}</p></article>`).join(''); const form = $('#store-review-form'); if (form)
      form.onsubmit = e => { e.preventDefault(); const f = e.currentTarget, arr = read('voltmarket-store-reviews', []); arr.push({ name: f.elements.name.value, rating: +f.elements.rating.value, text: f.elements.text.value }); write('voltmarket-store-reviews', arr); f.reset(); renderStoreReviews(); toast('Спасибо за отзыв'); };
  }
  function logProductHelperExamples() {
    if (window.__voltMarketHelpersLogged)
      return;
    window.__voltMarketHelpersLogged = true;
    const sample = products[0] || { id: 'demo', name: 'Демо-товар', price: 19990, oldPrice: 24990, quantity: 3, short: 'Пример краткого описания товара.' };
    const demoValues = { storeName: 'VoltMarket', productCount: products.length, isOpen: true, featuredProduct: sample };
    console.groupCollapsed('VoltMarket — примеры типов данных и функций');
    console.log('Строка:', demoValues.storeName);
    console.log('Число:', demoValues.productCount);
    console.log('Логическое значение:', demoValues.isOpen);
    console.log('Объект товара:', demoValues.featuredProduct);
    console.log('Форматирование цены:', formatPrice(sample.price));
    console.log('Расчёт скидки:', calculateDiscount(sample.price, sample.oldPrice), '%');
    console.log('Статус товара:', getProductStatus(sample));
    console.log('Краткое описание:', createProductSummary(sample, 100));
    console.table(products.slice(0, 5).map(product => ({ товар: product.name, цена: formatPrice(product.price), скидка: calculateDiscount(product.price, product.oldPrice) + '%', статус: getProductStatus(product), описание: createProductSummary(product, 65) })));
    console.groupEnd();
  }
  function initTheme() {
    const logo = $$('.brand img'); function apply() {
      const light = document.body.classList.contains('light-theme'); logo.forEach(img => img.src = light ? 'images/logo-light.svg' : 'images/logo.svg'); const b = $('[data-theme-toggle]'); if (b) {
        b.textContent = light ? '☀' : '☾';
        b.setAttribute('aria-label', light ? 'Включить тёмную тему' : 'Включить светлую тему');
      }
    } if (read('voltmarket-theme', null) === 'light')
      document.body.classList.add('light-theme'); apply(); $('[data-theme-toggle]')?.addEventListener('click', () => { document.body.classList.toggle('light-theme'); write('voltmarket-theme', document.body.classList.contains('light-theme') ? 'light' : 'dark'); apply(); });
  }
  function initFilters() {
    const initialQuery = new URLSearchParams(location.search).get('q');
    const searchField = $('#catalog-search');
    if (searchField && initialQuery && !searchField.value) searchField.value = initialQuery;
    const params = new URLSearchParams(location.search); if ($('#promo-only'))
      $('#promo-only').checked = params.get('promo') === '1'; if ($('#favorites-only'))
      $('#favorites-only').checked = params.get('favorites') === '1';['catalog-search', 'catalog-sort', 'promo-only', 'favorites-only'].forEach(id => $('#' + id)?.addEventListener($('#' + id).type === 'search' ? 'input' : 'change', renderCatalog)); $$('input[name=category]').forEach(x => x.addEventListener('change', renderCatalog)); function reset() {
        if ($('#catalog-search'))
          $('#catalog-search').value = ''; if ($('#catalog-sort'))
          $('#catalog-sort').value = 'popular'; if ($('#promo-only'))
          $('#promo-only').checked = false; if ($('#favorites-only'))
          $('#favorites-only').checked = false; const all = $('input[name=category][value=all]'); if (all)
          all.checked = true; history.replaceState(null, '', location.pathname); renderCatalog();
      } $('#reset-filters')?.addEventListener('click', reset); $('#empty-reset')?.addEventListener('click', reset);
  }
  document.addEventListener('click', e => {
    let thumb = e.target.closest('[data-gallery-index]');
    if (thumb) {
      const root = $('#detail-gallery'), img = $('#detail-image');
      if (root && img) {
        const arr = JSON.parse(root.dataset.images || '[]'), i = +thumb.dataset.galleryIndex;
        if (arr[i]) {
          img.src = arr[i];
          $$('[data-gallery-index]', root).forEach(b => { const active = b === thumb; b.classList.toggle('is-active', active); b.setAttribute('aria-pressed', String(active)); });
        }
      }
      return;
    }
    let x = e.target.closest('[data-order-id]');
    if (x) {
      openOrder(x.dataset.orderId);
      return;
    }
    x = e.target.closest('[data-favorite-id]');
    if (x) {
      syncState();
      favorites.has(x.dataset.favoriteId) ? favorites.delete(x.dataset.favoriteId) : favorites.add(x.dataset.favoriteId);
      write('voltmarket-favorites', [...favorites]);
      updateCounts();
      renderLists();
      return;
    }
    x = e.target.closest('[data-cart-add]');
    if (x) {
      e.preventDefault();
      addCart(x.dataset.cartAdd);
      return;
    }
    x = e.target.closest('[data-qty]');
    if (x) {
      syncState();
      const item = cart.find(y => y.id === x.dataset.qty), p = productById(x.dataset.qty);
      if (item && p) {
        item.qty = Math.max(1, Math.min(p.quantity, item.qty + (Number(x.dataset.delta) || 0)));
        write('voltmarket-cart', cart);
        renderCart();
        renderLists();
      }
      return;
    }
    x = e.target.closest('[data-remove]');
    if (x) {
      syncState();
      cart = cart.filter(y => y.id !== x.dataset.remove);
      write('voltmarket-cart', cart);
      renderCart();
      renderLists();
      return;
    }
    if (e.target.id === 'checkout-cart')
      openOrder('__cart__');
    const st = e.target.closest('[data-store]');
    if (st) {
      const s = $('#store-select');
      if (s)
        s.value = st.dataset.store;
      $$('[data-store]').forEach(y => y.classList.toggle('is-selected', y.dataset.store === st.dataset.store));
    }
  });
  $('#order-form')?.addEventListener('submit', e => {
    e.preventDefault(); const f = e.currentTarget; if (!f.reportValidity())
      return; const id = $('#order-product-id').value; const customerName = f.elements.name.value.trim(); if (!validPersonName(customerName)) {
        f.elements.name.setCustomValidity('Только русские или английские буквы и пробелы');
        f.elements.name.reportValidity();
        f.elements.name.setCustomValidity('');
        return;
      } const pd = phoneDigits(f.elements.phone.value); if (pd.length !== 11 || !pd.startsWith('79')) {
        f.elements.phone.setCustomValidity('Введите 11 цифр, начиная с 79');
        f.elements.phone.reportValidity();
        f.elements.phone.setCustomValidity('');
        return;
      } syncState(); const items = id === '__cart__' ? cart.map(x => { const p = productById(x.id); return p ? { id: p.id, name: p.name, qty: x.qty, price: p.price } : null; }).filter(Boolean) : (() => { const p = productById(id); return p ? [{ id: p.id, name: p.name, qty: 1, price: p.price }] : []; })(); if (!items.length) {
        toast(id === '__cart__' ? 'Корзина пуста' : 'Не удалось определить товар');
        return;
      } orders = Array.isArray(orders) ? orders : []; const order = { id: Date.now().toString(), date: new Date().toLocaleString('ru-RU'), status: 'Заявка принята', items, name: customerName, phone: pd, store: f.elements.store.value, userEmail: currentUser?.email || '' }; orders.push(order); write('voltmarket-orders', orders); orders = read('voltmarket-orders', orders); updateCounts(); if (id === '__cart__') {
        cart = [];
        write('voltmarket-cart', cart);
        updateCounts();
        renderCart();
        renderLists();
      } renderOrders(); $('#order-success').hidden = false; toast('Заявка сохранена в списке покупок / заявок');
  });
  $('#order-dialog')?.addEventListener('click', e => {
    if (e.target === e.currentTarget)
      e.currentTarget.close();
  });
  const menu = $('.menu-toggle');
  menu?.addEventListener('click', () => { const nav = $('.main-nav'), open = nav.classList.toggle('is-open'); menu.setAttribute('aria-expanded', String(open)); menu.textContent = open ? '×' : '☰'; });
  const topBtn = $('.back-to-top');
  function topVisibility() {
    if (topBtn)
      topBtn.classList.toggle('visible', window.scrollY > 280);
  }
  window.addEventListener('scroll', topVisibility, { passive: true });
  topVisibility();
  topBtn?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  function refreshSharedUI() {
    syncState(); updateCounts(); renderLists(); renderCart(); renderOrders(); const root = $('[data-product-page]'); if (root) {
      const id = root.dataset.productPage === 'query' ? new URLSearchParams(location.search).get('id') : root.dataset.productPage;
      const p = productById(id);
      if (p) {
        const fav = $('#detail-favorite'), qty = cartQty(p.id);
        if (fav) {
          fav.textContent = favorites.has(p.id) ? '♥ В избранном' : '♡ В избранное';
          fav.classList.toggle('is-favorite', favorites.has(p.id));
          fav.setAttribute('aria-pressed', String(favorites.has(p.id)));
        }
        const b = $('#detail-cart');
        if (b) {
          b.textContent = qty ? `✓ В корзине (${qty}) — перейти` : '＋ В корзину';
          b.classList.toggle('in-cart', qty > 0);
        }
      }
    }
  }
  window.addEventListener('storage', e => {
    if (!e.key || STORAGE_KEYS.includes(e.key)) {
      refreshSharedUI();
      initTheme();
    }
  });
  window.addEventListener('pageshow', refreshSharedUI);
  window.addEventListener('focus', refreshSharedUI);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden)
      refreshSharedUI();
  });

  // Site-wide search: send the visitor to the catalog with the entered query.
  $$('.site-search').forEach(form => {
    form.addEventListener('submit', event => {
      const field = form.querySelector('input[name="q"]');
      const query = (field?.value || '').trim();
      if (!query) { event.preventDefault(); field?.focus(); return; }
      form.action = 'catalog.html';
    });
  });
  // Public demo API: helpers can be demonstrated from the browser console.
  window.VoltMarketDemo = Object.freeze({
    formatPrice,
    calculateDiscount,
    getProductStatus,
    createProductSummary,
    buildProductSeoDescription,
    findProducts
  });

  syncState();
  initAccount();
  initTheme();
  updateCounts();
  animateHeroStats();
  logProductHelperExamples();
  const orderName = $('#order-form input[name=name]');
  if (orderName) {
    orderName.addEventListener('input', () => { orderName.value = orderName.value.replace(/[^A-Za-zА-Яа-яЁё ]/g, '').slice(0, 40); });
  }
  const phoneInput = $('#order-form input[name=phone]');
  if (phoneInput) {
    phoneInput.value = '79';
    phoneInput.addEventListener('focus', () => {
      if (!phoneInput.value)
        phoneInput.value = '79';
    });
    phoneInput.addEventListener('input', () => {
      let d = phoneDigits(phoneInput.value); if (!d.startsWith('79'))
        d = '79' + d.replace(/^7?9?/, ''); phoneInput.value = formatPhone(d);
    });
    phoneInput.addEventListener('keydown', e => {
      if ((e.key === 'Backspace' || e.key === 'Delete') && phoneInput.selectionStart <= 4) {
        e.preventDefault();
        phoneInput.value = '79';
      }
    });
  }
  initFilters();
  renderLists();
  initProduct();
  renderCart();
  renderOrders();
  renderStoreReviews();
})();

