// Live backend: the shared Supabase database (see supabase/schema.sql).
export function createSupabaseStore(url, anonKey) {
  const sb = window.supabase.createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  let me = null;
  const listeners = new Set();
  let channel = null;

  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const emit = () => listeners.forEach((f) => f());

  async function loadMe() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { me = null; return null; }
    const email = session.user.email.toLowerCase();
    const { data } = await sb.from('members').select('*').eq('email', email).eq('active', true).maybeSingle();
    me = data || null;
    if (me && !channel) {
      channel = sb.channel('biostore')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `recipient_email=eq.${email}` }, emit)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, emit)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, emit)
        .subscribe();
    }
    return me;
  }

  return {
    mode: 'live',
    async init() { return loadMe(); },
    get user() { return me; },
    async sendCode(email) {
      // The e-mail carries a code; if someone clicks its link instead, it returns to this same copy of the app.
      ok(await sb.auth.signInWithOtp({ email: email.trim().toLowerCase(),
        options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } }));
    },
    async verifyCode(email, code) {
      ok(await sb.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' }));
      const u = await loadMe();
      if (!u) { await sb.auth.signOut(); throw new Error('not_member'); }
      return u;
    },
    // Fallback for when e-mail is unavailable: accounts created by an admin in the Supabase dashboard.
    async signInWithPassword(email, password) {
      ok(await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password }));
      const u = await loadMe();
      if (!u) { await sb.auth.signOut(); throw new Error('not_member'); }
      return u;
    },
    async signOut() { if (channel) sb.removeChannel(channel); channel = null; me = null; await sb.auth.signOut(); },

    async getLabs() { return ok(await sb.from('labs').select('*').order('name')); },
    async getMembers() { return ok(await sb.from('members').select('*').order('full_name')); },
    async saveMember(m, isNew) {
      const row = { ...m, email: m.email.trim().toLowerCase() };
      ok(isNew ? await sb.from('members').insert(row) : await sb.from('members').update(row).eq('email', row.email));
    },
    async saveLab(l, isNew) {
      ok(isNew ? await sb.from('labs').insert(l) : await sb.from('labs').update(l).eq('id', l.id));
    },
    async getVendors() { return ok(await sb.from('vendors').select('*').order('name')); },
    async getVendorProducts() { return ok(await sb.from('vendor_products').select('*').order('id')); },
    async saveVendor(v) {
      const { id, ...row } = v;
      ok(id ? await sb.from('vendors').update(row).eq('id', id) : await sb.from('vendors').insert(row));
    },
    async getItems() {
      // PostgREST returns at most 1000 rows per request; page through.
      const out = [];
      for (let from = 0; ; from += 1000) {
        const rows = ok(await sb.from('items').select('*').order('id').range(from, from + 999));
        out.push(...rows);
        if (rows.length < 1000) return out;
      }
    },
    async saveItem(item) {
      const { id, code, quantity, created_at, updated_at, ...row } = item;
      if (id) return ok(await sb.from('items').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id).select().single());
      return ok(await sb.from('items').insert(row).select().single());
    },
    async getOrders() {
      const rows = ok(await sb.from('orders').select('*, lines:order_lines(*)').order('id', { ascending: false }).limit(500));
      return rows;
    },
    async placeOrder({ lab_id, note, needed_by, lines }) {
      return ok(await sb.rpc('place_order', { p_lab_id: lab_id || null, p_note: note || null,
        p_needed_by: needed_by || null, p_lines: lines }));
    },
    async setOrderStatus(id, status) { ok(await sb.rpc('set_order_status', { p_order_id: id, p_status: status })); },
    async issueOrder(id, lines) { ok(await sb.rpc('issue_order', { p_order_id: id, p_lines: lines })); },
    async recordMovement({ item_id, change, kind, lab_id, note, member_email }) {
      ok(await sb.rpc('record_movement', { p_item_id: item_id, p_change: change, p_kind: kind,
        p_lab_id: lab_id || null, p_note: note || null, p_member_email: member_email || null }));
    },
    async getMovements({ from, to, lab_id, member_email, item_id, limit } = {}) {
      const out = [];
      for (let start = 0; ; start += 1000) {
        let q = sb.from('movements').select('*').order('created_at', { ascending: false });
        if (from) q = q.gte('created_at', from);
        if (to) q = q.lt('created_at', to);
        if (lab_id) q = q.eq('lab_id', lab_id);
        if (member_email) q = q.eq('member_email', member_email);
        if (item_id) q = q.eq('item_id', item_id);
        const end = limit ? Math.min(start + 999, limit - 1) : start + 999;
        const rows = ok(await q.range(start, end));
        out.push(...rows);
        if (rows.length < 1000 || (limit && out.length >= limit)) return out;
      }
    },
    async getNotifications() {
      return ok(await sb.from('notifications').select('*').order('id', { ascending: false }).limit(100));
    },
    async markRead(ids) {
      let q = sb.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
      if (ids !== 'all') q = q.in('id', ids);
      ok(await q);
      emit();
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
