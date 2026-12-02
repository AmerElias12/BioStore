// Demo backend: the whole database lives in this browser's localStorage.
// It mirrors the rules in supabase/schema.sql so the app behaves the same way
// before the shared database is connected.
const KEY = 'biostore-demo-v1';
const USER_KEY = 'biostore-demo-user';

const now = () => new Date().toISOString();
const clone = (x) => JSON.parse(JSON.stringify(x));

function seededRandom(seed) {
  let s = seed % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

async function buildDemoDb() {
  const seed = await (await fetch('data/seed.json')).json();
  const rnd = seededRandom(42);
  const db = { labs: seed.labs, members: seed.members.map((m) => ({ ...m, active: true })),
    vendors: [], vendor_products: [], items: [], orders: [], order_lines: [], movements: [], notifications: [],
    seq: { vendors: 0, vendor_products: 0, items: 0, orders: 0, order_lines: 0, movements: 0, notifications: 0 } };
  // In the demo, the lab manager plays the storeroom role so there is someone to notify.
  db.members.find((m) => m.email === 'einav@braude.ac.il').role = 'storeroom';
  const vid = {};
  for (const v of seed.vendors) { const id = ++db.seq.vendors; vid[v.name] = id; db.vendors.push({ id, ...v }); }
  for (const p of seed.vendor_products) {
    db.vendor_products.push({ id: ++db.seq.vendor_products, vendor_id: vid[p.vendor] ?? null, product: p.product,
      catalog_no: p.catalog_no, source_sheet: p.source_sheet, also_from: p.also_from.join(', ') });
  }
  const shelves = ['A', 'B', 'C', 'D', 'E', 'F'];
  for (const it of seed.items) {
    const id = ++db.seq.items;
    const common = it.labs_using >= 10;
    db.items.push({ id, code: 'BT' + String(id).padStart(4, '0'), name: it.name, name_he: '', category: it.category,
      spec: it.spec, unit: it.unit, vendor_id: vid[it.vendor] ?? null, catalog_no: it.catalog_no,
      unit_price: Math.round(20 + rnd() * 400), storage: it.storage,
      shelf: `${shelves[Math.floor(rnd() * 6)]}-${1 + Math.floor(rnd() * 5)}`,
      quantity: 0, min_qty: common ? 3 + Math.floor(rnd() * 4) : 1 + Math.floor(rnd() * 2),
      expiry: null, notes: '', active: true, created_at: now(), updated_at: now() });
  }
  // Opening stock, then three months of plausible usage so reports have something to show.
  const admin = 'amere@braude.ac.il';
  for (const it of db.items) {
    const q = Math.round(it.min_qty * (2.5 + rnd() * 4));
    db.movements.push({ id: ++db.seq.movements, item_id: it.id, change: q, kind: 'receive', lab_id: null,
      member_email: null, order_id: null, note: 'Opening stock (demo)', created_by: admin,
      created_at: new Date(Date.now() - 95 * 864e5).toISOString() });
    it.quantity = q;
  }
  const people = db.members.filter((m) => !['DEPT'].includes(m.lab_id));
  for (let i = 0; i < 160; i++) {
    const it = db.items[Math.floor(rnd() * db.items.length)];
    const who = people[Math.floor(rnd() * people.length)];
    const q = 1 + Math.floor(rnd() * 2);
    if (it.quantity - q <= 0) continue;
    it.quantity -= q;
    db.movements.push({ id: ++db.seq.movements, item_id: it.id, change: -q, kind: rnd() < 0.5 ? 'use' : 'issue',
      lab_id: who.lab_id, member_email: who.email, order_id: null, note: '', created_by: who.email,
      created_at: new Date(Date.now() - Math.floor(rnd() * 90) * 864e5 - Math.floor(rnd() * 8e7)).toISOString() });
  }
  // Push a few items under their minimum so the low-stock list is not empty.
  for (const it of db.items.slice(0, 160).filter((_, i) => i % 23 === 5)) {
    const q = it.quantity - Math.max(0, it.min_qty - 1);
    if (q > 0) {
      it.quantity -= q;
      db.movements.push({ id: ++db.seq.movements, item_id: it.id, change: -q, kind: 'use', lab_id: 'EL',
        member_email: admin, order_id: null, note: '', created_by: admin,
        created_at: new Date(Date.now() - 2 * 864e5).toISOString() });
    }
  }
  return db;
}

export function createDemoStore() {
  let db = null;
  let me = localStorage.getItem(USER_KEY);
  const listeners = new Set();

  const save = () => { localStorage.setItem(KEY, JSON.stringify(db)); listeners.forEach((f) => f()); };
  const user = () => db.members.find((m) => m.email === me && m.active);
  const isStaff = () => ['storeroom', 'admin'].includes(user()?.role);
  const fail = (msg) => { throw new Error(msg); };
  const notify = (email, kind, title, body, ref_type, ref_id) =>
    db.notifications.push({ id: ++db.seq.notifications, recipient_email: email, kind, title, body,
      ref_type, ref_id, read_at: null, created_at: now() });
  const notifyStoreroom = (...a) => {
    let to = db.members.filter((m) => m.active && m.role === 'storeroom');
    if (!to.length) to = db.members.filter((m) => m.active && m.role === 'admin');
    to.forEach((m) => notify(m.email, ...a));
  };
  const addMovement = (mv) => {
    const it = db.items.find((i) => i.id === mv.item_id) || fail('Item not found');
    const old = it.quantity;
    it.quantity = +(it.quantity + mv.change).toFixed(3);
    it.updated_at = now();
    db.movements.push({ id: ++db.seq.movements, created_at: now(), order_id: null, note: '', ...mv });
    if (it.min_qty != null && it.quantity <= it.min_qty && old > it.min_qty) {
      notifyStoreroom('low_stock', `Low stock: ${it.name}`,
        `${it.quantity} ${it.unit} left (minimum ${it.min_qty}). Shelf: ${it.shelf || '—'}`, 'item', it.id);
    }
  };
  const canSeeOrder = (o) => isStaff() || o.requester_email === me || o.lab_id === user()?.lab_id;

  return {
    mode: 'demo',
    async init() {
      const raw = localStorage.getItem(KEY);
      db = raw ? JSON.parse(raw) : await buildDemoDb();
      if (!raw) save();
      return user() || null;
    },
    get user() { return clone(user()); },
    async sendCode() {},
    async verifyCode(email) {
      if (!db.members.some((m) => m.email === email.toLowerCase() && m.active)) fail('not_member');
      me = email.toLowerCase(); localStorage.setItem(USER_KEY, me); return clone(user());
    },
    async signOut() { me = null; localStorage.removeItem(USER_KEY); },
    // demo only: act as another member
    switchUser(email) { me = email; localStorage.setItem(USER_KEY, me); listeners.forEach((f) => f()); },
    async resetDemo() { localStorage.removeItem(KEY); db = await buildDemoDb(); save(); },

    async getLabs() { return clone(db.labs); },
    async getMembers() { return clone(db.members); },
    async saveMember(m, isNew) {
      if (user()?.role !== 'admin') fail('Only admins can manage members');
      m = { ...m, email: m.email.trim().toLowerCase() };
      const i = db.members.findIndex((x) => x.email === m.email);
      if (isNew && i >= 0) fail('This e-mail is already a member');
      if (i >= 0) db.members[i] = { ...db.members[i], ...m }; else db.members.push({ active: true, ...m });
      save();
    },
    async saveLab(l, isNew) {
      if (user()?.role !== 'admin') fail('Only admins can manage labs');
      const i = db.labs.findIndex((x) => x.id === l.id);
      if (isNew && i >= 0) fail('This lab code is already used');
      if (i >= 0) db.labs[i] = { ...db.labs[i], ...l }; else db.labs.push({ active: true, ...l });
      save();
    },
    async getVendors() { return clone(db.vendors); },
    async getVendorProducts() { return clone(db.vendor_products); },
    async saveVendor(v) {
      if (!isStaff()) fail('Not allowed');
      if (v.id) Object.assign(db.vendors.find((x) => x.id === v.id), v);
      else db.vendors.push({ ...v, id: ++db.seq.vendors });
      save();
    },
    async getItems() { return clone(db.items); },
    async saveItem(item) {
      if (!isStaff()) fail('Only storeroom staff can edit items');
      if (item.id) {
        const it = db.items.find((x) => x.id === item.id);
        const wasAbove = it.min_qty == null || it.quantity > it.min_qty;
        const { quantity, code, ...rest } = item;
        Object.assign(it, rest, { updated_at: now() });
        if (wasAbove && it.min_qty != null && it.quantity <= it.min_qty) {
          notifyStoreroom('low_stock', `Low stock: ${it.name}`,
            `${it.quantity} ${it.unit} left (minimum ${it.min_qty}).`, 'item', it.id);
        }
        save(); return clone(it);
      }
      const id = ++db.seq.items;
      const it = { active: true, notes: '', ...item, id, code: 'BT' + String(id).padStart(4, '0'), quantity: 0,
        created_at: now(), updated_at: now() };
      db.items.push(it); save(); return clone(it);
    },
    async getOrders() {
      return clone(db.orders.filter(canSeeOrder).map((o) => ({ ...o,
        lines: db.order_lines.filter((l) => l.order_id === o.id) })).sort((a, b) => b.id - a.id));
    },
    async placeOrder({ lab_id, note, needed_by, lines }) {
      const u = user() || fail('Not a registered department member');
      lab_id = lab_id || u.lab_id;
      if (u.role === 'member' && lab_id !== u.lab_id) fail('Members can order only for their own lab');
      if (!lines.length) fail('An order needs at least one item');
      const id = ++db.seq.orders;
      db.orders.push({ id, requester_email: me, lab_id, status: 'submitted', note, needed_by: needed_by || null,
        handled_by: null, created_at: now(), updated_at: now() });
      for (const l of lines) db.order_lines.push({ id: ++db.seq.order_lines, order_id: id, item_id: l.item_id, qty: +l.qty, qty_issued: null });
      notifyStoreroom('new_order', `New order #${id} from ${u.full_name}`,
        `${lines.length} item(s)${needed_by ? ' · needed by ' + needed_by : ''}${note ? ' · ' + note : ''}`, 'order', id);
      save(); return id;
    },
    async setOrderStatus(id, status) {
      const o = db.orders.find((x) => x.id === id) || fail('Order not found');
      if (isStaff()) { if (status === 'ready') fail('Use issue to mark an order ready'); }
      else if (!(o.requester_email === me && ((o.status === 'submitted' && status === 'cancelled') ||
                 (o.status === 'ready' && status === 'collected')))) fail('Not allowed');
      Object.assign(o, { status, updated_at: now() }, isStaff() ? { handled_by: me } : {});
      if (o.requester_email !== me) notify(o.requester_email, 'order_status', `Order #${o.id}: ${status}`, null, 'order', o.id);
      if (status === 'cancelled' && !isStaff()) notifyStoreroom('order_status', `Order #${o.id} was cancelled by the requester`, null, 'order', o.id);
      save();
    },
    async issueOrder(id, lines) {
      if (!isStaff()) fail('Only storeroom staff can issue orders');
      const o = db.orders.find((x) => x.id === id);
      if (!['submitted', 'preparing'].includes(o.status)) fail(`Order is already ${o.status}`);
      for (const { line_id, qty } of lines) {
        const l = db.order_lines.find((x) => x.id === line_id && x.order_id === id) || fail('Line not in order');
        l.qty_issued = +qty || 0;
        if (l.qty_issued > 0) addMovement({ item_id: l.item_id, change: -l.qty_issued, kind: 'issue', lab_id: o.lab_id,
          member_email: o.requester_email, order_id: o.id, note: `Order #${o.id}`, created_by: me });
      }
      Object.assign(o, { status: 'ready', updated_at: now(), handled_by: me });
      notify(o.requester_email, 'order_ready', `Order #${o.id} is ready for pickup`, null, 'order', o.id);
      save();
    },
    async recordMovement({ item_id, change, kind, lab_id, note, member_email }) {
      const u = user() || fail('Not a registered department member');
      if (u.role === 'member') {
        if (!((kind === 'use' && change < 0) || (kind === 'return' && change > 0))) fail('Members can only record usage or returns');
        member_email = u.email; lab_id = lab_id || u.lab_id;
        if (lab_id !== u.lab_id) fail('Members can only charge their own lab');
      }
      const personal = ['use', 'issue', 'return'].includes(kind);
      if (personal && !lab_id) lab_id = db.members.find((m) => m.email === (member_email || me))?.lab_id;
      addMovement({ item_id, change: +change, kind, lab_id: lab_id || null,
        member_email: personal ? member_email || me : null, note: note || '', created_by: me });
      save();
    },
    async getMovements({ from, to, lab_id, member_email, item_id, limit } = {}) {
      const u = user();
      let rows = db.movements.filter((m) => isStaff() || m.member_email === me || m.lab_id === u?.lab_id);
      if (from) rows = rows.filter((m) => m.created_at >= from);
      if (to) rows = rows.filter((m) => m.created_at < to);
      if (lab_id) rows = rows.filter((m) => m.lab_id === lab_id);
      if (member_email) rows = rows.filter((m) => m.member_email === member_email);
      if (item_id) rows = rows.filter((m) => m.item_id === item_id);
      rows = rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
      return clone(limit ? rows.slice(0, limit) : rows);
    },
    async getNotifications() {
      return clone(db.notifications.filter((n) => n.recipient_email === me).sort((a, b) => b.id - a.id).slice(0, 100));
    },
    async markRead(ids) {
      db.notifications.filter((n) => n.recipient_email === me && (ids === 'all' || ids.includes(n.id)))
        .forEach((n) => { n.read_at = n.read_at || now(); });
      save();
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
