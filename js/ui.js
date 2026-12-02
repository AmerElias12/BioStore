import { html, useEffect, useRef, useState } from '../vendor/preact-htm.js';
import { t, lang } from './i18n.js';

// ------------------------------------------------------------------ icons (24px stroke icons)
const P = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  box: 'M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
  scan: 'M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M11 8v8M14 8v8M17 8v8',
  cart: 'M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L21 8H6.2M9 20.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1zM18 20.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z',
  orders: 'M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1zM8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M8 12h8M8 16h5',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  tag: 'M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9zM7.5 7.5h.01',
  truck: 'M2 6h11v10H2zM13 9h4l4 4v3h-8M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  users: 'M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0',
  more: 'M4 6h16M4 12h16M4 18h16',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3',
  x: 'M18 6 6 18M6 6l12 12',
  check: 'M20 6 9 17l-5-5',
  printer: 'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  alert: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  back: 'M15 18l-6-6 6-6',
  globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
  out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  shelf: 'M3 3v18M21 3v18M3 9h18M3 15h18',
  mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
  camera: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  flask: 'M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10',
};
export const Icon = ({ name, size = 20 }) => html`
  <svg class="icon" width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d=${P[name] || ''} /></svg>`;

// ------------------------------------------------------------------ formatting
export const fmtQty = (n) => (n == null || n === '' ? '—' : (+n).toLocaleString(lang() === 'he' ? 'he-IL' : 'en-GB', { maximumFractionDigits: 2 }));
export const fmtMoney = (n) => (n == null ? '—' : '₪' + (+n).toLocaleString('en-GB', { maximumFractionDigits: 0 }));
export const fmtDate = (s) => (s ? new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
export const fmtDateTime = (s) => (s ? new Date(s).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
export const isLow = (it) => it.min_qty != null && it.min_qty !== '' && +it.quantity <= +it.min_qty;
export const itemName = (it) => (it ? (lang() === 'he' && it.name_he ? it.name_he : it.name) : '?');
export const personName = (m) => (m ? (lang() === 'he' && m.full_name_he ? m.full_name_he : m.full_name) : '');
export const labName = (l) => (l ? (lang() === 'he' && l.name_he ? l.name_he : l.name) : '');

export const STORAGE = ['Room temperature', '4 °C', '−20 °C', '−80 °C', 'Chemical cabinet', 'Flammables cabinet', 'Acids cabinet', 'Liquid nitrogen'];
export const STATUS = ['submitted', 'preparing', 'ready', 'collected', 'cancelled'];

// ------------------------------------------------------------------ small components
export const Badge = ({ kind = '', children }) => html`<span class=${'badge ' + kind}>${children}</span>`;
export const StatusBadge = ({ status }) => html`<${Badge} kind=${'st-' + status}>${t('status_' + status)}<//>`;
export const Empty = ({ children }) => html`<div class="empty">${children}</div>`;

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);
  return html`<div class="modal-back" onClick=${(e) => e.target === e.currentTarget && onClose()}>
    <div class=${'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label=${title}>
      <div class="modal-head"><h2>${title}</h2>
        <button class="icon-btn" onClick=${onClose} aria-label=${t('Close')}><${Icon} name="x" /></button></div>
      <div class="modal-body">${children}</div>
    </div></div>`;
}

export function Stepper({ value, onChange, min = 0, step = 1 }) {
  const set = (v) => onChange(Math.max(min, +(+v).toFixed(3)));
  return html`<div class="stepper">
    <button type="button" class="icon-btn" onClick=${() => set((+value || 0) - step)} aria-label="−"><${Icon} name="minus" size=${16} /></button>
    <input type="number" inputmode="decimal" min=${min} step="any" value=${value}
      onInput=${(e) => onChange(e.target.value === '' ? '' : +e.target.value)} />
    <button type="button" class="icon-btn" onClick=${() => set((+value || 0) + step)} aria-label="+"><${Icon} name="plus" size=${16} /></button>
  </div>`;
}

// ------------------------------------------------------------------ barcode (Code 128 via JsBarcode)
export function Barcode({ code, height = 48, width = 2, fontSize = 14 }) {
  const ref = useRef();
  useEffect(() => {
    if (ref.current && window.JsBarcode && code) {
      window.JsBarcode(ref.current, code, { format: 'CODE128', height, width, fontSize, margin: 0,
        displayValue: true, background: 'transparent', lineColor: '#000', font: 'ui-monospace, monospace' });
    }
  }, [code, height, width]);
  return html`<svg ref=${ref} class="barcode" role="img" aria-label=${'Barcode ' + code}></svg>`;
}

// ------------------------------------------------------------------ camera scanner (html5-qrcode)
const SCAN_FORMATS = () => {
  const F = window.Html5QrcodeSupportedFormats;
  return [F.CODE_128, F.QR_CODE, F.CODE_39, F.EAN_13, F.DATA_MATRIX];
};

// Sort a camera failure into something a person can act on.
function cameraProblem(e) {
  const s = e?.name ? `${e.name}: ${e.message}` : String(e?.message || e);
  if (/dismissed/i.test(s)) return 'dismissed';
  if (/NotAllowed|Permission|denied|SecurityError/i.test(s)) return 'blocked';
  if (/NotFound|Overconstrained|device not found/i.test(s)) return 'none';
  if (/NotReadable|TrackStart|Could not start video/i.test(s)) return 'busy';
  return s;
}
function platform() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/.test(ua) ? 'android' : 'desktop';
}

export function CameraScanner({ onCode }) {
  const [err, setErr] = useState('');
  const [attempt, setAttempt] = useState(0);
  const id = useRef('cam-' + Math.random().toString(36).slice(2)).current + '-' + attempt;
  useEffect(() => {
    let scanner = null, done = false, gone = false;
    const stop = () => scanner?.isScanning ? scanner.stop().then(() => scanner.clear()).catch(() => {}) : scanner?.clear?.();
    (async () => {
      // Once camera access is blocked, asking again only fails: explain how to allow it instead.
      const st = navigator.permissions ? await navigator.permissions.query({ name: 'camera' }).catch(() => null) : null;
      if (gone) return;
      if (st?.state === 'denied') { setErr('blocked'); return; }
      scanner = new window.Html5Qrcode(id, { verbose: false, useBarCodeDetectorIfSupported: true, formatsToSupport: SCAN_FORMATS() });
      try {
        await scanner.start({ facingMode: 'environment' },
          { fps: 12, qrbox: (w, h) => ({ width: Math.min(320, w * 0.85), height: Math.min(160, h * 0.5) }) },
          (text) => { if (!done) { done = true; if (navigator.vibrate) navigator.vibrate(60); onCode(text); } },
          () => {});
        if (gone) stop(); // closed while the camera was starting
      } catch (e) { if (!gone) setErr(cameraProblem(e)); }
    })();
    return () => { gone = true; stop(); };
  }, [attempt]);
  const known = ['dismissed', 'blocked', 'none', 'busy'].includes(err);
  const fix = (err === 'dismissed' || err === 'blocked') && t('cam_fix_' + platform(), { site: location.host });
  return html`<div class="camera" hidden=${!!err}><div key=${id} id=${id}></div></div>
    ${err && html`<div class="note bad cam-help" role="alert">
      <p><b>${known ? t('cam_' + err) : `${t('Camera unavailable')}: ${err}`}</b></p>
      ${fix && html`<p class="fix">${fix}</p>`}
      <p class="fix">${t('cam_photo_hint')}</p>
      <button class="btn" onClick=${() => { setErr(''); setAttempt((a) => a + 1); }}>${t('Try again')}</button></div>`}`;
}

// Read a barcode from a photo. Needs no camera permission: the phone's own camera app takes the picture.
export async function decodeImageFile(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (bmp && 'BarcodeDetector' in window) {
    try {
      const have = await window.BarcodeDetector.getSupportedFormats();
      const formats = ['code_128', 'qr_code', 'code_39', 'ean_13', 'data_matrix'].filter((f) => have.includes(f));
      const found = formats.length ? await new window.BarcodeDetector({ formats }).detect(bmp) : [];
      if (found.length) return found[0].rawValue;
    } catch { /* fall through to ZXing */ }
  }
  const el = document.createElement('div');
  el.id = 'scanfile-' + Math.random().toString(36).slice(2); el.hidden = true;
  document.body.append(el);
  try {
    return await new window.Html5Qrcode(el.id, { verbose: false, formatsToSupport: SCAN_FORMATS() }).scanFile(file, false);
  } catch { return null; } finally { el.remove(); }
}

export function PhotoScan({ onCode, onNothing }) {
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setBusy(true);
    const code = await decodeImageFile(f);
    setBusy(false);
    code ? onCode(code) : onNothing();
  };
  return html`<label class=${'btn block' + (busy ? ' disabled' : '')}>
    <${Icon} name="camera" size=${20} /> ${busy ? t('Reading the photo…') : t('Photo of the label')}
    <input type="file" accept="image/*" capture="environment" class="visually-hidden" disabled=${busy} onChange=${pick} /></label>`;
}

// ------------------------------------------------------------------ toasts
let pushToast = () => {};
export const toast = (msg, kind = '') => pushToast({ msg, kind, id: Math.random() });
export function Toasts() {
  const [list, setList] = useState([]);
  pushToast = (x) => { setList((l) => [...l, x]); setTimeout(() => setList((l) => l.filter((y) => y !== x)), 3500); };
  return html`<div class="toasts" role="status" aria-live="polite">${list.map((x) => html`<div key=${x.id} class=${'toast ' + x.kind}>${x.msg}</div>`)}</div>`;
}
