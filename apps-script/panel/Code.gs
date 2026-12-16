/* =====================================================================
   بوصلة · لوحة الاستفسارات (لك وحدك)
   ---------------------------------------------------------------------
   مشروع Apps Script منفصل (script.google.com ← New project).
   يقرأ نفس جدول Google Sheets الذي أنشأه السكربت العام.
   يُنشر: Deploy ← New deployment ← Web app
           Execute as: Me   |   Who has access: Only myself
   بهذا الإعداد تطلب Google تسجيل الدخول بحسابك، وأي حساب آخر يُرفض.
   ===================================================================== */

// ⚠️ ضع هنا معرّف الجدول (Spreadsheet ID): الجزء بين /d/ و /edit في رابط الجدول
const SHEET_ID = 'PUT_SPREADSHEET_ID_HERE';

const SHEET_ANSWERS = 'الأجوبة';
const SHEET_INQ = 'الاستفسارات';
const STATUSES = ['جديد', 'قيد المتابعة', 'تم الرد'];

/* عرض صفحة اللوحة */
function doGet() {
  owner_();
  return HtmlService.createHtmlOutputFromFile('Panel')
    .setTitle('لوحة الاستفسارات · بوصلة')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* حماية إضافية: كل دالة تتأكد أن المستخدم الحالي هو صاحب السكربت نفسه */
function owner_() {
  const active = Session.getActiveUser().getEmail();
  const me = Session.getEffectiveUser().getEmail();
  if (!active || active !== me) throw new Error('غير مسموح');
}
function sheet_(name) {
  const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(name);
  if (!sh) throw new Error('الورقة "' + name + '" غير موجودة. شغّل setup() في السكربت العام.');
  return sh;
}
function rowOf_(sh, id) {
  const last = sh.getLastRow();
  if (last < 2) return -1;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (Number(ids[i][0]) === Number(id)) return i + 2;
  return -1;
}
function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}
// منع تنفيذ النص كمعادلة
function safe_(s) { return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; }

/* قراءة كل الاستفسارات (الأحدث أولًا) */
function listInquiries() {
  owner_();
  const sh = sheet_(SHEET_INQ);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, 1, last - 1, 10).getValues();
  const disp = sh.getRange(2, 1, last - 1, 10).getDisplayValues();
  const out = vals.map((r, i) => ({
    id: Number(r[0]),
    date: r[1] instanceof Date ? r[1].toISOString() : String(disp[i][1]),
    name: disp[i][2], role: disp[i][3], grade: disp[i][4], age: disp[i][5],
    phone: disp[i][6], question: disp[i][7], status: disp[i][8] || 'جديد', note: disp[i][9]
  })).filter(x => x.id);
  out.sort((a, b) => b.id - a.id);
  return out;
}

/* تغيير الحالة */
function setStatus(id, status) {
  owner_();
  if (STATUSES.indexOf(status) < 0) throw new Error('حالة غير صحيحة');
  return withRow_(id, (sh, row) => sh.getRange(row, 9).setValue(status));
}

/* حفظ ملاحظة */
function setNote(id, note) {
  owner_();
  const n = safe_(clean_(note, 1000));
  return withRow_(id, (sh, row) => sh.getRange(row, 10).setValue(n));
}

/* حذف استفسار (التأكيد في الصفحة) */
function deleteInquiry(id) {
  owner_();
  return withRow_(id, (sh, row) => sh.deleteRow(row));
}

function withRow_(id, fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = sheet_(SHEET_INQ);
    const row = rowOf_(sh, id);
    if (row < 0) throw new Error('الاستفسار غير موجود');
    fn(sh, row);
    SpreadsheetApp.flush();
    return true;
  } finally { lock.releaseLock(); }
}

/* أضف إلى بنك الأجوبة */
function addAnswer(q, k, a, l) {
  owner_();
  q = clean_(q, 300); k = clean_(k, 300); a = clean_(a, 3000); l = clean_(l, 500);
  if (q.length < 3 || a.length < 3) throw new Error('السؤال والإجابة مطلوبان');
  if (l && !/^https:\/\//i.test(l) && !/^[\w\-./]+(#[\w\-]+)?$/.test(l)) throw new Error('رابط الدرس غير صالح');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = sheet_(SHEET_ANSWERS);
    sh.appendRow([safe_(q), safe_(k), safe_(a), l]);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return true;
}
