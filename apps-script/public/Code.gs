/* =====================================================================
   بوصلة · السكربت العام (للزوار)
   ---------------------------------------------------------------------
   مشروع Apps Script مستقل (script.google.com) مربوط بالجدول عبر SHEET_ID.
   - doGet  : يعيد ورقة "الأجوبة" فقط (لا يعيد أي شيء من "الاستفسارات").
   - doPost : يحفظ استفسارًا جديدًا بحالة "جديد" ويرسل لك تنبيهًا بالبريد.
   يُنشر: Deploy ← New deployment ← Web app
           Execute as: Me   |   Who has access: Anyone
   ===================================================================== */

// ⚠️ بريدك يوضع هنا فقط (داخل السكربت)، لا في ملفات الموقع.
// إن تركته كما هو، يصلك التنبيه تلقائيًا على حساب Google الذي نشر السكربت.
const TEACHER_EMAIL = 'PUT_YOUR_EMAIL_HERE';

// معرّف الجدول: الجزء بين /d/ و /edit في رابط الجدول
const SHEET_ID = 'PUT_SPREADSHEET_ID_HERE';
const ss_ = () => SpreadsheetApp.openById(SHEET_ID);

const SHEET_ANSWERS = 'الأجوبة';
const SHEET_INQ = 'الاستفسارات';
const ANSWER_HEAD = ['السؤال', 'الكلمات المفتاحية', 'الإجابة', 'رابط الدرس'];
const INQ_HEAD = ['الرقم', 'التاريخ', 'الاسم', 'الصفة', 'الصف', 'العمر', 'الهاتف', 'السؤال', 'الحالة', 'ملاحظاتي'];
const ROLES = ['طالب', 'ولي أمر', 'غير ذلك'];
const GRADES = ['عاشر', 'حادي عشر', 'ثاني عشر'];

/* ------------------------------------------------------------------
   setup(): شغّلها مرة واحدة من المحرّر (Run). تنشئ الورقتين + 15 مثالًا.
   لا تمسح شيئًا إن كانت الأوراق موجودة.
   ------------------------------------------------------------------ */
function setup() {
  const ss = ss_();
  ss.setSpreadsheetTimeZone('Asia/Jerusalem');

  let a = ss.getSheetByName(SHEET_ANSWERS);
  if (!a) {
    a = ss.insertSheet(SHEET_ANSWERS);
    a.getRange(1, 1, 1, ANSWER_HEAD.length).setValues([ANSWER_HEAD]).setFontWeight('bold').setBackground('#0b2341').setFontColor('#ffffff');
    a.setFrozenRows(1);
    a.setRightToLeft(true);
    a.getRange(2, 1, EXAMPLES.length, 4).setValues(EXAMPLES);
    a.setColumnWidths(1, 1, 260); a.setColumnWidth(2, 220); a.setColumnWidth(3, 480); a.setColumnWidth(4, 260);
    a.getRange('C:C').setWrap(true);
  }

  let q = ss.getSheetByName(SHEET_INQ);
  if (!q) {
    q = ss.insertSheet(SHEET_INQ);
    q.getRange(1, 1, 1, INQ_HEAD.length).setValues([INQ_HEAD]).setFontWeight('bold').setBackground('#0b2341').setFontColor('#ffffff');
    q.setFrozenRows(1);
    q.setRightToLeft(true);
    q.getRange('G:G').setNumberFormat('@');            // الهاتف نص (يبقى الصفر في البداية)
    q.getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm');
    q.getRange('H:H').setWrap(true);
    q.setColumnWidth(8, 360);
  }

  // حذف الورقة الافتراضية الفارغة إن وُجدت
  const def = ss.getSheetByName('Sheet1') || ss.getSheetByName('ورقة1') || ss.getSheetByName('الورقة1');
  if (def && ss.getSheets().length > 2 && def.getLastRow() === 0) ss.deleteSheet(def);
}

/* ------------------------------------------------------------------
   doGet: بنك الأجوبة فقط
   ------------------------------------------------------------------ */
function doGet(e) {
  const sh = ss_().getSheetByName(SHEET_ANSWERS);
  const rows = sh && sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues() : [];
  const answers = rows
    .filter(r => r[0] && r[2])
    .map(r => ({ q: r[0], k: r[1], a: r[2], l: r[3] }));
  return json_({ ok: true, answers: answers });
}

/* ------------------------------------------------------------------
   doPost: حفظ الاستفسار (يستقبل text/plain يحتوي JSON)
   ------------------------------------------------------------------ */
function doPost(e) {
  let d;
  try { d = JSON.parse((e && e.postData && e.postData.contents) || ''); } catch (err) { return json_({ ok: false, error: 'bad-json' }); }
  if (!d || typeof d !== 'object') return json_({ ok: false, error: 'bad-json' });

  // حقل مخفي ضد الرسائل المزعجة: الإنسان لا يراه فيبقى فارغًا. نرد "نجاح" ولا نحفظ شيئًا.
  if (d.website) return json_({ ok: true });
  // إرسال أسرع من 3 ثوانٍ بعد فتح النافذة = برنامج آلي
  if (Number(d.elapsed) > 0 && Number(d.elapsed) < 3000) return json_({ ok: true });

  // ---- التحقق في الخادم ----
  const name = clean_(d.name, 60);
  const role = clean_(d.role, 20);
  const grade = role === 'طالب' ? clean_(d.grade, 20) : '';
  const ageRaw = clean_(d.age, 3);
  const question = clean_(d.question, 1000);
  const phone = phone_(d.phone);

  if (name.length < 2) return json_({ ok: false, error: 'name' });
  if (ROLES.indexOf(role) < 0) return json_({ ok: false, error: 'role' });
  if (grade && GRADES.indexOf(grade) < 0) return json_({ ok: false, error: 'grade' });
  if (ageRaw && !(/^\d{1,2}$/.test(ageRaw) && +ageRaw >= 5 && +ageRaw <= 99)) return json_({ ok: false, error: 'age' });
  if (!phone) return json_({ ok: false, error: 'phone' });
  if (question.length < 3) return json_({ ok: false, error: 'question' });

  // منع التكرار: نفس الهاتف ونفس السؤال خلال 10 دقائق = نفس الاستفسار (مثلًا بعد "إعادة المحاولة")
  const cache = CacheService.getScriptCache();
  const key = 'p_' + phone + '_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, question, Utilities.Charset.UTF_8));
  const dup = cache.get(key);
  if (dup) return json_({ ok: true, id: Number(dup) });

  // ---- الحفظ مع قفل حتى لا يتداخل استفساران في نفس اللحظة ----
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return json_({ ok: false, error: 'busy' });
  let id;
  try {
    const sh = ss_().getSheetByName(SHEET_INQ);
    if (!sh) return json_({ ok: false, error: 'setup' });
    const last = sh.getLastRow();
    const ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(r => Number(r[0]) || 0) : [];
    id = (ids.length ? Math.max.apply(null, ids) : 0) + 1;
    const row = [id, new Date(), safe_(name), role, grade, ageRaw ? Number(ageRaw) : '', phone, safe_(question), 'جديد', ''];
    sh.getRange(last + 1, 7).setNumberFormat('@'); // الهاتف نص
    sh.getRange(last + 1, 1, 1, row.length).setValues([row]);
    SpreadsheetApp.flush();                         // تأكيد الكتابة قبل الرد بالنجاح
  } finally {
    lock.releaseLock();
  }
  cache.put(key, String(id), 600);

  // ---- تنبيه بالبريد (فشل البريد لا يلغي الحفظ) ----
  try {
    // إن لم تضع بريدًا، يُرسل التنبيه إلى حساب Google صاحب السكربت (أنت)
    const to = /@/.test(TEACHER_EMAIL) ? TEACHER_EMAIL : Session.getEffectiveUser().getEmail();
    if (to) {
      MailApp.sendEmail({
        to: to,
        subject: 'بوصلة: استفسار جديد #' + id + ' من ' + name,
        body: [
          'استفسار جديد من وكيل المحادثة في موقع بوصلة',
          '',
          'الرقم: ' + id,
          'الاسم: ' + name,
          'الصفة: ' + role + (grade ? ' · ' + grade : ''),
          'العمر: ' + (ageRaw || 'لم يُذكر'),
          'الهاتف: ' + phone,
          '',
          'السؤال:',
          question,
          '',
          'افتح لوحة الاستفسارات للرد.'
        ].join('\n')
      });
    }
  } catch (err) { console.warn('mail failed: ' + err); }

  return json_({ ok: true, id: id });
}

/* ------------------------------------------------------------------
   أدوات مساعدة
   ------------------------------------------------------------------ */
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
// نص نظيف: بدون رموز تحكم، مقصوص إلى الحد الأقصى
function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}
// منع تنفيذ النص كمعادلة في الجدول: إن بدأ بـ = + - @ نضيف ' في البداية
function safe_(s) {
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}
// الهاتف: أرقام فقط، 05.. أو 0X.. (9-10 أرقام)، ويُقبل +972
function phone_(v) {
  let p = String(v == null ? '' : v).replace(/[\s\-().]/g, '');
  if (/^\+?972/.test(p)) p = '0' + p.replace(/^\+?972/, '');
  return /^0\d{8,9}$/.test(p) ? p : '';
}

/* ------------------------------------------------------------------
   15 مثالًا من محتوى موقعك (أسئلة عامة فقط؛ الأسئلة العلمية يحوّلها الوكيل للأستاذ) — راجعها وعدّلها في ورقة "الأجوبة"
   الأعمدة: السؤال | الكلمات المفتاحية (مفصولة بفواصل) | الإجابة | رابط الدرس
   الرابط النسبي c/app.html#lesson-... يفتح الدرس بعد تسجيل الدخول.
   ------------------------------------------------------------------ */
const EXAMPLES = [
  ['كيف أدخل إلى الموقع؟', 'دخول, تسجيل الدخول, اسم المستخدم, حساب, login',
   'الموقع مخصّص لطلاب الأستاذ صالح غرّة. اسم المستخدم وكلمة السر يعطيهما الأستاذ لكل طالب. اكتبهما في صفحة الدخول ثم اضغط «دخول».', 'index.html'],
  ['نسيت كلمة السر، ماذا أفعل؟', 'نسيت, كلمة السر, كلمة المرور, باسورد, password',
   'لا توجد استعادة تلقائية لكلمة السر. اطلب من الأستاذ صالح أن يعيّن لك كلمة سر جديدة، ثم ادخل بها.', ''],
  ['ماذا يتعلم طلاب الصف العاشر؟', 'عاشر, صف عاشر, مادة العاشر, هندسة تطبيقية, اردوينو',
   'في الصف العاشر: الهندسة التطبيقية (نظرية الكهرباء: الجهد، التيار، المقاومة، القدرة)، ومسار الإلكترونيكا يتعلّم الأردوينو: أوامر المخرج الرقمي pinMode و digitalWrite و delay، الـ LED، الحلقات والحساسات.', 'c/app.html#lesson-ard-1'],
  ['ماذا يتعلم طلاب الصف الحادي عشر؟', 'حادي عشر, صف حادي عشر, سي شارب, C#, برمجة',
   'في الصف الحادي عشر (إلكترونيكا) نتعلّم لغة البرمجة #C: المتغيرات، المدخلات والمخرجات، الجملة الشرطية if، الحلقات for و while، المصفوفات، الدوال (methods) والصفوف (classes).', 'c/app.html#lesson-csharp-variables'],
  ['ماذا يتعلم طلاب الصف الثاني عشر؟', 'ثاني عشر, مشروع التخرج, مشروع نهائي, كتاب المشروع, ספר פרויקט',
   'الصف الثاني عشر مخصّص لمشروع التخرج: مختبر المشاريع وموضوع التخصص، وكتابة كتاب المشروع (ספר פרויקט) قسمًا بعد قسم بحسب القالب الرسمي. في الموقع دليل لكل قسم مع شرائح.', 'c/app.html#lesson-g12-book'],
  ['هل يمكن استخدام ChatGPT أو الذكاء الاصطناعي في كتاب المشروع؟', 'ذكاء اصطناعي, ChatGPT, AI, جيميني, كتابة الكتاب',
   'لا. القاعدة الذهبية: الكتاب يُكتب بكلماتك أنت، بدون أي أداة ذكاء اصطناعي للنصوص أو الشرح أو الكود. في الفحص الشفوي (הגנה) سيسألك الفاحص عن كل جملة وسطر كود. أي استخدام استثنائي يكون بإذن المعلم ويوثَّق كاملًا.', 'c/app.html#lesson-g12-book'],
  ['كيف أتواصل مع الأستاذ صالح؟', 'تواصل, اتصال, رقم الأستاذ, رسالة, سؤال للأستاذ',
   'اضغط زر «أريد التواصل مع الأستاذ» في أعلى نافذة المساعد، واكتب سؤالك ورقم هاتفك. يصل طلبك إلى الأستاذ صالح ويتواصل معك.', ''],
  ['كيف أطبع الدرس أو أحفظه PDF؟', 'طباعة, PDF, حفظ الدرس, تنزيل, اطبع',
   'افتح الدرس بعد تسجيل الدخول، ثم اضغط زر PDF في أعلى قارئ الدروس. يُطبع الدرس مع شعار المدرسة، ويمكنك اختيار «حفظ بصيغة PDF» من نافذة الطباعة.', ''],
  ['كيف أعرض الدرس بملء الشاشة؟', 'ملء الشاشة, شاشة كاملة, عرض, عارض الشرائح, full screen',
   'في قارئ الدروس يوجد زر «ملء الشاشة»، ولعارض الشرائح زر ملء شاشة خاص به. يناسب ذلك العرض على جهاز العرض في الصف.', ''],
  ['هل يرى الأستاذ تقدّمي وعلاماتي؟', 'تقدم, علامة, علاماتي, نتيجة, يرى الأستاذ',
   'نعم. الدروس التي تنهيها ونتائج الاختبارات تُحفظ في حسابك وتصل إلى لوحة الأستاذ، فيتابع تقدّمك.', ''],
  ['كيف أثبّت الموقع على الهاتف كتطبيق؟', 'تثبيت, تطبيق, الشاشة الرئيسية, هاتف, ايفون, اندرويد',
   'في Chrome على Android: القائمة ⋮ ثم «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق». في Safari على iPhone: زر المشاركة ثم «إضافة إلى الشاشة الرئيسية». بعدها يفتح الموقع كتطبيق.', ''],
  ['أين أجد أسئلة البجروت والامتحانات السابقة؟', 'بجروت, بغروت, بچروت, امتحانات سابقة, bagrut',
   'في الموقع صفحة «كل البجروت في مكان واحد»: أسئلة في الكهرباء، الأنظمة الرقمية، C#، الأردوينو والأنظمة المدمجة، مع امتحانات سابقة وزر «إظهار الحل» لكل سؤال.', 'c/app.html#lesson-bagrut-all'],
  ['كيف تعمل الاختبارات في الموقع؟', 'اختبار, امتحان, كويز, علامة, quiz',
   'الاختبارات في الموقع اختيار من متعدد (مثل اختبار نظرية الكهرباء: 10 أسئلة). التصحيح تلقائي، وتصل العلامة إلى الأستاذ، ويمكنك بدء محاولة جديدة.', 'c/app.html#lesson-quiz-el'],
  ['هل يوجد قاموس مصطلحات بالعربية والعبرية والإنجليزية؟', 'قاموس, مصطلحات, ترجمة, عبري, מילון',
   'نعم. «قاموس المصطلحات · מילון מונחים · Glossary» في الموقع: ابحث بأي لغة، وصفِّ حسب المجال (أردوينو، الأنظمة الرقمية، البرمجة، الكهرباء، المختبر وغيرها).', 'c/app.html#lesson-glossary'],
  ['هل يعمل الموقع على الهاتف وبلغات أخرى؟', 'هاتف, موبايل, جوال, لغة, عبري, انجليزي, تطبيق',
   'نعم. الموقع يعمل على الحاسوب والهاتف في متصفح حديث (Chrome أو Safari)، وواجهته بثلاث لغات: عربي، עברית، English من أزرار ع / עב / EN. يمكن أيضًا إضافته إلى الشاشة الرئيسية للهاتف.', '']
];
