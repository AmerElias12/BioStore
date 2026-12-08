import { html, render, useEffect, useMemo, useRef, useState } from '../vendor/preact-htm.js';
import { t, lang, setLang, catLabel, storageLabel } from './i18n.js';
import {
  Icon, Badge, StatusBadge, Empty, Modal, Stepper, Barcode, CameraScanner, PhotoScan, Toasts, toast,
  fmtQty, fmtMoney, fmtDate, fmtDateTime, isLow, itemName, personName, labName, STORAGE,
} from './ui.js';
import { exportUsage, exportStock, usageRows, aggregate } from './export.js';
import { createDemoStore } from './store-demo.js';
import { createSupabaseStore } from './store-supabase.js';
import { CONFIG } from '../config.js';

const store = CONFIG.supabaseUrl && CONFIG.supabaseAnonKey
  ? createSupabaseStore(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey)
  : createDemoStore();

// ------------------------------------------------------------------ routing
const parseHash = () => {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  return { parts: (path || 'home').split('/'), query: Object.fromEntries(new URLSearchParams(qs || '')) };
};
const go = (path) => { location.hash = '#/' + path; };
const back = (fallback) => (history.length > 1 ? history.back() : go(fallback));

// ------------------------------------------------------------------ cart (kept on this device)
const CART_KEY = 'biostore-cart';
const loadCart = () => { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; } };

const errMsg = (e) => (e?.message === 'not_member' ? t('not_member') : e?.message || String(e));

// ================================================================== App
function App() {
  const [booted, setBooted] = useState(false);
  const [user, setUser] = useState(null);
  const [data, setData] = useState({ labs: [], members: [], vendors: [], vendorProducts: [], items: [], orders: [], notes: [] });
  const [route, setRoute] = useState(parseHash());
  const [cart, setCartState] = useState(loadCart());
  const [, setLangTick] = useState(0);
  const [authError, setAuthError] = useState('');

  const setCart = (c) => { setCartState(c); localStorage.setItem(CART_KEY, JSON.stringify(c)); };

  async function reload() {
    const u = store.user;
    setUser(u ? { ...u } : null);
    if (!u) return;
    const [labs, members, vendors, vendorProducts, items, orders, notes] = await Promise.all([
      store.getLabs(), store.getMembers(), store.getVendors(), store.getVendorProducts(),
      store.getItems(), store.getOrders(), store.getNotifications()]);
    setData((old) => {
      notifyDesktop(old.notes, notes);
      return { labs, members, vendors, vendorProducts, items, orders, notes };
    });
  }

  useEffect(() => {
    store.init().then(async (u) => {
      // A clicked sign-in link lands here with tokens or an error in the address; supabase-js reads
      // them, and the address is reset to a normal page.
      if (/access_token=|error_description=/.test(location.hash)) {
        const err = new URLSearchParams(location.hash.slice(1)).get('error_description');
        if (err) setAuthError(err.replace(/\+/g, ' '));
        else if (!u) setAuthError(t('not_member'));
        history.replaceState(null, '', location.pathname + '#/home');
        setRoute(parseHash());
      }
      await reload();
    }).catch((e) => toast(errMsg(e), 'bad')).finally(() => setBooted(true));
    const onHash = () => { setRoute(parseHash()); window.scrollTo(0, 0); };
    addEventListener('hashchange', onHash);
    const unsub = store.subscribe(() => reload().catch(() => {}));
    // Live updates pause while a phone keeps the app in the background, and changes made meanwhile
    // are not replayed. Fetch again when the app is back on screen or back online, and every two
    // minutes while it is open, in case the live connection dropped without notice.
    let last = Date.now();
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 5000) return;
      last = Date.now();
      reload().catch(() => {});
    };
    document.addEventListener('visibilitychange', refresh);
    addEventListener('online', refresh);
    addEventListener('pageshow', refresh);
    const timer = setInterval(refresh, 120000);
    return () => {
      removeEventListener('hashchange', onHash); unsub();
      document.removeEventListener('visibilitychange', refresh);
      removeEventListener('online', refresh); removeEventListener('pageshow', refresh); clearInterval(timer);
    };
  }, []);

  const ctx = useMemo(() => {
    const itemsById = new Map(data.items.map((i) => [i.id, i]));
    const labsById = new Map(data.labs.map((l) => [l.id, l]));
    const membersByEmail = new Map(data.members.map((m) => [m.email, m]));
    const vendorsById = new Map(data.vendors.map((v) => [v.id, v]));
    return {
      ...data, user, store, reload, cart, setCart, route,
      itemsById, labsById, membersByEmail, vendorsById,
      isStaff: ['storeroom', 'admin'].includes(user?.role), isAdmin: user?.role === 'admin',
      memberName: (e) => personName(membersByEmail.get(e)) || e || '',
      labName: (id) => labName(labsById.get(id)) || id || '',
      labPi: (id) => personName(membersByEmail.get(labsById.get(id)?.pi_email)) || '',
      changeLang: (l) => { setLang(l); setLangTick((x) => x + 1); },
    };
  }, [data, user, cart, route]);

  if (!booted) return html`<div class="boot"><${Logo} /></div>`;
  if (!user) return html`<${Login} onDone=${reload} ctx=${ctx} error=${authError} /><${Toasts} />`;
  return html`<${Shell} ctx=${ctx}><${Screen} ctx=${ctx} /><//><${Toasts} />`;
}

function notifyDesktop(oldNotes, newNotes) {
  if (!oldNotes.length || !('Notification' in window) || Notification.permission !== 'granted') return;
  const seen = new Set(oldNotes.map((n) => n.id));
  for (const n of newNotes.filter((x) => !seen.has(x.id) && !x.read_at).slice(0, 3)) {
    const opts = { body: n.body || '', icon: 'icons/icon-192.png', tag: 'biostore-' + n.id,
      data: { url: n.ref_type ? `#/${n.ref_type}/${n.ref_id}` : '#/notifications' } };
    navigator.serviceWorker?.ready.then((r) => r.showNotification(n.title, opts)).catch(() => new Notification(n.title, opts));
  }
}

const Logo = () => html`<div class="logo"><span class="logo-mark"><${Icon} name="flask" size=${22} /></span>
  <span><b>BioStore</b><small>${t('Biotechnology storeroom')}</small></span></div>`;

// ================================================================== Login
function Login({ onDone, ctx, error }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const demo = store.mode === 'demo';
  const [members, setMembers] = useState([]);
  useEffect(() => { if (demo) store.getMembers().then(setMembers); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (demo) { await store.verifyCode(email); await onDone(); return; }
      if (usePassword) { await store.signInWithPassword(email, password); await onDone(); return; }
      if (!sent) { await store.sendCode(email); setSent(true); toast(t('Code sent — check your e-mail')); }
      else { await store.verifyCode(email, code); await onDone(); }
    } catch (err) { toast(errMsg(err), 'bad'); } finally { setBusy(false); }
  };
  return html`<main class="login">
    <div class="login-card">
      <${Logo} />
      <p class="muted">${t('login_intro')}</p>
      ${demo && html`<div class="note">${t('demo_login')}</div>`}
      ${error && html`<div class="note bad" role="alert">${t('Sign-in failed')}: ${error}</div>`}
      <form onSubmit=${submit}>
        ${demo ? html`<label>${t('Sign in as')}
            <select value=${email} onChange=${(e) => setEmail(e.target.value)} required>
              <option value="">—</option>
              ${members.map((m) => html`<option value=${m.email}>${personName(m)} · ${t('role_' + m.role)}</option>`)}
            </select></label>`
          : html`<label>${t('Braude e-mail')}
            <input type="email" autocomplete=${usePassword ? 'username' : 'email'} required value=${email} disabled=${sent}
              placeholder="name@braude.ac.il" onInput=${(e) => setEmail(e.target.value)} /></label>`}
        ${usePassword && html`<label>${t('Password')}
          <input type="password" autocomplete="current-password" required value=${password}
            onInput=${(e) => setPassword(e.target.value)} /></label>`}
        ${sent && html`<label>${t('6-digit code from the e-mail')}
          <input inputmode="numeric" autocomplete="one-time-code" maxlength="10" required value=${code}
            onInput=${(e) => setCode(e.target.value)} autofocus /></label>`}
        <button class="btn primary block" disabled=${busy}>${demo ? t('Enter demo') : sent || usePassword ? t('Sign in') : t('Send sign-in code')}</button>
        ${sent && html`<button type="button" class="btn ghost block" onClick=${() => { setSent(false); setCode(''); }}>${t('Use a different e-mail')}</button>`}
        ${!demo && !sent && html`<button type="button" class="btn ghost block" onClick=${() => { setUsePassword(!usePassword); setPassword(''); }}>
          ${usePassword ? t('Get a code by e-mail instead') : t('Sign in with a password instead')}</button>`}
      </form>
      <div class="login-foot">
        <button class="btn ghost small" onClick=${() => ctx.changeLang(lang() === 'he' ? 'en' : 'he')}>
          <${Icon} name="globe" size=${16} /> ${lang() === 'he' ? 'English' : 'עברית'}</button>
      </div>
    </div></main>`;
}

// ================================================================== Shell / navigation
function Shell({ ctx, children }) {
  const unread = ctx.notes.filter((n) => !n.read_at).length;
  const openOrders = ctx.orders.filter((o) => ['submitted', 'preparing'].includes(o.status)).length;
  const cartN = ctx.cart.length;
  const cur = ctx.route.parts[0];
  const nav = [
    ['home', 'home', t('Home')],
    ['items', 'box', t('Inventory')],
    ['scan', 'scan', t('Scan')],
    ['cart', 'cart', t('My order'), cartN],
    ['orders', 'orders', t('Orders'), ctx.isStaff ? openOrders : 0],
    ['reports', 'chart', t('Usage reports')],
    ctx.isStaff && ['labels', 'tag', t('Barcode labels')],
    ['vendors', 'truck', t('Vendors')],
    ctx.isAdmin && ['members', 'users', t('Members & labs')],
    ['notifications', 'bell', t('Notifications'), unread],
    ['more', 'more', t('Settings')],
  ].filter(Boolean);
  const active = (k) => cur === k || (k === 'items' && cur === 'item') || (k === 'orders' && cur === 'order');
  const tabs = [['home', 'home', t('Home')], ['items', 'box', t('Inventory')], ['scan', 'scan', t('Scan')],
    ['orders', 'orders', t('Orders'), ctx.isStaff ? openOrders : 0], ['more', 'more', t('More')]];
  return html`<div class="shell">
    <aside class="sidebar">
      <${Logo} />
      <nav>${nav.map(([k, ic, label, n]) => html`<a href=${'#/' + k} class=${active(k) ? 'on' : ''}>
        <${Icon} name=${ic} /><span>${label}</span>${n ? html`<b class="count">${n}</b>` : ''}</a>`)}</nav>
      <div class="side-foot">${personName(ctx.user)}<br /><small>${t('role_' + ctx.user.role)} · ${ctx.labName(ctx.user.lab_id)}</small></div>
    </aside>
    <div class="main">
      <header class="topbar">
        <div class="topbar-logo"><${Logo} /></div>
        ${store.mode === 'demo' && html`<span class="demo-pill" title=${t('demo_hint')}>${t('Demo')}</span>`}
        <span class="grow"></span>
        <a class="icon-btn" href="#/cart" aria-label=${t('My order')}><${Icon} name="cart" />${cartN ? html`<b class="dot">${cartN}</b>` : ''}</a>
        <a class="icon-btn" href="#/notifications" aria-label=${t('Notifications')}><${Icon} name="bell" />${unread ? html`<b class="dot">${unread}</b>` : ''}</a>
      </header>
      <main class="content">${children}</main>
    </div>
    <nav class="tabbar">${tabs.map(([k, ic, label, n]) => html`<a href=${'#/' + k}
      class=${(active(k) || (k === 'more' && ['reports', 'labels', 'vendors', 'members', 'notifications', 'cart'].includes(cur)) ? 'on' : '') + (k === 'scan' ? ' scan-tab' : '')}>
      <${Icon} name=${ic} size=${k === 'scan' ? 26 : 22} /><span>${label}</span>${n ? html`<b class="dot">${n}</b>` : ''}</a>`)}</nav>
  </div>`;
}

function Screen({ ctx }) {
  const [a, b, c] = ctx.route.parts;
  const q = ctx.route.query;
  switch (a) {
    case 'home': return html`<${Home} ctx=${ctx} />`;
    case 'items': return html`<${Items} ctx=${ctx} />`;
    case 'item':
      if (b === 'new') return html`<${ItemForm} ctx=${ctx} fromVp=${q.vp} />`;
      if (c === 'edit') return html`<${ItemForm} ctx=${ctx} id=${+b} />`;
      return html`<${ItemDetail} ctx=${ctx} id=${+b} scanned=${q.scan === '1'} />`;
    case 'cart': return html`<${Cart} ctx=${ctx} />`;
    case 'orders': return html`<${Orders} ctx=${ctx} />`;
    case 'order': return html`<${OrderDetail} ctx=${ctx} id=${+b} />`;
    case 'scan': return html`<${Scan} ctx=${ctx} />`;
    case 'labels': return html`<${Labels} ctx=${ctx} ids=${q.ids} />`;
    case 'reports': return html`<${Reports} ctx=${ctx} />`;
    case 'vendors': return html`<${Vendors} ctx=${ctx} />`;
    case 'members': return ctx.isAdmin ? html`<${Members} ctx=${ctx} />` : html`<${Empty}>${t('Admins only')}<//>`;
    case 'notifications': return html`<${Notifications} ctx=${ctx} />`;
    case 'more': return html`<${More} ctx=${ctx} />`;
    default: return html`<${Empty}>${t('Page not found')}<//>`;
  }
}

const PageHead = ({ title, sub, backTo, children }) => html`<div class="page-head">
  ${backTo && html`<button class="icon-btn back" onClick=${() => back(backTo)} aria-label=${t('Back')}><${Icon} name="back" /></button>`}
  <div class="grow"><h1><bdi>${title}</bdi></h1>${sub && html`<p class="muted"><bdi>${sub}</bdi></p>`}</div>
  <div class="head-actions">${children}</div></div>`;

// ================================================================== Home
function Home({ ctx }) {
  const low = ctx.items.filter((i) => i.active !== false && isLow(i));
  const open = ctx.orders.filter((o) => ['submitted', 'preparing'].includes(o.status));
  const mine = ctx.orders.filter((o) => o.requester_email === ctx.user.email).slice(0, 5);
  const ready = ctx.orders.filter((o) => o.requester_email === ctx.user.email && o.status === 'ready');
  const first = (personName(ctx.user) || '').split(' ')[0];
  return html`
    <${PageHead} title=${t('Hello, {name}', { name: first })} sub=${ctx.labName(ctx.user.lab_id)} />
    <div class="quick">
      <a class="quick-btn primary" href="#/scan"><${Icon} name="scan" size=${28} /><span>${t('Scan an item')}</span></a>
      <a class="quick-btn" href="#/items"><${Icon} name="plus" size=${28} /><span>${t('New order')}</span></a>
    </div>
    ${ready.length > 0 && html`<div class="note good">${ready.map((o) => html`<a href=${'#/order/' + o.id}>
      ${t('Order #{id} is ready for pickup', { id: o.id })}</a>`)}</div>`}
    ${ctx.isStaff && html`<div class="stats">
      <a class="stat" href="#/orders"><b>${open.length}</b><span>${t('Open orders')}</span></a>
      <a class="stat warn" href="#/items?low=1" onClick=${() => sessionStorage.setItem('items-low', '1')}><b>${low.length}</b><span>${t('Below minimum')}</span></a>
      <a class="stat" href="#/items"><b>${ctx.items.filter((i) => i.active !== false).length}</b><span>${t('Items in catalogue')}</span></a>
    </div>`}
    ${ctx.isStaff && open.length > 0 && html`<section class="card"><h2>${t('Orders to prepare')}</h2>
      <${OrderList} ctx=${ctx} orders=${open.slice(0, 8)} /></section>`}
    ${ctx.isStaff && html`<section class="card"><div class="card-head"><h2>${t('Below minimum')}</h2>
        ${low.length > 0 && html`<button class="btn small" onClick=${() => exportStock({ items: ctx.items, ctx, onlyLow: true })}>
          <${Icon} name="download" size=${16} /> ${t('Reorder list')}</button>`}</div>
      ${low.length ? html`<${ItemRows} ctx=${ctx} items=${low} />` : html`<${Empty}>${t('Everything is above its minimum.')}<//>`}</section>`}
    <section class="card"><h2>${t('My recent orders')}</h2>
      ${mine.length ? html`<${OrderList} ctx=${ctx} orders=${mine} />` : html`<${Empty}>${t('No orders yet.')}<//>`}</section>`;
}

// ================================================================== Items
function Items({ ctx }) {
  const [qText, setQText] = useState(sessionStorage.getItem('items-q') || '');
  const [cat, setCat] = useState(sessionStorage.getItem('items-cat') || '');
  const [lowOnly, setLowOnly] = useState(sessionStorage.getItem('items-low') === '1');
  useEffect(() => {
    sessionStorage.setItem('items-q', qText); sessionStorage.setItem('items-cat', cat);
    sessionStorage.setItem('items-low', lowOnly ? '1' : '');
  }, [qText, cat, lowOnly]);
  const cats = useMemo(() => [...new Set(ctx.items.map((i) => i.category).filter(Boolean))].sort(), [ctx.items]);
  const words = qText.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = ctx.items.filter((i) => i.active !== false && (!cat || i.category === cat) && (!lowOnly || isLow(i)) &&
    words.every((w) => [i.name, i.name_he, i.code, i.spec, i.catalog_no, i.shelf, i.category].join(' ').toLowerCase().includes(w)));
  const onKey = (e) => {
    if (e.key !== 'Enter') return;
    const hit = ctx.items.find((i) => i.code.toLowerCase() === qText.trim().toLowerCase());
    if (hit) { setQText(''); go(`item/${hit.id}?scan=1`); }
  };
  return html`
    <${PageHead} title=${t('Inventory')} sub=${t('{n} items', { n: list.length })}>
      ${ctx.isStaff && html`<a class="btn primary" href="#/item/new"><${Icon} name="plus" size=${18} /> ${t('New item')}</a>`}
    <//>
    <div class="filters">
      <label class="search"><${Icon} name="search" size=${18} />
        <input type="search" placeholder=${t('Search name, code, shelf… or scan')} value=${qText}
          onInput=${(e) => setQText(e.target.value)} onKeyDown=${onKey} aria-label=${t('Search')} /></label>
      <select value=${cat} onChange=${(e) => setCat(e.target.value)} aria-label=${t('Category')}>
        <option value="">${t('All categories')}</option>
        ${cats.map((c) => html`<option value=${c}>${catLabel(c)}</option>`)}
      </select>
      <label class="check"><input type="checkbox" checked=${lowOnly} onChange=${(e) => setLowOnly(e.target.checked)} /> ${t('Below minimum only')}</label>
    </div>
    ${list.length ? html`<${ItemRows} ctx=${ctx} items=${list} withCart />` : html`<${Empty}>${t('No items match.')}<//>`}`;
}

function ItemRows({ ctx, items, withCart }) {
  const inCart = new Map(ctx.cart.map((l) => [l.item_id, l.qty]));
  const add = (it) => {
    const c = ctx.cart.slice();
    const l = c.find((x) => x.item_id === it.id);
    if (l) l.qty += 1; else c.push({ item_id: it.id, qty: 1 });
    ctx.setCart(c);
    toast(t('Added to your order: {name}', { name: itemName(it) }));
  };
  return html`<ul class="rows">${items.slice(0, 400).map((it) => html`<li key=${it.id}>
    <a class="row-main" href=${'#/item/' + it.id}>
      <div class="row-title"><bdi>${itemName(it)}</bdi> ${isLow(it) && html`<${Badge} kind="warn">${t('Low')}<//>`}</div>
      <div class="row-sub"><bdi>${it.spec}</bdi></div>
      <div class="row-meta"><code>${it.code}</code>
        ${it.shelf && html`<span><${Icon} name="shelf" size=${14} /> ${it.shelf}</span>`}
        ${it.storage && html`<span>${storageLabel(it.storage)}</span>`}</div>
    </a>
    <div class=${'qty' + (isLow(it) ? ' low' : '')}><b>${fmtQty(it.quantity)}</b><small>${it.unit}</small></div>
    ${withCart && html`<button class=${'icon-btn add' + (inCart.has(it.id) ? ' on' : '')} onClick=${() => add(it)}
      aria-label=${t('Add to order')} title=${t('Add to order')}>
      ${inCart.has(it.id) ? html`<b>${inCart.get(it.id)}</b>` : html`<${Icon} name="plus" />`}</button>`}
  </li>`)}</ul>
  ${items.length > 400 && html`<p class="muted center">${t('Showing the first 400 — refine your search.')}</p>`}`;
}

// ================================================================== Item detail
function ItemDetail({ ctx, id, scanned }) {
  const it = ctx.itemsById.get(id);
  const [moves, setMoves] = useState([]);
  const [action, setAction] = useState(scanned ? (ctx.isStaff ? '' : 'use') : '');
  const load = () => ctx.store.getMovements({ item_id: id, limit: 30 }).then(setMoves).catch(() => {});
  useEffect(() => { load(); }, [id, it?.quantity]);
  if (!it) return html`<${Empty}>${t('Item not found')}<//>`;
  const v = ctx.vendorsById.get(it.vendor_id);
  const addToCart = () => {
    const c = ctx.cart.slice();
    const l = c.find((x) => x.item_id === it.id);
    if (l) l.qty += 1; else c.push({ item_id: it.id, qty: 1 });
    ctx.setCart(c); toast(t('Added to your order: {name}', { name: itemName(it) }));
  };
  const actions = ctx.isStaff
    ? [['use', t('Take')], ['receive', t('Receive')], ['adjust', t('Count / adjust')], ['return', t('Return')]]
    : [['use', t('Take')], ['return', t('Return')]];
  return html`
    <${PageHead} title=${itemName(it)} sub=${it.name_he && lang() !== 'he' ? it.name_he : it.spec} backTo="items">
      ${ctx.isStaff && html`<a class="btn" href=${`#/item/${it.id}/edit`}><${Icon} name="edit" size=${18} /> ${t('Edit')}</a>`}
    <//>
    <div class="detail-grid">
      <section class="card stock-card">
        <div class=${'big-qty' + (isLow(it) ? ' low' : '')}><b>${fmtQty(it.quantity)}</b> <span>${it.unit}</span></div>
        ${isLow(it) && html`<p class="warn-text"><${Icon} name="alert" size=${16} /> ${t('Below the minimum of {n}', { n: fmtQty(it.min_qty) })}</p>`}
        <div class="btn-row">
          <button class="btn primary" onClick=${addToCart}><${Icon} name="cart" size=${18} /> ${t('Add to order')}</button>
          ${actions.map(([k, label]) => html`<button class=${'btn' + (action === k ? ' on' : '')} onClick=${() => setAction(action === k ? '' : k)}>${label}</button>`)}
        </div>
        ${action && html`<${MoveForm} ctx=${ctx} item=${it} kind=${action} onDone=${() => { setAction(''); load(); }} />`}
      </section>
      <section class="card">
        <dl class="facts">
          <dt>${t('Code')}</dt><dd><code>${it.code}</code></dd>
          <dt>${t('Category')}</dt><dd>${catLabel(it.category)}</dd>
          <dt>${t('Specification')}</dt><dd><bdi>${it.spec || '—'}</bdi></dd>
          <dt>${t('Storage')}</dt><dd>${storageLabel(it.storage) || '—'}</dd>
          <dt>${t('Shelf')}</dt><dd>${it.shelf || '—'}</dd>
          <dt>${t('Minimum stock')}</dt><dd>${it.min_qty != null ? fmtQty(it.min_qty) + ' ' + it.unit : t('not set')}</dd>
          <dt>${t('Vendor')}</dt><dd>${v ? html`${v.name_en || v.name}${v.email && html` · <a href=${'mailto:' + v.email}>${v.email}</a>`}` : '—'}</dd>
          <dt>${t('Catalog no.')}</dt><dd>${it.catalog_no || '—'}</dd>
          <dt>${t('Unit price')}</dt><dd>${fmtMoney(it.unit_price)}</dd>
          ${it.expiry && html`<dt>${t('Expiry')}</dt><dd>${fmtDate(it.expiry)}</dd>`}
          ${it.notes && html`<dt>${t('Notes')}</dt><dd>${it.notes}</dd>`}
        </dl>
      </section>
      <section class="card label-card">
        <${Barcode} code=${it.code} />
        ${ctx.isStaff && html`<a class="btn small" href=${'#/labels?ids=' + it.id}><${Icon} name="printer" size=${16} /> ${t('Print label')}</a>`}
      </section>
    </div>
    <section class="card"><h2>${t('History')}</h2>
      ${moves.length ? html`<table class="table"><thead><tr><th>${t('Date')}</th><th>${t('Change')}</th><th>${t('Type')}</th><th>${t('Lab')}</th><th>${t('Person')}</th><th>${t('Note')}</th></tr></thead>
        <tbody>${moves.map((m) => html`<tr><td>${fmtDateTime(m.created_at)}</td>
          <td class=${m.change < 0 ? 'neg' : 'pos'}>${m.change > 0 ? '+' : ''}${fmtQty(m.change)}</td>
          <td>${t('kind_' + m.kind)}</td><td>${ctx.labName(m.lab_id)}</td><td>${ctx.memberName(m.member_email)}</td>
          <td>${m.order_id ? html`<a href=${'#/order/' + m.order_id}>#${m.order_id}</a> ` : ''}${m.order_id ? '' : m.note}</td></tr>`)}</tbody></table>`
        : html`<${Empty}>${t('No movements yet.')}<//>`}
    </section>`;
}

function MoveForm({ ctx, item, kind, onDone }) {
  const [qty, setQty] = useState(kind === 'adjust' ? +item.quantity : 1);
  const [lab, setLab] = useState(ctx.user.lab_id || '');
  const [person, setPerson] = useState(ctx.user.email);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const personal = kind === 'use' || kind === 'return';
  const labMembers = ctx.members.filter((m) => m.active && (!lab || m.lab_id === lab));
  const submit = async (e) => {
    e.preventDefault();
    let change = kind === 'adjust' ? +qty - +item.quantity : kind === 'use' ? -qty : +qty;
    if (!change) return toast(t('Nothing to change'), 'bad');
    if (kind === 'use' && qty > item.quantity) return toast(t('Only {n} in stock', { n: fmtQty(item.quantity) }), 'bad');
    setBusy(true);
    try {
      await ctx.store.recordMovement({ item_id: item.id, change, kind, lab_id: personal ? lab : null,
        member_email: personal ? person : null, note: note || (kind === 'adjust' ? 'Stock count' : '') });
      toast(t('Saved'), 'good'); await ctx.reload(); onDone();
    } catch (err) { toast(errMsg(err), 'bad'); } finally { setBusy(false); }
  };
  return html`<form class="move-form" onSubmit=${submit}>
    <label>${kind === 'adjust' ? t('Counted quantity on the shelf') : t('Quantity')} (${item.unit})
      <${Stepper} value=${qty} onChange=${setQty} /></label>
    ${personal && ctx.isStaff && html`<div class="two">
      <label>${t('Lab')}<select value=${lab} onChange=${(e) => { setLab(e.target.value); setPerson(''); }}>
        ${ctx.labs.map((l) => html`<option value=${l.id}>${labName(l)}</option>`)}</select></label>
      <label>${t('Person')}<select value=${person} onChange=${(e) => setPerson(e.target.value)} required>
        <option value="">—</option>
        ${labMembers.map((m) => html`<option value=${m.email}>${personName(m)}</option>`)}</select></label></div>`}
    ${personal && !ctx.isStaff && html`<p class="muted">${t('Charged to {lab}', { lab: ctx.labName(ctx.user.lab_id) })}</p>`}
    <label>${t('Note (optional)')}<input value=${note} onInput=${(e) => setNote(e.target.value)} /></label>
    <button class="btn primary" disabled=${busy}><${Icon} name="check" size=${18} /> ${t('confirm_' + kind)}</button>
  </form>`;
}

// ================================================================== Item form (new / edit)
function ItemForm({ ctx, id, fromVp }) {
  const existing = id ? ctx.itemsById.get(id) : null;
  const vp = fromVp ? ctx.vendorProducts.find((p) => p.id === +fromVp) : null;
  const [f, setF] = useState(existing ? { ...existing } : {
    name: vp?.product || '', name_he: /[֐-׿]/.test(vp?.product || '') ? vp.product : '', category: vp?.source_sheet || '', spec: '', unit: 'unit',
    vendor_id: vp?.vendor_id || '', catalog_no: vp?.catalog_no || '', unit_price: '', storage: 'Room temperature',
    shelf: '', min_qty: '', expiry: '', notes: '', initial: 0 });
  const [busy, setBusy] = useState(false);
  if (!ctx.isStaff) return html`<${Empty}>${t('Storeroom staff only')}<//>`;
  const set = (k) => (e) => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setF((p) => ({ ...p, [k]: v })); };
  const cats = [...new Set(ctx.items.map((i) => i.category).filter(Boolean))].sort();
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    const num = (v) => (v === '' || v == null ? null : +v);
    const { initial, ...row } = f;
    const clean = { ...row, vendor_id: num(f.vendor_id), unit_price: num(f.unit_price), min_qty: num(f.min_qty), expiry: f.expiry || null };
    try {
      const saved = await ctx.store.saveItem(clean);
      if (!existing && +initial > 0) await ctx.store.recordMovement({ item_id: saved.id, change: +initial, kind: 'receive', note: 'Initial stock' });
      await ctx.reload();
      toast(t('Saved'), 'good');
      go(existing ? `item/${saved.id}` : `item/${saved.id}`);
    } catch (err) { toast(errMsg(err), 'bad'); } finally { setBusy(false); }
  };
  return html`
    <${PageHead} title=${existing ? t('Edit item') : t('New item')} sub=${existing?.code} backTo="items" />
    <form class="card form" onSubmit=${submit}>
      <div class="two">
        <label>${t('Name (English)')} *<input required value=${f.name} onInput=${set('name')} /></label>
        <label>${t('Name (Hebrew)')}<input dir="rtl" value=${f.name_he || ''} onInput=${set('name_he')} /></label>
      </div>
      <div class="two">
        <label>${t('Category')}<input list="cats" value=${f.category || ''} onInput=${set('category')} />
          <datalist id="cats">${cats.map((c) => html`<option value=${c} />`)}</datalist></label>
        <label>${t('Specification / pack')}<input value=${f.spec || ''} onInput=${set('spec')} /></label>
      </div>
      <div class="three">
        <label>${t('Unit')}<input required value=${f.unit} onInput=${set('unit')} placeholder="box, bottle, pack…" /></label>
        <label>${t('Minimum stock')}<input type="number" min="0" step="any" value=${f.min_qty ?? ''} onInput=${set('min_qty')} /></label>
        ${!existing && html`<label>${t('Quantity now in stock')}<input type="number" min="0" step="any" value=${f.initial} onInput=${set('initial')} /></label>`}
      </div>
      <div class="three">
        <label>${t('Storage')}<select value=${f.storage || ''} onChange=${set('storage')}>
          <option value="">—</option>${STORAGE.map((s) => html`<option value=${s}>${storageLabel(s)}</option>`)}</select></label>
        <label>${t('Shelf')}<input value=${f.shelf || ''} onInput=${set('shelf')} placeholder="e.g. B-3" /></label>
        <label>${t('Expiry')}<input type="date" value=${f.expiry || ''} onInput=${set('expiry')} /></label>
      </div>
      <div class="three">
        <label>${t('Vendor')}<select value=${f.vendor_id || ''} onChange=${set('vendor_id')}>
          <option value="">—</option>${ctx.vendors.map((v) => html`<option value=${v.id}>${v.name_en ? `${v.name_en} · ${v.name}` : v.name}</option>`)}</select></label>
        <label>${t('Catalog no.')}<input value=${f.catalog_no || ''} onInput=${set('catalog_no')} /></label>
        <label>${t('Unit price (₪)')}<input type="number" min="0" step="any" value=${f.unit_price ?? ''} onInput=${set('unit_price')} /></label>
      </div>
      <label>${t('Notes')}<textarea rows="2" value=${f.notes || ''} onInput=${set('notes')}></textarea></label>
      ${existing && html`<label class="check"><input type="checkbox" checked=${f.active !== false} onChange=${set('active')} /> ${t('Active (shown in the catalogue)')}</label>`}
      <div class="btn-row"><button class="btn primary" disabled=${busy}><${Icon} name="check" size=${18} /> ${t('Save')}</button>
        <button type="button" class="btn ghost" onClick=${() => back('items')}>${t('Cancel')}</button></div>
    </form>`;
}

// ================================================================== Cart / new order
function Cart({ ctx }) {
  const [lab, setLab] = useState(ctx.user.lab_id || '');
  const [note, setNote] = useState('');
  const [needed, setNeeded] = useState('');
  const [busy, setBusy] = useState(false);
  const lines = ctx.cart.filter((l) => ctx.itemsById.has(l.item_id));
  const setQty = (id, q) => ctx.setCart(ctx.cart.map((l) => (l.item_id === id ? { ...l, qty: q } : l)));
  const remove = (id) => ctx.setCart(ctx.cart.filter((l) => l.item_id !== id));
  const submit = async () => {
    const valid = lines.filter((l) => +l.qty > 0);
    if (!valid.length) return toast(t('Add at least one item'), 'bad');
    setBusy(true);
    try {
      const id = await ctx.store.placeOrder({ lab_id: lab, note, needed_by: needed, lines: valid.map((l) => ({ item_id: l.item_id, qty: +l.qty })) });
      ctx.setCart([]); await ctx.reload();
      toast(t('Order #{id} sent to the storeroom', { id }), 'good'); go('order/' + id);
    } catch (err) { toast(errMsg(err), 'bad'); } finally { setBusy(false); }
  };
  return html`
    <${PageHead} title=${t('My order')} sub=${t('Items you want from the storeroom')} />
    ${lines.length === 0 ? html`<${Empty}>${t('Your order is empty.')} <a href="#/items">${t('Browse the inventory')}</a> ${t('or')} <a href="#/scan">${t('scan an item')}</a>.<//>`
    : html`<section class="card"><ul class="rows">${lines.map((l) => {
        const it = ctx.itemsById.get(l.item_id);
        return html`<li key=${l.item_id}><a class="row-main" href=${'#/item/' + it.id}>
          <div class="row-title"><bdi>${itemName(it)}</bdi></div><div class="row-sub"><bdi>${it.spec}</bdi> · <code>${it.code}</code></div>
          <div class="row-meta">${t('In stock')}: ${fmtQty(it.quantity)} ${it.unit}</div></a>
          <${Stepper} value=${l.qty} onChange=${(q) => setQty(l.item_id, q)} />
          <button class="icon-btn" onClick=${() => remove(l.item_id)} aria-label=${t('Remove')}><${Icon} name="x" /></button></li>`;
      })}</ul></section>
      <section class="card form">
        <div class="two">
          <label>${t('Charge to lab')}<select value=${lab} onChange=${(e) => setLab(e.target.value)} disabled=${!ctx.isStaff}>
            ${ctx.labs.map((l) => html`<option value=${l.id}>${labName(l)}</option>`)}</select></label>
          <label>${t('Needed by (optional)')}<input type="date" value=${needed} onInput=${(e) => setNeeded(e.target.value)} /></label>
        </div>
        <label>${t('Note to the storeroom (optional)')}<textarea rows="2" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea></label>
        <button class="btn primary" disabled=${busy} onClick=${submit}><${Icon} name="check" size=${18} /> ${t('Send order')}</button>
      </section>`}`;
}

// ================================================================== Orders
function OrderList({ ctx, orders }) {
  return html`<ul class="rows">${orders.map((o) => html`<li key=${o.id}><a class="row-main" href=${'#/order/' + o.id}>
    <div class="row-title">#${o.id} · ${ctx.memberName(o.requester_email)} <${StatusBadge} status=${o.status} /></div>
    <div class="row-sub">${ctx.labName(o.lab_id)} · ${t('{n} item(s)', { n: o.lines?.length || 0 })}${o.needed_by ? ' · ' + t('needed by') + ' ' + fmtDate(o.needed_by) : ''}</div>
    <div class="row-meta">${fmtDateTime(o.created_at)}${o.note ? ' · ' + o.note : ''}</div></a></li>`)}</ul>`;
}

function Orders({ ctx }) {
  const [tab, setTab] = useState('open');
  const filt = { open: (o) => ['submitted', 'preparing', 'ready'].includes(o.status), mine: (o) => o.requester_email === ctx.user.email, all: () => true };
  const list = ctx.orders.filter(filt[tab]);
  return html`
    <${PageHead} title=${t('Orders')} sub=${ctx.isStaff ? t('All department orders') : t('Your and your lab\'s orders')}>
      <a class="btn primary" href="#/items"><${Icon} name="plus" size=${18} /> ${t('New order')}</a><//>
    <div class="tabs">${[['open', t('Open')], ['mine', t('Mine')], ['all', t('All')]].map(([k, l]) =>
      html`<button class=${tab === k ? 'on' : ''} onClick=${() => setTab(k)}>${l}</button>`)}</div>
    <section class="card">${list.length ? html`<${OrderList} ctx=${ctx} orders=${list} />` : html`<${Empty}>${t('No orders here.')}<//>`}</section>`;
}

function OrderDetail({ ctx, id }) {
  const o = ctx.orders.find((x) => x.id === id);
  const [issue, setIssue] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!o) return html`<${Empty}>${t('Order not found')}<//>`;
  const mineOrder = o.requester_email === ctx.user.email;
  const run = async (fn) => { setBusy(true); try { await fn(); await ctx.reload(); toast(t('Saved'), 'good'); } catch (e) { toast(errMsg(e), 'bad'); } finally { setBusy(false); } };
  const startIssue = () => setIssue(Object.fromEntries(o.lines.map((l) => [l.id, Math.min(l.qty, Math.max(0, ctx.itemsById.get(l.item_id)?.quantity ?? 0))])));
  const short = issue && o.lines.some((l) => +issue[l.id] > (ctx.itemsById.get(l.item_id)?.quantity ?? 0));
  return html`
    <${PageHead} title=${t('Order #{id}', { id: o.id })} sub=${`${ctx.memberName(o.requester_email)} · ${ctx.labName(o.lab_id)}`} backTo="orders">
      <${StatusBadge} status=${o.status} /><//>
    <section class="card">
      <dl class="facts inline">
        <dt>${t('Placed')}</dt><dd>${fmtDateTime(o.created_at)}</dd>
        ${o.needed_by && html`<dt>${t('Needed by')}</dt><dd>${fmtDate(o.needed_by)}</dd>`}
        ${o.handled_by && html`<dt>${t('Handled by')}</dt><dd>${ctx.memberName(o.handled_by)}</dd>`}
        ${o.note && html`<dt>${t('Note')}</dt><dd>${o.note}</dd>`}
      </dl>
      <table class="table"><thead><tr><th>${t('Item')}</th><th>${t('Shelf')}</th><th>${t('Requested')}</th>
        ${ctx.isStaff && html`<th>${t('In stock')}</th>`}<th>${t('Issued')}</th></tr></thead>
        <tbody>${o.lines.map((l) => {
          const it = ctx.itemsById.get(l.item_id) || {};
          return html`<tr><td><a href=${'#/item/' + it.id}><bdi>${itemName(it)}</bdi></a><br /><small class="muted">${it.code} · <bdi>${it.spec || ''}</bdi></small></td>
            <td>${it.shelf || '—'}<br /><small class="muted">${storageLabel(it.storage)}</small></td>
            <td>${fmtQty(l.qty)} ${it.unit}</td>
            ${ctx.isStaff && html`<td class=${(it.quantity ?? 0) < l.qty ? 'neg' : ''}>${fmtQty(it.quantity)}</td>`}
            <td>${issue ? html`<${Stepper} value=${issue[l.id]} onChange=${(q) => setIssue({ ...issue, [l.id]: q })} />`
              : l.qty_issued != null ? fmtQty(l.qty_issued) : '—'}</td></tr>`;
        })}</tbody></table>
      ${short && html`<p class="warn-text"><${Icon} name="alert" size=${16} /> ${t('Some quantities are more than what is in stock.')}</p>`}
      <div class="btn-row">
        ${ctx.isStaff && o.status === 'submitted' && !issue && html`<button class="btn" disabled=${busy} onClick=${() => run(() => ctx.store.setOrderStatus(o.id, 'preparing'))}>${t('Start preparing')}</button>`}
        ${ctx.isStaff && ['submitted', 'preparing'].includes(o.status) && !issue && html`<button class="btn primary" onClick=${startIssue}><${Icon} name="check" size=${18} /> ${t('Issue items…')}</button>`}
        ${issue && html`<button class="btn primary" disabled=${busy || short} onClick=${() => run(async () => {
            await ctx.store.issueOrder(o.id, o.lines.map((l) => ({ line_id: l.id, qty: +issue[l.id] || 0 }))); setIssue(null); })}>
          <${Icon} name="check" size=${18} /> ${t('Confirm issue & mark ready')}</button>
          <button class="btn ghost" onClick=${() => setIssue(null)}>${t('Cancel')}</button>`}
        ${o.status === 'ready' && (ctx.isStaff || mineOrder) && html`<button class="btn primary" disabled=${busy} onClick=${() => run(() => ctx.store.setOrderStatus(o.id, 'collected'))}>${t('Mark collected')}</button>`}
        ${((ctx.isStaff && ['submitted', 'preparing'].includes(o.status)) || (mineOrder && o.status === 'submitted')) && !issue &&
          html`<button class="btn danger" disabled=${busy} onClick=${() => confirm(t('Cancel this order?')) && run(() => ctx.store.setOrderStatus(o.id, 'cancelled'))}>${t('Cancel order')}</button>`}
      </div>
    </section>`;
}

// ================================================================== Scan
function Scan({ ctx }) {
  const [manual, setManual] = useState('');
  const [cam, setCam] = useState(false);
  const [miss, setMiss] = useState('');
  const inputRef = useRef();
  // Focus the code box for USB scanners on computers, but not on phones, where it would pop up the keyboard.
  useEffect(() => { if (matchMedia('(pointer: fine)').matches) inputRef.current?.focus(); }, []);
  const lookup = (raw) => {
    const code = String(raw).trim();
    // Accept bare codes, and QR codes that hold an app link ending in the code.
    const m = code.match(/(BT\d{3,})/i);
    const key = (m ? m[1] : code).toLowerCase();
    const hit = ctx.items.find((i) => i.code.toLowerCase() === key) || ctx.items.find((i) => i.catalog_no && i.catalog_no.toLowerCase() === key);
    if (hit) go(`item/${hit.id}?scan=1`);
    else { setMiss(t('No item with code "{code}".', { code })); setCam(false); }
  };
  return html`
    <${PageHead} title=${t('Scan')} sub=${t('scan_intro')} />
    <section class="card scan-card">
      ${cam ? html`<${CameraScanner} onCode=${lookup} />
          <button class="btn block" onClick=${() => setCam(false)}>${t('Stop camera')}</button>`
        : html`<button class="btn primary big block" onClick=${() => { setMiss(''); setCam(true); }}><${Icon} name="scan" size=${28} /> ${t('Scan with camera')}</button>`}
      <${PhotoScan} onCode=${(c) => { setMiss(''); lookup(c); }} onNothing=${() => setMiss(t('no_barcode_in_photo'))} />
      <form class="manual" onSubmit=${(e) => { e.preventDefault(); lookup(manual); setManual(''); }}>
        <label>${t('Or type the code / use a USB barcode scanner')}
          <input ref=${inputRef} value=${manual} onInput=${(e) => setManual(e.target.value)} placeholder="BT0001" autocomplete="off" /></label>
      </form>
      ${miss && html`<p class="error" role="alert">${miss}</p>`}
    </section>`;
}

// ================================================================== Labels
function Labels({ ctx, ids }) {
  const [sel, setSel] = useState(new Set((ids || '').split(',').filter(Boolean).map(Number)));
  const [q, setQ] = useState('');
  const [layout, setLayout] = useState(localStorage.getItem('label-layout') || 'a4');
  useEffect(() => localStorage.setItem('label-layout', layout), [layout]);
  if (!ctx.isStaff) return html`<${Empty}>${t('Storeroom staff only')}<//>`;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = ctx.items.filter((i) => i.active !== false && words.every((w) => [i.name, i.code, i.shelf, i.category].join(' ').toLowerCase().includes(w)));
  const chosen = ctx.items.filter((i) => sel.has(i.id));
  const toggle = (id) => { const s = new Set(sel); s.has(id) ? s.delete(id) : s.add(id); setSel(s); };
  return html`
    <div class="no-print">
      <${PageHead} title=${t('Barcode labels')} sub=${t('labels_intro')}>
        <button class="btn primary" disabled=${!chosen.length} onClick=${() => window.print()}><${Icon} name="printer" size=${18} /> ${t('Print {n} label(s)', { n: chosen.length })}</button><//>
      <div class="filters">
        <label class="search"><${Icon} name="search" size=${18} /><input type="search" value=${q} placeholder=${t('Search')} onInput=${(e) => setQ(e.target.value)} /></label>
        <select value=${layout} onChange=${(e) => setLayout(e.target.value)} aria-label=${t('Label layout')}>
          <option value="a4">${t('A4 sheet, 3 × 7 labels (63.5 × 38.1 mm)')}</option>
          <option value="roll">${t('Label printer, one 50 × 25 mm label per page')}</option></select>
        <button class="btn small" onClick=${() => setSel(new Set([...sel, ...list.map((i) => i.id)]))}>${t('Select all shown')}</button>
        <button class="btn small ghost" onClick=${() => setSel(new Set())}>${t('Clear')}</button>
      </div>
      <section class="card"><ul class="rows pick">${list.slice(0, 300).map((it) => html`<li key=${it.id}>
        <label class="check"><input type="checkbox" checked=${sel.has(it.id)} onChange=${() => toggle(it.id)} />
          <span><b><bdi>${itemName(it)}</bdi></b> <code>${it.code}</code> <small class="muted">${it.shelf || ''}</small></span></label></li>`)}</ul></section>
    </div>
    <style>${`@media print { @page { size: ${layout === 'roll' ? '50mm 25mm' : 'A4'}; margin: 0; } }`}</style>
    <div class=${'print-area labels-' + layout}>${chosen.map((it) => html`<div class="label">
      <div class="label-name">${it.name}</div>
      <${Barcode} code=${it.code} height=${layout === 'roll' ? 28 : 34} width=${1.6} fontSize=${11} />
      <div class="label-meta">${[it.shelf && 'Shelf ' + it.shelf, it.storage].filter(Boolean).join(' · ')}</div></div>`)}</div>`;
}

// ================================================================== Reports
const monthStart = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);
// Local calendar dates (not UTC) so a day means the same day in Israel.
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayStart = (s) => new Date(s + 'T00:00:00');
function Reports({ ctx }) {
  const [from, setFrom] = useState(iso(monthStart(new Date(new Date().getFullYear(), new Date().getMonth() - 2, 1))));
  const [to, setTo] = useState(iso(new Date()));
  const [lab, setLab] = useState(ctx.isStaff ? '' : ctx.user.lab_id);
  const [person, setPerson] = useState('');
  const [moves, setMoves] = useState(null);
  const fromIso = from ? dayStart(from).toISOString() : null;
  const toExcl = to ? new Date(dayStart(to).getTime() + 864e5).toISOString() : null;
  useEffect(() => {
    setMoves(null);
    ctx.store.getMovements({ from: fromIso, to: toExcl, lab_id: lab || null, member_email: person || null })
      .then(setMoves).catch((e) => toast(errMsg(e), 'bad'));
  }, [from, to, lab, person, ctx.items]);
  const preset = (k) => {
    const n = new Date();
    if (k === 'month') { setFrom(iso(monthStart(n))); setTo(iso(n)); }
    if (k === 'last') { setFrom(iso(new Date(n.getFullYear(), n.getMonth() - 1, 1))); setTo(iso(new Date(n.getFullYear(), n.getMonth(), 0))); }
    if (k === 'year') { setFrom(iso(new Date(n.getFullYear(), 0, 1))); setTo(iso(n)); }
    if (k === 'academic') { const y = n.getMonth() >= 9 ? n.getFullYear() : n.getFullYear() - 1; setFrom(iso(new Date(y, 9, 1))); setTo(iso(n)); }
  };
  const rows = moves ? usageRows(moves) : [];
  const byLab = aggregate(rows, ctx.itemsById, (m) => m.lab_id || '');
  const byPerson = aggregate(rows, ctx.itemsById, (m) => m.member_email || '');
  const byItem = aggregate(rows, ctx.itemsById, (m) => m.item_id);
  const total = [...byLab.values()].reduce((s, v) => s + v.cost, 0);
  const people = ctx.members.filter((m) => !lab || m.lab_id === lab);
  const title = person ? ctx.memberName(person) : lab ? ctx.labName(lab) : 'All labs';
  const doExport = () => exportUsage({ movements: moves, ctx, period: `${from ? fmtDate(dayStart(from)) : '…'} – ${to ? fmtDate(dayStart(to)) : '…'}`, title });
  return html`
    <${PageHead} title=${t('Usage reports')} sub=${ctx.isStaff ? t('reports_intro_staff') : t('reports_intro_member')}>
      <button class="btn primary" disabled=${!moves} onClick=${doExport}><${Icon} name="download" size=${18} /> ${t('Export to Excel')}</button><//>
    <section class="card form">
      <div class="presets">${[['month', t('This month')], ['last', t('Last month')], ['academic', t('Academic year')], ['year', t('Calendar year')]].map(([k, l]) =>
        html`<button class="btn small ghost" onClick=${() => preset(k)}>${l}</button>`)}</div>
      <div class="four">
        <label>${t('From')}<input type="date" value=${from} onInput=${(e) => setFrom(e.target.value)} /></label>
        <label>${t('To')}<input type="date" value=${to} onInput=${(e) => setTo(e.target.value)} /></label>
        <label>${t('Lab')}<select value=${lab} disabled=${!ctx.isStaff} onChange=${(e) => { setLab(e.target.value); setPerson(''); }}>
          <option value="">${t('All labs')}</option>${ctx.labs.map((l) => html`<option value=${l.id}>${labName(l)}</option>`)}</select></label>
        <label>${t('Person')}<select value=${person} onChange=${(e) => setPerson(e.target.value)}>
          <option value="">${t('Everyone')}</option>${people.map((m) => html`<option value=${m.email}>${personName(m)}</option>`)}</select></label>
      </div>
    </section>
    ${!moves ? html`<${Empty}>${t('Loading…')}<//>` : html`
      <div class="stats">
        <div class="stat"><b>${rows.length}</b><span>${t('Transactions')}</span></div>
        <div class="stat"><b>${byItem.size}</b><span>${t('Different items')}</span></div>
        <div class="stat"><b>${fmtMoney(total)}</b><span>${t('Estimated cost')}</span></div>
      </div>
      ${!lab && html`<section class="card"><h2>${t('By lab')}</h2>
        <table class="table"><thead><tr><th>${t('Lab')}</th><th>${t('Transactions')}</th><th>${t('Units')}</th><th>${t('Cost')}</th><th></th></tr></thead>
        <tbody>${[...byLab.entries()].sort((a, b) => b[1].cost - a[1].cost).map(([k, v]) => html`<tr>
          <td>${ctx.labName(k) || t('(no lab)')}</td><td>${v.n}</td><td>${fmtQty(v.qty)}</td><td>${fmtMoney(v.cost)}</td>
          <td><button class="btn small ghost" onClick=${() => setLab(k)}>${t('Details')}</button></td></tr>`)}</tbody></table></section>`}
      ${!person && html`<section class="card"><h2>${t('By person')}</h2>
        <table class="table"><thead><tr><th>${t('Person')}</th><th>${t('Lab')}</th><th>${t('Transactions')}</th><th>${t('Cost')}</th><th></th></tr></thead>
        <tbody>${[...byPerson.entries()].sort((a, b) => b[1].cost - a[1].cost).map(([k, v]) => html`<tr>
          <td>${ctx.memberName(k)}</td><td>${ctx.labName(ctx.membersByEmail.get(k)?.lab_id)}</td><td>${v.n}</td><td>${fmtMoney(v.cost)}</td>
          <td><button class="btn small ghost" onClick=${() => setPerson(k)}>${t('Details')}</button></td></tr>`)}</tbody></table></section>`}
      <section class="card"><h2>${t('By item')}</h2>
        <table class="table"><thead><tr><th>${t('Item')}</th><th>${t('Quantity')}</th><th>${t('Cost')}</th></tr></thead>
        <tbody>${[...byItem.entries()].sort((a, b) => b[1].cost - a[1].cost).map(([k, v]) => {
          const it = ctx.itemsById.get(k) || {};
          return html`<tr><td><a href=${'#/item/' + k}>${itemName(it)}</a> <small class="muted">${it.code}</small></td>
            <td>${fmtQty(v.qty)} ${it.unit}</td><td>${fmtMoney(v.cost)}</td></tr>`;
        })}</tbody></table>
        ${!rows.length && html`<${Empty}>${t('No usage in this period.')}<//>`}</section>`}
    ${ctx.isStaff && html`<section class="card"><h2>${t('Inventory exports')}</h2><div class="btn-row">
      <button class="btn" onClick=${() => exportStock({ items: ctx.items, ctx })}><${Icon} name="download" size=${18} /> ${t('Full stock list')}</button>
      <button class="btn" onClick=${() => exportStock({ items: ctx.items, ctx, onlyLow: true })}><${Icon} name="download" size=${18} /> ${t('Reorder list (below minimum)')}</button></div></section>`}`;
}

// ================================================================== Vendors
function Vendors({ ctx }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [edit, setEdit] = useState(null);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const prods = (vid) => ctx.vendorProducts.filter((p) => p.vendor_id === vid);
  const list = ctx.vendors.filter((v) => words.every((w) => [v.name, v.name_en, v.email, ...prods(v.id).map((p) => p.product + ' ' + p.catalog_no)].join(' ').toLowerCase().includes(w)));
  return html`
    <${PageHead} title=${t('Vendors')} sub=${t('vendors_intro')}>
      ${ctx.isStaff && html`<button class="btn" onClick=${() => setEdit({ name: '', name_en: '', email: '', phone: '', notes: '' })}><${Icon} name="plus" size=${18} /> ${t('New vendor')}</button>`}<//>
    <div class="filters"><label class="search"><${Icon} name="search" size=${18} />
      <input type="search" value=${q} placeholder=${t('Search vendor or product')} onInput=${(e) => setQ(e.target.value)} /></label></div>
    <section class="card"><ul class="rows">${list.map((v) => html`<li key=${v.id} class="vendor">
      <button class="row-main as-btn" onClick=${() => setOpen(open === v.id ? null : v.id)} aria-expanded=${open === v.id}>
        <div class="row-title">${v.name_en || v.name} ${v.name_en && html`<span class="muted">· ${v.name}</span>`}</div>
        <div class="row-sub">${t('{n} products', { n: prods(v.id).length })}${v.phone ? ' · ' + v.phone : ''}</div></button>
      ${v.email && html`<a class="icon-btn" href=${'mailto:' + v.email} title=${v.email} aria-label=${t('E-mail')}><${Icon} name="mail" /></a>`}
      ${ctx.isStaff && html`<button class="icon-btn" onClick=${() => setEdit(v)} aria-label=${t('Edit')}><${Icon} name="edit" /></button>`}
      ${open === v.id && html`<div class="vendor-products"><table class="table"><thead><tr><th>${t('Product')}</th><th>${t('Catalog no.')}</th><th>${t('List')}</th><th></th></tr></thead>
        <tbody>${prods(v.id).map((p) => html`<tr><td dir="auto">${p.product}${p.also_from && html`<br /><small class="muted">${t('also from')} ${p.also_from}</small>`}</td>
          <td><code>${p.catalog_no}</code></td><td>${catLabel(p.source_sheet)}</td>
          <td>${ctx.isStaff && html`<a class="btn small ghost" href=${'#/item/new?vp=' + p.id}>${t('Add to inventory')}</a>`}</td></tr>`)}</tbody></table></div>`}
    </li>`)}</ul></section>
    ${edit && html`<${VendorModal} ctx=${ctx} vendor=${edit} onClose=${() => setEdit(null)} />`}`;
}

function VendorModal({ ctx, vendor, onClose }) {
  const [f, setF] = useState({ ...vendor });
  const set = (k) => (e) => { const v = e.target.value; setF((p) => ({ ...p, [k]: v })); };
  const submit = async (e) => {
    e.preventDefault();
    try { await ctx.store.saveVendor(f); await ctx.reload(); toast(t('Saved'), 'good'); onClose(); } catch (err) { toast(errMsg(err), 'bad'); }
  };
  return html`<${Modal} title=${vendor.id ? t('Edit vendor') : t('New vendor')} onClose=${onClose}>
    <form class="form" onSubmit=${submit}>
      <label>${t('Name (Hebrew)')} *<input required dir="rtl" value=${f.name} onInput=${set('name')} /></label>
      <label>${t('Name (English)')}<input value=${f.name_en || ''} onInput=${set('name_en')} /></label>
      <div class="two"><label>${t('E-mail')}<input type="email" value=${f.email || ''} onInput=${set('email')} /></label>
        <label>${t('Phone')}<input type="tel" value=${f.phone || ''} onInput=${set('phone')} /></label></div>
      <label>${t('Notes')}<textarea rows="2" value=${f.notes || ''} onInput=${set('notes')}></textarea></label>
      <button class="btn primary">${t('Save')}</button></form><//>`;
}

// ================================================================== Members & labs (admin)
function Members({ ctx }) {
  const [edit, setEdit] = useState(null);
  const [labEdit, setLabEdit] = useState(null);
  const [q, setQ] = useState('');
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = ctx.members.filter((m) => words.every((w) => [m.full_name, m.full_name_he, m.email, ctx.labName(m.lab_id), m.role].join(' ').toLowerCase().includes(w)));
  return html`
    <${PageHead} title=${t('Members & labs')} sub=${t('members_intro')}>
      <button class="btn primary" onClick=${() => setEdit({ email: '', full_name: '', full_name_he: '', lab_id: ctx.labs[0]?.id, role: 'member', active: true, isNew: true })}>
        <${Icon} name="plus" size=${18} /> ${t('Add member')}</button><//>
    <div class="filters"><label class="search"><${Icon} name="search" size=${18} />
      <input type="search" value=${q} placeholder=${t('Search')} onInput=${(e) => setQ(e.target.value)} /></label></div>
    <section class="card"><table class="table"><thead><tr><th>${t('Name')}</th><th>${t('E-mail')}</th><th>${t('Lab')}</th><th>${t('Role')}</th><th></th></tr></thead>
      <tbody>${list.map((m) => html`<tr class=${m.active ? '' : 'inactive'}><td>${personName(m)}</td><td>${m.email}</td><td>${ctx.labName(m.lab_id)}</td>
        <td><${Badge} kind=${'role-' + m.role}>${t('role_' + m.role)}<//>${!m.active && html` <${Badge}>${t('inactive')}<//>`}</td>
        <td><button class="btn small ghost" onClick=${() => setEdit(m)}>${t('Edit')}</button></td></tr>`)}</tbody></table></section>
    <section class="card"><div class="card-head"><h2>${t('Labs')}</h2>
      <button class="btn small" onClick=${() => setLabEdit({ id: '', name: '', name_he: '', pi_email: '', isNew: true })}><${Icon} name="plus" size=${16} /> ${t('Add lab')}</button></div>
      <table class="table"><thead><tr><th>${t('Code')}</th><th>${t('Lab')}</th><th>${t('Head')}</th><th>${t('Members')}</th><th></th></tr></thead>
      <tbody>${ctx.labs.map((l) => html`<tr><td><code>${l.id}</code></td><td>${labName(l)}</td><td>${ctx.memberName(l.pi_email)}</td>
        <td>${ctx.members.filter((m) => m.lab_id === l.id).length}</td>
        <td><button class="btn small ghost" onClick=${() => setLabEdit(l)}>${t('Edit')}</button></td></tr>`)}</tbody></table></section>
    ${edit && html`<${MemberModal} ctx=${ctx} member=${edit} onClose=${() => setEdit(null)} />`}
    ${labEdit && html`<${LabModal} ctx=${ctx} lab=${labEdit} onClose=${() => setLabEdit(null)} />`}`;
}

function MemberModal({ ctx, member, onClose }) {
  const { isNew, ...rest } = member;
  const [f, setF] = useState(rest);
  const set = (k) => (e) => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setF((p) => ({ ...p, [k]: v })); };
  const submit = async (e) => {
    e.preventDefault();
    if (f.email === ctx.user.email && (f.role !== 'admin' || !f.active) && !confirm(t('You are removing your own admin rights. Continue?'))) return;
    try { await ctx.store.saveMember({ ...f, created_at: undefined }, isNew); await ctx.reload(); toast(t('Saved'), 'good'); onClose(); } catch (err) { toast(errMsg(err), 'bad'); }
  };
  return html`<${Modal} title=${isNew ? t('Add member') : t('Edit member')} onClose=${onClose}>
    <form class="form" onSubmit=${submit}>
      <label>${t('E-mail')} *<input type="email" required value=${f.email} disabled=${!isNew} onInput=${set('email')} placeholder="name@braude.ac.il" /></label>
      <div class="two"><label>${t('Name (English)')} *<input required value=${f.full_name} onInput=${set('full_name')} /></label>
        <label>${t('Name (Hebrew)')}<input dir="rtl" value=${f.full_name_he || ''} onInput=${set('full_name_he')} /></label></div>
      <div class="two"><label>${t('Lab')}<select value=${f.lab_id || ''} onChange=${set('lab_id')}>
          ${ctx.labs.map((l) => html`<option value=${l.id}>${labName(l)}</option>`)}</select></label>
        <label>${t('Role')}<select value=${f.role} onChange=${set('role')}>
          ${['member', 'storeroom', 'admin'].map((r) => html`<option value=${r}>${t('role_' + r)}</option>`)}</select></label></div>
      <p class="muted small">${t('role_help')}</p>
      <label class="check"><input type="checkbox" checked=${f.active} onChange=${set('active')} /> ${t('Active (can sign in)')}</label>
      <button class="btn primary">${t('Save')}</button></form><//>`;
}

function LabModal({ ctx, lab, onClose }) {
  const { isNew, ...rest } = lab;
  const [f, setF] = useState(rest);
  const set = (k) => (e) => { const v = e.target.value; setF((p) => ({ ...p, [k]: v })); };
  const submit = async (e) => {
    e.preventDefault();
    try { await ctx.store.saveLab({ ...f, id: f.id.trim().toUpperCase(), pi_email: f.pi_email || null }, isNew); await ctx.reload(); toast(t('Saved'), 'good'); onClose(); } catch (err) { toast(errMsg(err), 'bad'); }
  };
  return html`<${Modal} title=${isNew ? t('Add lab') : t('Edit lab')} onClose=${onClose}>
    <form class="form" onSubmit=${submit}>
      <label>${t('Code')} *<input required maxlength="8" value=${f.id} disabled=${!isNew} onInput=${set('id')} placeholder="e.g. EL" /></label>
      <div class="two"><label>${t('Name (English)')} *<input required value=${f.name} onInput=${set('name')} /></label>
        <label>${t('Name (Hebrew)')}<input dir="rtl" value=${f.name_he || ''} onInput=${set('name_he')} /></label></div>
      <label>${t('Head of lab')}<select value=${f.pi_email || ''} onChange=${set('pi_email')}>
        <option value="">—</option>${ctx.members.map((m) => html`<option value=${m.email}>${personName(m)}</option>`)}</select></label>
      <button class="btn primary">${t('Save')}</button></form><//>`;
}

// ================================================================== Notifications
function Notifications({ ctx }) {
  const open = async (n) => {
    if (!n.read_at) await ctx.store.markRead([n.id]).catch(() => {});
    await ctx.reload();
    if (n.ref_type) go(`${n.ref_type}/${n.ref_id}`);
  };
  return html`
    <${PageHead} title=${t('Notifications')}>
      ${ctx.notes.some((n) => !n.read_at) && html`<button class="btn small" onClick=${async () => { await ctx.store.markRead('all'); ctx.reload(); }}>${t('Mark all read')}</button>`}<//>
    <section class="card">${ctx.notes.length ? html`<ul class="rows">${ctx.notes.map((n) => html`<li key=${n.id} class=${n.read_at ? '' : 'unread'}>
      <button class="row-main as-btn" onClick=${() => open(n)}>
        <div class="row-title"><${Icon} name=${n.kind === 'low_stock' ? 'alert' : n.kind === 'new_order' ? 'orders' : 'bell'} size=${16} /> ${n.title}</div>
        ${n.body && html`<div class="row-sub">${n.body}</div>`}<div class="row-meta">${fmtDateTime(n.created_at)}</div></button></li>`)}</ul>`
      : html`<${Empty}>${t('No notifications yet.')}<//>`}</section>`;
}

// ================================================================== Settings / more
function More({ ctx }) {
  const [perm, setPerm] = useState('Notification' in window ? Notification.permission : 'unsupported');
  const [installEvt, setInstallEvt] = useState(window.__installPrompt || null);
  useEffect(() => { const f = () => setInstallEvt(window.__installPrompt); addEventListener('biostore-installable', f); return () => removeEventListener('biostore-installable', f); }, []);
  const links = [['cart', 'cart', t('My order')], ['reports', 'chart', t('Usage reports')], ctx.isStaff && ['labels', 'tag', t('Barcode labels')],
    ['vendors', 'truck', t('Vendors')], ctx.isAdmin && ['members', 'users', t('Members & labs')], ['notifications', 'bell', t('Notifications')]].filter(Boolean);
  return html`
    <${PageHead} title=${t('Settings')} />
    <nav class="card more-links">${links.map(([k, ic, l]) => html`<a href=${'#/' + k}><${Icon} name=${ic} /> ${l}</a>`)}</nav>
    <section class="card form">
      <h2>${personName(ctx.user)}</h2>
      <p class="muted">${ctx.user.email} · ${t('role_' + ctx.user.role)} · ${ctx.labName(ctx.user.lab_id)}</p>
      <label>${t('Language')}<select value=${lang()} onChange=${(e) => ctx.changeLang(e.target.value)}>
        <option value="en">English</option><option value="he">עברית</option></select></label>
      <div class="btn-row">
        ${perm === 'default' && html`<button class="btn" onClick=${async () => setPerm(await Notification.requestPermission())}><${Icon} name="bell" size=${18} /> ${t('Enable alerts on this device')}</button>`}
        ${perm === 'granted' && html`<span class="muted">${t('Alerts are on for this device.')}</span>`}
        ${installEvt && html`<button class="btn" onClick=${async () => { installEvt.prompt(); await installEvt.userChoice; setInstallEvt(null); }}><${Icon} name="download" size=${18} /> ${t('Install the app')}</button>`}
        <button class="btn ghost" onClick=${async () => { await store.signOut(); location.hash = ''; location.reload(); }}><${Icon} name="out" size=${18} /> ${t('Sign out')}</button>
      </div>
    </section>
    <section class="card"><h2>${t('Install on your device')}</h2>
      <ul class="plain">
        <li><b>iPhone / iPad:</b> ${t('install_ios')}</li>
        <li><b>Android:</b> ${t('install_android')}</li>
        <li><b>Windows / Mac:</b> ${t('install_desktop')}</li>
      </ul></section>
    ${store.mode === 'demo' && html`<section class="card form"><h2>${t('Demo mode')}</h2>
      <p class="muted">${t('demo_hint')}</p>
      <label>${t('View the app as')}<select value=${ctx.user.email} onChange=${(e) => { store.switchUser(e.target.value); }}>
        ${ctx.members.filter((m) => m.active).map((m) => html`<option value=${m.email}>${personName(m)} · ${t('role_' + m.role)}</option>`)}</select></label>
      <button class="btn danger" onClick=${async () => { if (confirm(t('Reset all demo data?'))) { await store.resetDemo(); ctx.setCart([]); } }}>${t('Reset demo data')}</button>
    </section>`}`;
}

// ------------------------------------------------------------------ boot
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installPrompt = e; dispatchEvent(new Event('biostore-installable')); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
render(html`<${App} />`, document.getElementById('app'));
