// English / Hebrew interface text. Keys are the English text, except for the
// snake_case keys, which hold longer passages. Missing Hebrew falls back to English.
const LANG_KEY = 'biostore-lang';
let current = localStorage.getItem(LANG_KEY) || (navigator.language?.startsWith('he') ? 'he' : 'en');

const EN = {
  login_intro: 'Order supplies from the department storeroom, record what you take, and track your lab\'s usage.',
  demo_login: 'Demo mode: the data lives only in this browser. Pick any department member to try the app in their role.',
  not_member: 'This e-mail is not registered as a department member. Ask the department admin to add you.',
  demo_hint: 'Demo mode keeps all data in this browser only. Connect the shared database (see README) before real use.',
  scan_intro: 'Scan an item\'s BioStore label to take it, receive stock, or count it.',
  cam_dismissed: 'The camera question closed before it was answered. Tap "Try again" and choose Allow.',
  cam_blocked: 'BioStore is not allowed to use the camera.',
  cam_none: 'No camera was found on this device.',
  cam_busy: 'Another app is using the camera. Close it, then tap "Try again".',
  cam_fix_android: 'If no question appears, allow it in Chrome: ⋮ → Settings → Site settings → Camera → {site} → Allow. The installed app uses the same setting. If Chrome itself is blocked: Android Settings → Apps → Chrome → Permissions → Camera.',
  cam_fix_ios: 'If no question appears, allow it in the iPhone Settings app: Apps → Safari → Camera → Ask or Allow (older iOS: Settings → Safari → Camera). Then reopen BioStore.',
  cam_fix_desktop: 'If no question appears, click the icon at the left of the address bar, set Camera to Allow, and reload the page.',
  cam_photo_hint: 'Or use "Photo of the label": it uses the phone\'s own camera app and needs no permission.',
  no_barcode_in_photo: 'No barcode found in the photo. Take it closer, with the whole label in the picture and the phone held level.',
  labels_intro: 'Choose items, then print their barcode labels to stick on the shelf or the item.',
  reports_intro_staff: 'Everything that left the storeroom, by lab, person and item.',
  reports_intro_member: 'What your lab took from the storeroom.',
  vendors_intro: 'Recommended suppliers and their products, from the department\'s ordering table.',
  members_intro: 'Only people listed here can sign in. Give the storeroom role to whoever runs the storage room.',
  role_help: 'Member: order and record own usage. Storeroom: also manage stock, orders and labels, and receives alerts. Admin: also manages members and labs.',
  install_ios: 'open this page in Safari, tap Share, then "Add to Home Screen".',
  install_android: 'open in Chrome, tap ⋮, then "Install app".',
  install_desktop: 'open in Chrome or Edge and click the install icon in the address bar (Safari on Mac: File → Add to Dock).',
  status_submitted: 'Submitted', status_preparing: 'Preparing', status_ready: 'Ready for pickup', status_collected: 'Collected', status_cancelled: 'Cancelled',
  role_member: 'Member', role_storeroom: 'Storeroom', role_admin: 'Admin',
  kind_receive: 'Received', kind_issue: 'Issued (order)', kind_use: 'Taken', kind_return: 'Returned', kind_adjust: 'Stock count',
  confirm_use: 'Record taking', confirm_receive: 'Add to stock', confirm_adjust: 'Save count', confirm_return: 'Record return',
};

const HE = {
  login_intro: 'הזמנת חומרים ממחסן המחלקה, תיעוד מה שנלקח, ומעקב אחר צריכת המעבדה.',
  demo_login: 'מצב הדגמה: הנתונים נשמרים רק בדפדפן הזה. בחרו חבר/ת מחלקה כדי לנסות את האפליקציה בתפקידו/ה.',
  not_member: 'כתובת הדוא"ל אינה רשומה כחבר/ת מחלקה. יש לפנות למנהל/ת המערכת.',
  demo_hint: 'במצב הדגמה כל הנתונים נשמרים בדפדפן הזה בלבד. יש לחבר את מסד הנתונים המשותף (ראו README) לפני שימוש אמיתי.',
  scan_intro: 'סרקו את תווית BioStore של פריט כדי לקחת, לקלוט מלאי או לספור.',
  cam_dismissed: 'בקשת הגישה למצלמה נסגרה לפני שנענתה. הקישו "ניסיון חוזר" ובחרו "אישור".',
  cam_blocked: 'ל-BioStore אין הרשאה להשתמש במצלמה.',
  cam_none: 'לא נמצאה מצלמה במכשיר הזה.',
  cam_busy: 'אפליקציה אחרת משתמשת במצלמה. סגרו אותה והקישו "ניסיון חוזר".',
  cam_fix_android: 'אם לא מופיעה שאלה, אשרו ב-Chrome: ⋮ ← הגדרות ← הגדרות אתר ← מצלמה ← {site} ← אישור. האפליקציה המותקנת משתמשת באותה הגדרה. אם Chrome עצמו חסום: הגדרות Android ← אפליקציות ← Chrome ← הרשאות ← מצלמה.',
  cam_fix_ios: 'אם לא מופיעה שאלה, אשרו באפליקציית ההגדרות של האייפון: אפליקציות ← Safari ← מצלמה ← לשאול או לאשר (בגרסאות ישנות: הגדרות ← Safari ← מצלמה). אחר כך פתחו שוב את BioStore.',
  cam_fix_desktop: 'אם לא מופיעה שאלה, לחצו על הסמל משמאל לשורת הכתובת, הגדירו את המצלמה ל"אישור" וטענו את הדף מחדש.',
  cam_photo_hint: 'או השתמשו ב"צילום התווית": זה משתמש באפליקציית המצלמה של הטלפון ולא צריך הרשאה.',
  no_barcode_in_photo: 'לא נמצא ברקוד בתמונה. צלמו מקרוב, כשכל התווית בתמונה והטלפון ישר.',
  labels_intro: 'בחרו פריטים והדפיסו תוויות ברקוד להדבקה על המדף או על הפריט.',
  reports_intro_staff: 'כל מה שיצא מהמחסן, לפי מעבדה, אדם ופריט.',
  reports_intro_member: 'מה המעבדה שלך לקחה מהמחסן.',
  vendors_intro: 'ספקים מומלצים והמוצרים שלהם, מתוך טבלת ההזמנות של המחלקה.',
  members_intro: 'רק אנשים הרשומים כאן יכולים להתחבר. תנו תפקיד "מחסן" לאחראי/ת על חדר האחסון.',
  role_help: 'חבר/ה: הזמנה ותיעוד צריכה עצמית. מחסן: גם ניהול מלאי, הזמנות ותוויות, ומקבל/ת התראות. מנהל/ת: גם ניהול חברים ומעבדות.',
  install_ios: 'פתחו את הדף ב-Safari, הקישו "שיתוף" ואז "הוסף למסך הבית".',
  install_android: 'פתחו ב-Chrome, הקישו ⋮ ואז "התקנת אפליקציה".',
  install_desktop: 'פתחו ב-Chrome או Edge ולחצו על סמל ההתקנה בשורת הכתובת (Safari במק: קובץ ← הוסף ל-Dock).',
  status_submitted: 'נשלחה', status_preparing: 'בהכנה', status_ready: 'מוכנה לאיסוף', status_collected: 'נאספה', status_cancelled: 'בוטלה',
  role_member: 'חבר/ה', role_storeroom: 'מחסן', role_admin: 'מנהל/ת',
  kind_receive: 'נקלט', kind_issue: 'נופק (הזמנה)', kind_use: 'נלקח', kind_return: 'הוחזר', kind_adjust: 'ספירת מלאי',
  confirm_use: 'תיעוד לקיחה', confirm_receive: 'הוספה למלאי', confirm_adjust: 'שמירת ספירה', confirm_return: 'תיעוד החזרה',

  'Biotechnology storeroom': 'מחסן הנדסת ביוטכנולוגיה', 'Sign-in failed': 'הכניסה נכשלה', Password: 'סיסמה', 'Sign in with a password instead': 'כניסה עם סיסמה', 'Get a code by e-mail instead': 'קבלת קוד בדוא"ל', 'Sign in as': 'כניסה בתור', 'Braude e-mail': 'דוא"ל בראודה',
  '6-digit code from the e-mail': 'הקוד בן 6 הספרות מהדוא"ל', 'Enter demo': 'כניסה להדגמה', 'Sign in': 'כניסה',
  'Send sign-in code': 'שליחת קוד כניסה', 'Use a different e-mail': 'שימוש בדוא"ל אחר', 'Code sent — check your e-mail': 'הקוד נשלח — בדקו את הדוא"ל',
  Home: 'בית', Inventory: 'מלאי', Scan: 'סריקה', 'My order': 'ההזמנה שלי', Orders: 'הזמנות', 'Usage reports': 'דוחות צריכה',
  'Barcode labels': 'תוויות ברקוד', Vendors: 'ספקים', 'Members & labs': 'חברים ומעבדות', Notifications: 'התראות',
  Settings: 'הגדרות', More: 'עוד', Demo: 'הדגמה', Back: 'חזרה', Close: 'סגירה', 'Admins only': 'למנהלים בלבד',
  'Page not found': 'הדף לא נמצא', 'Hello, {name}': 'שלום, {name}', 'Scan an item': 'סריקת פריט', 'New order': 'הזמנה חדשה',
  'Order #{id} is ready for pickup': 'הזמנה #{id} מוכנה לאיסוף', 'Open orders': 'הזמנות פתוחות', 'Below minimum': 'מתחת למינימום',
  'Items in catalogue': 'פריטים בקטלוג', 'Orders to prepare': 'הזמנות להכנה', 'Reorder list': 'רשימה להזמנה חוזרת',
  'Everything is above its minimum.': 'כל הפריטים מעל המינימום.', 'My recent orders': 'ההזמנות האחרונות שלי', 'No orders yet.': 'אין הזמנות עדיין.',
  '{n} items': '{n} פריטים', 'New item': 'פריט חדש', 'Search name, code, shelf… or scan': 'חיפוש שם, קוד, מדף… או סריקה',
  Search: 'חיפוש', Category: 'קטגוריה', 'All categories': 'כל הקטגוריות', 'Below minimum only': 'רק מתחת למינימום',
  'No items match.': 'לא נמצאו פריטים.', 'Added to your order: {name}': 'נוסף להזמנה: {name}', Low: 'חסר', 'Add to order': 'הוספה להזמנה',
  'Showing the first 400 — refine your search.': 'מוצגים 400 הראשונים — צמצמו את החיפוש.', 'Item not found': 'הפריט לא נמצא',
  Take: 'לקיחה', Receive: 'קליטה', 'Count / adjust': 'ספירה / תיקון', Return: 'החזרה', Edit: 'עריכה',
  'Below the minimum of {n}': 'מתחת למינימום של {n}', Code: 'קוד', Specification: 'מפרט', Storage: 'אחסון', Shelf: 'מדף',
  'Minimum stock': 'מלאי מינימום', 'not set': 'לא הוגדר', Vendor: 'ספק', 'Catalog no.': 'מק"ט', 'Unit price': 'מחיר ליחידה',
  Expiry: 'תפוגה', Notes: 'הערות', 'Print label': 'הדפסת תווית', History: 'היסטוריה', Date: 'תאריך', Change: 'שינוי',
  Type: 'סוג', Lab: 'מעבדה', Person: 'אדם', Note: 'הערה', 'No movements yet.': 'אין תנועות עדיין.', 'Nothing to change': 'אין מה לשנות',
  'Only {n} in stock': 'יש רק {n} במלאי', Saved: 'נשמר', 'Counted quantity on the shelf': 'הכמות שנספרה על המדף', Quantity: 'כמות',
  'Charged to {lab}': 'יירשם על {lab}', 'Note (optional)': 'הערה (רשות)', 'Storeroom staff only': 'לצוות המחסן בלבד',
  'Edit item': 'עריכת פריט', 'Name (English)': 'שם (אנגלית)', 'Name (Hebrew)': 'שם (עברית)', 'Specification / pack': 'מפרט / אריזה',
  Unit: 'יחידה', 'Quantity now in stock': 'הכמות שבמלאי כעת', 'Unit price (₪)': 'מחיר ליחידה (₪)',
  'Active (shown in the catalogue)': 'פעיל (מוצג בקטלוג)', Save: 'שמירה', Cancel: 'ביטול',
  'Add at least one item': 'הוסיפו לפחות פריט אחד', 'Order #{id} sent to the storeroom': 'הזמנה #{id} נשלחה למחסן',
  'Items you want from the storeroom': 'פריטים שתרצו מהמחסן', 'Your order is empty.': 'ההזמנה ריקה.', 'Browse the inventory': 'עיינו במלאי',
  or: 'או', 'scan an item': 'סרקו פריט', 'In stock': 'במלאי', Remove: 'הסרה', 'Charge to lab': 'חיוב מעבדה',
  'Needed by (optional)': 'נדרש עד (רשות)', 'Note to the storeroom (optional)': 'הערה למחסן (רשות)', 'Send order': 'שליחת הזמנה',
  '{n} item(s)': '{n} פריטים', 'needed by': 'נדרש עד', 'All department orders': 'כל הזמנות המחלקה',
  "Your and your lab's orders": 'ההזמנות שלך ושל המעבדה', Open: 'פתוחות', Mine: 'שלי', All: 'הכל', 'No orders here.': 'אין הזמנות.',
  'Order not found': 'ההזמנה לא נמצאה', 'Order #{id}': 'הזמנה #{id}', Placed: 'נשלחה', 'Needed by': 'נדרש עד', 'Handled by': 'טופל ע"י',
  Item: 'פריט', Requested: 'התבקש', Issued: 'נופק', 'Some quantities are more than what is in stock.': 'חלק מהכמויות גדולות ממה שיש במלאי.',
  'Start preparing': 'התחלת הכנה', 'Issue items…': 'ניפוק פריטים…', 'Confirm issue & mark ready': 'אישור ניפוק וסימון כמוכנה',
  'Mark collected': 'סימון כנאספה', 'Cancel order': 'ביטול הזמנה', 'Cancel this order?': 'לבטל את ההזמנה?',
  'Stop camera': 'עצירת המצלמה', 'Scan with camera': 'סריקה במצלמה', 'Or type the code / use a USB barcode scanner': 'או הקלידו את הקוד / השתמשו בסורק ברקוד USB',
  'No item with code "{code}".': 'אין פריט עם הקוד "{code}".', 'Camera unavailable': 'המצלמה אינה זמינה',
  'Try again': 'ניסיון חוזר', 'Photo of the label': 'צילום התווית', 'Reading the photo…': 'קורא את התמונה…',
  'Print {n} label(s)': 'הדפסת {n} תוויות', 'Label layout': 'פריסת תוויות', 'A4 sheet, 3 × 7 labels (63.5 × 38.1 mm)': 'דף A4, ‏3 × 7 תוויות (63.5 × 38.1 מ"מ)',
  'Label printer, one 50 × 25 mm label per page': 'מדפסת תוויות, תווית 50 × 25 מ"מ לעמוד', 'Select all shown': 'בחירת כל המוצגים', Clear: 'ניקוי',
  'Export to Excel': 'ייצוא לאקסל', 'This month': 'החודש', 'Last month': 'החודש הקודם', 'Academic year': 'שנה אקדמית', 'Calendar year': 'שנה קלנדרית',
  From: 'מתאריך', To: 'עד תאריך', 'All labs': 'כל המעבדות', Everyone: 'כולם', 'Loading…': 'טוען…', Transactions: 'תנועות',
  'Different items': 'פריטים שונים', 'Estimated cost': 'עלות משוערת', 'By lab': 'לפי מעבדה', Units: 'יחידות', Cost: 'עלות',
  '(no lab)': '(ללא מעבדה)', Details: 'פירוט', 'By person': 'לפי אדם', 'By item': 'לפי פריט', 'No usage in this period.': 'אין צריכה בתקופה זו.',
  'Inventory exports': 'ייצוא מלאי', 'Full stock list': 'רשימת מלאי מלאה', 'Reorder list (below minimum)': 'רשימה להזמנה חוזרת (מתחת למינימום)',
  'New vendor': 'ספק חדש', 'Search vendor or product': 'חיפוש ספק או מוצר', '{n} products': '{n} מוצרים', 'E-mail': 'דוא"ל',
  Product: 'מוצר', List: 'רשימה', 'also from': 'גם מ-', 'Add to inventory': 'הוספה למלאי', 'Edit vendor': 'עריכת ספק', Phone: 'טלפון',
  'Add member': 'הוספת חבר/ה', Name: 'שם', Role: 'תפקיד', inactive: 'לא פעיל', Labs: 'מעבדות', 'Add lab': 'הוספת מעבדה', Head: 'ראש מעבדה',
  Members: 'חברים', 'Edit member': 'עריכת חבר/ה', 'Active (can sign in)': 'פעיל/ה (יכול/ה להתחבר)',
  'You are removing your own admin rights. Continue?': 'את/ה מסיר/ה את הרשאות הניהול שלך. להמשיך?', 'Edit lab': 'עריכת מעבדה',
  'Head of lab': 'ראש המעבדה', 'Mark all read': 'סימון הכל כנקרא', 'No notifications yet.': 'אין התראות עדיין.', Language: 'שפה',
  'Enable alerts on this device': 'הפעלת התראות במכשיר זה', 'Alerts are on for this device.': 'ההתראות פעילות במכשיר זה.',
  'Install the app': 'התקנת האפליקציה', 'Sign out': 'יציאה', 'Install on your device': 'התקנה במכשיר', 'Demo mode': 'מצב הדגמה',
  'View the app as': 'צפייה באפליקציה בתור', 'Reset demo data': 'איפוס נתוני ההדגמה', 'Reset all demo data?': 'לאפס את כל נתוני ההדגמה?',
};

const CATEGORIES_HE = {
  'Safety & PPE': 'בטיחות וציוד מגן', 'General disposables': 'מתכלים כלליים', 'Pipetting & liquid handling': 'פיפטציה וטיפול בנוזלים',
  'Tubes & storage': 'מבחנות ואחסון', 'Plates, dishes & cuvettes': 'פלטות, צלחות וקיווטות', 'Glassware & small hardware': 'כלי זכוכית וציוד קטן',
  'Cell culture': 'תרביות תאים', Microbiology: 'מיקרוביולוגיה', 'Molecular biology': 'ביולוגיה מולקולרית',
  'Protein & biochemistry': 'חלבונים וביוכימיה', 'Histology & imaging': 'היסטולוגיה והדמיה', 'In-vivo work': 'עבודה in-vivo',
  'Common chemicals & buffers': 'כימיקלים ובופרים נפוצים', 'Water & environmental analysis': 'אנליזת מים וסביבה',
  'Food, natural products & materials': 'מזון, מוצרים טבעיים וחומרים', Consumables: 'ציוד מתכלה', 'Chemicals & reagents': 'חומרים',
  'Molecular & cell biology': 'ביולוגיה מולקולרית ותאית', Glassware: 'כלי זכוכית', Miscellaneous: 'שונות',
};
const STORAGE_HE = {
  'Room temperature': 'טמפ\' החדר', '4 °C': '4 °C', '−20 °C': '−20 °C', '−80 °C': '−80 °C', 'Chemical cabinet': 'ארון כימיקלים',
  'Flammables cabinet': 'ארון חומרים דליקים', 'Acids cabinet': 'ארון חומצות', 'Liquid nitrogen': 'חנקן נוזלי',
};

export const lang = () => current;
export function setLang(l) {
  current = l;
  localStorage.setItem(LANG_KEY, l);
  applyDir();
}
export function applyDir() {
  document.documentElement.lang = current;
  document.documentElement.dir = current === 'he' ? 'rtl' : 'ltr';
}
export function t(key, vars) {
  let s = (current === 'he' ? HE[key] : undefined) ?? EN[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}
export const catLabel = (c) => (current === 'he' && CATEGORIES_HE[c]) || c || '';
export const storageLabel = (s) => (current === 'he' && STORAGE_HE[s]) || s || '';
applyDir();
