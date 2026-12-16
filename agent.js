/* =====================================================================
   بوصلة · وكيل المحادثة (مساعد الأستاذ صالح الآلي)
   ---------------------------------------------------------------------
   - ملف مستقل: يضيف زرًا عائمًا ونافذة محادثة دون تغيير أي محتوى قائم.
   - لا يحتوي على أي بريد إلكتروني أو كلمة مرور أو بيانات استفسارات.
   - يقرأ "بنك الأجوبة" من السكربت العام (doGet) ويرسل الاستفسار (doPost).
   - لا يخترع إجابة أبدًا: يعرض فقط ما هو مكتوب في ورقة "الأجوبة".
   ===================================================================== */
(() => {
  'use strict';

  /* ------------------------------------------------------------------
     1) الإعدادات: الرابطان الوحيدان اللذان تغيّرهما بعد النشر
     ------------------------------------------------------------------ */
  // رابط نشر السكربت العام (Web app URL) وينتهي بـ /exec
  const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw5VmSJL5UkOwVYV9vhcusaA13sZSqbGe_juEEQqabJ2NC1WX5JYjw3_lMK7eRpqlzXwg/exec';
  // رابط نشر لوحة الاستفسارات (Web app URL) وينتهي بـ /exec — محمي بحسابك في Google
  const PANEL_URL = 'https://script.google.com/macros/s/AKfycbyQH83ZW0PSwAOw8CSGLHeW5EsxrI2L-1HrSWVfR3P74DElu9bHGyxVpx61wb6tuNw66A/exec';

  // يقبل رابط حساب Gmail العادي ورابط حساب Google Workspace (…/a/macros/<domain>/s/…)
  const configured = u => /^https:\/\/script\.google\.com\/(macros|a\/macros\/[\w.-]+)\/s\/[\w-]+\/exec$/.test(u);

  /* ------------------------------------------------------------------
     2) صورة الوكيل: رسم SVG أصلي لشخص ودود داخل دائرة (ألوان الموقع)
     ------------------------------------------------------------------ */
  const AGENT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <circle cx="32" cy="32" r="31" fill="#ff7a1a"/>
  <circle cx="32" cy="32" r="27" fill="#fff4ea"/>
  <clipPath id="c"><circle cx="32" cy="32" r="27"/></clipPath>
  <g clip-path="url(#c)">
    <path d="M10 64c1-13 10-20 22-20s21 7 22 20z" fill="#0b2341"/>
    <path d="M27 44l5 7 5-7z" fill="#fff"/>
    <rect x="28" y="36" width="8" height="9" rx="3" fill="#f2c29b"/>
  </g>
  <ellipse cx="32" cy="27" rx="12" ry="13" fill="#f6cfa8"/>
  <path d="M19.5 26c-1-9 5-14 12.5-14s13.5 5 12.5 14c-2-5-6-7-12.5-7s-10.5 2-12.5 7z" fill="#123663"/>
  <circle cx="27" cy="27" r="1.9" fill="#0b2341"/>
  <circle cx="37" cy="27" r="1.9" fill="#0b2341"/>
  <circle cx="24" cy="32" r="2" fill="#ff7a1a" opacity=".35"/>
  <circle cx="40" cy="32" r="2" fill="#ff7a1a" opacity=".35"/>
  <path d="M27 33q5 5 10 0" fill="none" stroke="#0b2341" stroke-width="2" stroke-linecap="round"/>
</svg>`;
  // المتغير المطلوب: الصورة كـ data URI تُستعمل في الزر وأعلى النافذة وبجانب رسائل الوكيل
  const AGENT_IMAGE = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(AGENT_SVG);

  /* ------------------------------------------------------------------
     3) التنسيق (CSS) — بادئة ba- حتى لا يتعارض مع تنسيق الموقع
     ------------------------------------------------------------------ */
  const CSS = `
.ba-fab{position:fixed;bottom:18px;left:18px;z-index:9990;width:64px;height:64px;border-radius:50%;border:3px solid #fff;padding:0;background:#ff7a1a;cursor:pointer;box-shadow:0 8px 24px rgb(0 0 0 / .35);transition:transform .15s}
.ba-fab:hover{transform:scale(1.06)}
.ba-fab img{width:100%;height:100%;display:block;border-radius:50%}
.ba-fab-tip{position:absolute;bottom:70px;left:0;white-space:nowrap;background:#fff;color:#0b2341;font:700 13px/1.4 "Cairo",system-ui,sans-serif;padding:6px 10px;border-radius:10px;box-shadow:0 4px 14px rgb(0 0 0 / .25)}
.ba-win{position:fixed;bottom:94px;left:18px;z-index:9991;width:min(380px,calc(100vw - 36px));height:min(600px,calc(100vh - 120px));display:flex;flex-direction:column;background:#f4f7fb;color:#0b2341;border-radius:20px;overflow:hidden;box-shadow:0 24px 60px rgb(0 0 0 / .4);border-top:6px solid #ff7a1a;font:15px/1.6 "Cairo","Heebo",system-ui,Tahoma,sans-serif;direction:rtl;text-align:start}
.ba-win *{box-sizing:border-box}
.ba-head{display:flex;align-items:center;gap:10px;padding:10px 12px;background:#0b2341;color:#fff}
.ba-head img{width:44px;height:44px;border-radius:50%;background:#fff}
.ba-head b{display:block;font-size:16px;line-height:1.2}
.ba-head small{display:block;color:#ffc58a;font-size:12px}
.ba-x{margin-inline-start:auto;width:38px;height:38px;border-radius:50%;border:0;background:rgb(255 255 255 / .12);color:#fff;font:700 20px/1 system-ui;cursor:pointer}
.ba-contact{margin:0;border:0;border-bottom:1px solid #dfe6f0;background:#fff;color:#0b2341;font:inherit;font-weight:700;font-size:14px;min-height:40px;cursor:pointer}
.ba-contact:hover{background:#fff4ea}
.ba-log{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;scroll-behavior:smooth}
.ba-row{display:flex;gap:8px;align-items:flex-end;max-width:92%}
.ba-row img{width:30px;height:30px;border-radius:50%;flex:none;background:#fff}
.ba-bot{align-self:flex-start}
.ba-me{align-self:flex-end}
.ba-msg{padding:8px 12px;border-radius:16px;white-space:pre-wrap;word-break:break-word;unicode-bidi:plaintext}
.ba-bot .ba-msg{background:#fff;border:1px solid #dfe6f0;border-bottom-right-radius:4px}
.ba-me .ba-msg{background:#0b2341;color:#fff;border-bottom-left-radius:4px}
.ba-msg a{color:#c25200;font-weight:700}
.ba-msg.ba-err{border-color:#d10f58;color:#a00c45}
.ba-msg.ba-ok{border-color:#1f7a46;color:#16613a}
.ba-sum{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;margin-top:4px}
.ba-sum dt{font-weight:700}.ba-sum dd{margin:0}
.ba-btns{display:flex;flex-wrap:wrap;gap:6px;padding-inline-start:38px}
.ba-btn{min-height:40px;padding:4px 14px;border-radius:99px;border:2px solid #ff7a1a;background:#fff;color:#0b2341;font:inherit;font-weight:700;cursor:pointer}
.ba-btn:hover{background:#fff4ea}
.ba-btn.ba-main{background:#ff7a1a;color:#0b2341;box-shadow:0 3px 0 #c25200}
.ba-btn[disabled]{opacity:.5;cursor:default}
.ba-in{display:flex;gap:6px;padding:10px;background:#fff;border-top:1px solid #dfe6f0}
.ba-in input{flex:1;min-width:0;min-height:44px;border:2px solid #cfd9e6;border-radius:12px;padding:0 12px;font:inherit;color:#0b2341;background:#f7f9fc}
.ba-in input:focus{outline:none;border-color:#ff7a1a;background:#fff}
.ba-in input:disabled{background:#eef2f7}
.ba-send{min-width:64px;min-height:44px;border:0;border-radius:12px;background:#ff7a1a;color:#0b2341;font:inherit;font-weight:900;cursor:pointer;box-shadow:0 3px 0 #c25200}
.ba-send:disabled{opacity:.5;cursor:default}
.ba-hp{position:absolute!important;left:-9999px!important;width:1px;height:1px;opacity:0}
.ba-typing{display:inline-flex;gap:4px}.ba-typing i{width:6px;height:6px;border-radius:50%;background:#9aa9bd;animation:ba-b 1s infinite}
.ba-typing i:nth-child(2){animation-delay:.15s}.ba-typing i:nth-child(3){animation-delay:.3s}
@keyframes ba-b{0%,80%,100%{opacity:.3}40%{opacity:1}}
.ba-win :focus-visible,.ba-fab:focus-visible{outline:3px solid #ff7a1a;outline-offset:2px}
.ba-inq{position:fixed;bottom:92px;left:18px;z-index:9989;display:inline-flex;align-items:center;min-height:38px;padding:4px 14px;border-radius:99px;background:#0b2341;color:#fff;border:2px solid #ff7a1a;font:700 14px/1.2 "Cairo",system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 18px rgb(0 0 0 / .3)}
.ba-inq:hover{background:#123663}
.ba-teacher{font-size:12px;color:#4b5e78;text-decoration:underline;text-underline-offset:3px}
.ba-teacher:hover{color:#c25200}
@media (max-width:520px){
  .ba-win{left:0;right:0;bottom:0;width:100vw;height:100%;max-height:100dvh;border-radius:0}
  .ba-fab{bottom:14px;left:14px;width:58px;height:58px}
  .ba-inq{bottom:82px;left:14px}
  body{padding-bottom:88px}
}
@media (prefers-reduced-motion:reduce){.ba-fab,.ba-log{transition:none;scroll-behavior:auto}.ba-typing i{animation:none}}
[hidden]{display:none!important}`;

  /* ------------------------------------------------------------------
     4) أدوات صغيرة
     ------------------------------------------------------------------ */
  // إنشاء عنصر: النصوص تُضاف دائمًا كـ textContent (لا يُنفَّذ أي HTML)
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const BASE = (document.currentScript && new URL('./', document.currentScript.src).href) || new URL('./', location.href).href;

  // رابط الدرس آمن فقط إن كان https أو مسارًا داخل الموقع (مثل c/app.html#lesson-el-1)
  const safeLink = raw => {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^https:\/\//i.test(s)) return s;
    if (/^[\w\-./]+(#[\w\-]+)?$/.test(s) && !s.includes('..')) return new URL(s, BASE).href;
    return '';
  };

  /* ------------------------------------------------------------------
     5) البحث في بنك الأجوبة (توحيد الحروف + حذف التشكيل و"ال")
     ------------------------------------------------------------------ */
  const STOP = new Set(['ما','ماذا','ماهو','ماهي','كيف','هل','في','من','على','عن','الي','الى','او','و','هو','هي','انا','انت','اين','متى','لماذا','لم','لا','مع','هذا','هذه','ذلك','التي','الذي','كان','يكون','عندي','لدي','اريد','ممكن','يمكن','اذا','ان','بعد','قبل','كل','اي','شو','ليش','وين','بدي','عشان','the','a','an','is','how','what','to','of','in','i','do','can','my','me','you','where','when','why','are',
    'מה','איך','של','את','על','זה','יש','אני','האם','מתי','למה','איפה','אפשר','לי','אתה','הוא','היא','עם','או','גם','רוצה']);
  // توحيد النص: أ/إ/آ=ا، ة=ه، ى=ي، حذف التشكيل والتطويل وعلامات الترقيم
  const norm = s => String(s || '').toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}#+]+/gu, ' ').trim();
  // حذف "ال" التعريف (ومعها و/ب/ف/ك/ل الملتصقة) من بداية الكلمة
  const stem = w => {
    let x = w;
    if (x.length > 4 && /^(وال|بال|فال|كال)/.test(x)) x = x.slice(3);
    else if (x.length > 3 && x.startsWith('لل')) x = x.slice(2);
    else if (x.length > 3 && x.startsWith('ال')) x = x.slice(2);
    return x;
  };
  const toks = s => norm(s).split(' ').map(stem).filter(w => w && !STOP.has(w) && (w.length > 1 || /\d/.test(w)));
  // تطابق كلمتين: متساويتان، أو إحداهما بداية للأخرى (4 أحرف على الأقل) مثل متغير/متغيرات
  const same = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));

  // الأسئلة العلمية (شرح مادة، حساب، كود، توصيل…) لا يجيب عنها الوكيل: تُحوَّل للأستاذ مباشرة.
  // الكلمات مكتوبة بعد التوحيد وحذف "ال" (مثل: مقاومه لا المقاومة).
  const SCI = ['قانون','اوم','تيار','جهد','فولت','امبير','واط','قدره','طاقه','مقاومه','مقاومات','مكثف','ترانزستور','ديود','دايود','ثنائي','بوابه','بوابات','منطقي','منطقيه','دائره','داره','توالي','توازي','دارات','احسب','معادله','مساله','تمرين','حل','اشرح','فرق','كود','برمج','متغير','مصفوفه','حلقه','داله','شرط','شرطيه','خوارزميه','اوصل','توصيل','اسلاك','محرك','سيرفو','حساس','مستشعر','ليد','led','pwm','arduino','esp32','c#','if','for','while','int','string','pinmode','digitalwrite','analogread','analogwrite','serial','delay','servo','sensor','voltage','current','resistor','ohm','code','binary','loop','array','blink','resistance','capacitor','transistor','diode','circuit','series','parallel','calculate','equation','exercise','variable','function','motor','formula',
    'חוק','אום','זרם','מתח','התנגדות','נגד','נגדים','קבל','טרנזיסטור','דיודה','מעגל','טורי','מקבילי','חשב','חישוב','נוסחה','תרגיל','קוד','משתנה','לולאה','מערך','פונקציה','חיישן','מנוע','סרוו','שער','לוגי','בינארי','הסבר','תסביר'];
  const isScience = text => {
    if (/\d+(\.\d+)?\s*(v|ma|a|w|ω|ohm|kω|k|mf|uf|µf|hz)\b/i.test(text) || /[=+*/^]\s*\d/.test(text)) return true; // أرقام بوحدات أو عمليات حسابية
    return toks(text).some(w => SCI.some(k => w === k || (k.length >= 4 && w.startsWith(k)) || (/[\u0590-\u05FF]/.test(k) && k.length >= 3 && w.includes(k))));
  };

  let BANK = [];             // [{q, a, l, qt:[], kw:[[...tokens]]}]
  let bankState = 'idle';    // idle | loading | ok | fail
  const prep = r => ({
    q: String(r.q || '').trim(), a: String(r.a || '').trim(), l: safeLink(r.l),
    qt: toks(r.q),
    kw: String(r.k || '').split(/[,،;\n]+/).map(toks).filter(k => k.length)
  });
  const loadBank = async () => {
    if (bankState === 'ok' || bankState === 'loading') return;
    if (!configured(SCRIPT_URL)) { bankState = 'fail'; return; }
    bankState = 'loading';
    try {
      const r = await fetch(SCRIPT_URL + '?action=answers', { cache: 'no-store' });
      const j = await r.json();
      if (!j || !j.ok || !Array.isArray(j.answers)) throw new Error('bad');
      BANK = j.answers.map(prep).filter(x => x.q && x.a);
      bankState = 'ok';
    } catch { bankState = 'fail'; }
  };

  // درجة التشابه بين السؤال وكل إجابة (من 0 إلى 1)
  const score = (qTok, qNorm, e) => {
    if (!qTok.length) return 0;
    if (norm(e.q) === qNorm) return 1;
    const pool = e.qt.concat(...e.kw);
    const cov = qTok.filter(t => pool.some(p => same(t, p))).length / qTok.length;      // كم من كلمات السؤال موجود في الإجابة
    const kwHit = e.kw.some(k => k.every(kt => qTok.some(t => same(t, kt))));            // كلمة مفتاحية كاملة موجودة في السؤال
    const back = e.qt.length ? e.qt.filter(p => qTok.some(t => same(t, p))).length / e.qt.length : 0; // كم من سؤال البنك موجود
    return Math.min(1, cov * 0.5 + (kwHit ? 0.3 : 0) + back * 0.2);
  };
  const STRONG = 0.7, MEDIUM = 0.3;
  const search = text => {
    const qTok = toks(text), qNorm = norm(text);
    const hits = BANK.map(e => ({ e, s: score(qTok, qNorm, e) })).filter(x => x.s >= MEDIUM).sort((a, b) => b.s - a.s);
    // تطابق قوي فقط إن كان واضحًا: سؤال من كلمة واحدة أو نتيجتان متقاربتان = نعرض الخيارات بدل التخمين
    const clear = hits.length === 1 || (hits.length > 1 && qTok.length > 1 && hits[1].s < hits[0].s - 0.1);
    hits.strong = hits.length > 0 && hits[0].s >= STRONG && clear;
    return hits;
  };

  /* ------------------------------------------------------------------
     5ب) اللغات: يتبع الوكيل لغة الموقع (ع / עב / EN) ويتبدّل فورًا عند تغييرها
     ------------------------------------------------------------------ */
  const TX = {
    ar: {
      fab: 'افتح محادثة مساعد الأستاذ صالح', win: 'مساعد الأستاذ صالح الآلي', title: 'مساعد الأستاذ صالح',
      sub: 'مساعد آلي للأسئلة العامة · الأسئلة العلمية تُحوَّل للأستاذ', close: 'إغلاق', input: 'اكتب ردّك', send: 'إرسال',
      inq: 'الاستفسارات', contact: 'أريد التواصل مع الأستاذ',
      vName: 'اكتب اسمًا من 2 إلى 60 حرفًا.', vQ: 'اكتب سؤالك بكلمات أكثر قليلًا.', vQlong: 'السؤال طويل جدًا (الحد 1000 حرف).',
      vAge: 'اكتب العمر بالأرقام (مثل 16) أو اضغط «تخطي».', vPhone: 'اكتب رقم هاتف صحيحًا، مثل 05XXXXXXXX.',
      hello: 'مرحبًا، أنا مساعد الأستاذ صالح الآلي 👋 ما اسمك؟', phName: 'اكتب اسمك', who: 'عرّفني بنفسك', grade: 'في أي صف أنت؟',
      age: 'كم عمرك؟ (يمكنك التخطي)', skip: 'تخطي', phAge: 'العمر بالأرقام',
      privacy: 'تُستخدم بياناتك للرد عليك فقط. إن كان عمرك أقل من 18، فاستأذن ولي أمرك أو اكتب رقمه.', phone: 'ما رقم هاتفك؟',
      open: 'افتح الدرس', helped: 'هل أفادتك؟', yesHelped: 'نعم، أفادتني', no: 'لا', ask: 'ما سؤالك؟', phQ: 'اكتب سؤالك',
      sci: 'هذا سؤال علمي، والأستاذ صالح هو من يجيب عن الأسئلة العلمية بنفسه. سأحوّل سؤالك إليه.',
      mean: 'هل تقصد أحد هذه الأسئلة؟', none: 'لا شيء منها', fwd: 'سأحوّل سؤالك إلى الأستاذ صالح.',
      kName: 'الاسم', kRole: 'الصفة', kGrade: 'الصف', kAge: 'العمر', kPhone: 'الهاتف', kQ: 'السؤال', noAge: 'لم يُذكر', kRoleGrade: 'الصفة والصف',
      editWhat: 'ماذا تريد أن تعدّل؟', reName: 'اكتب اسمك من جديد:', reQ: 'اكتب سؤالك من جديد:', summary: 'هذا ملخص طلبك:', edit: 'تعديل',
      sending: 'جارٍ الإرسال…', ok: 'تم استلام سؤالك بنجاح ✔ سيتواصل معك الأستاذ صالح قريبًا.', okId: 'رقم الاستفسار: ',
      notConf: 'الإرسال غير مفعّل بعد في الموقع. إجاباتك محفوظة في هذه النافذة.', fail: 'لم يتم الإرسال. تحقّق من الإنترنت. إجاباتك محفوظة.', retry: 'إعادة المحاولة',
      glad: 'سعيد أنني ساعدتك! هل لديك سؤال آخر؟', yesMore: 'نعم، سؤال آخر', noThanks: 'لا، شكرًا', yes: 'نعم', more: 'هل لديك سؤال آخر؟',
      bye1: n => 'بالتوفيق يا ' + n + '! إن احتجت الأستاذ اضغط «أريد التواصل مع الأستاذ».', bye2: n => 'بالتوفيق يا ' + n + '!',
      direct: 'ما سؤالك أو رسالتك للأستاذ صالح؟',
      roles: { 'طالب': 'طالب', 'ولي أمر': 'ولي أمر', 'غير ذلك': 'غير ذلك' }, grades: { 'عاشر': 'عاشر', 'حادي عشر': 'حادي عشر', 'ثاني عشر': 'ثاني عشر' }
    },
    he: {
      fab: 'פתיחת צ׳אט עם העוזר של המורה סאלח', win: 'העוזר האוטומטי של המורה סאלח', title: 'העוזר של המורה סאלח',
      sub: 'עוזר אוטומטי לשאלות כלליות · שאלות מקצועיות מועברות למורה', close: 'סגירה', input: 'כתבו תשובה', send: 'שליחה',
      inq: 'פניות', contact: 'אני רוצה לפנות למורה',
      vName: 'כתבו שם באורך 2 עד 60 תווים.', vQ: 'כתבו את השאלה במעט יותר מילים.', vQlong: 'השאלה ארוכה מדי (עד 1000 תווים).',
      vAge: 'כתבו גיל במספרים (למשל 16) או לחצו «דילוג».', vPhone: 'כתבו מספר טלפון תקין, למשל 05XXXXXXXX.',
      hello: 'שלום, אני העוזר האוטומטי של המורה סאלח 👋 איך קוראים לך?', phName: 'כתבו את שמכם', who: 'ספרו לי מי אתם', grade: 'באיזו כיתה את/ה?',
      age: 'בן/בת כמה את/ה? (אפשר לדלג)', skip: 'דילוג', phAge: 'גיל במספרים',
      privacy: 'הפרטים שלכם משמשים רק כדי לחזור אליכם. אם אתם מתחת לגיל 18, בקשו רשות מהורה או כתבו את המספר שלו.', phone: 'מה מספר הטלפון שלך?',
      open: 'לפתיחת השיעור', helped: 'זה עזר לך?', yesHelped: 'כן, זה עזר', no: 'לא', ask: 'מה השאלה שלך?', phQ: 'כתבו את השאלה',
      sci: 'זו שאלה מקצועית, והמורה סאלח עונה על שאלות מקצועיות בעצמו. אעביר אליו את השאלה.',
      mean: 'האם התכוונת לאחת מהשאלות האלה?', none: 'אף אחת מהן', fwd: 'אעביר את השאלה שלך למורה סאלח.',
      kName: 'שם', kRole: 'תפקיד', kGrade: 'כיתה', kAge: 'גיל', kPhone: 'טלפון', kQ: 'שאלה', noAge: 'לא צוין', kRoleGrade: 'תפקיד וכיתה',
      editWhat: 'מה תרצו לשנות?', reName: 'כתבו שוב את שמכם:', reQ: 'כתבו שוב את השאלה:', summary: 'זה סיכום הפנייה שלך:', edit: 'עריכה',
      sending: 'שולח…', ok: 'השאלה התקבלה בהצלחה ✔ המורה סאלח יחזור אליך בקרוב.', okId: 'מספר פנייה: ',
      notConf: 'השליחה עדיין לא הופעלה באתר. התשובות שלך שמורות בחלון הזה.', fail: 'השליחה נכשלה. בדקו את האינטרנט. התשובות שלכם שמורות.', retry: 'ניסיון חוזר',
      glad: 'שמח שעזרתי! יש לך שאלה נוספת?', yesMore: 'כן, שאלה נוספת', noThanks: 'לא, תודה', yes: 'כן', more: 'יש לך שאלה נוספת?',
      bye1: n => 'בהצלחה, ' + n + '! אם צריך את המורה, לחצו «אני רוצה לפנות למורה».', bye2: n => 'בהצלחה, ' + n + '!',
      direct: 'מה השאלה או ההודעה שלך למורה סאלח?',
      roles: { 'طالب': 'תלמיד/ה', 'ولي أمر': 'הורה', 'غير ذلك': 'אחר' }, grades: { 'عاشر': 'י׳', 'حادي عشر': 'י״א', 'ثاني عشر': 'י״ב' }
    },
    en: {
      fab: "Open chat with Mr. Saleh's assistant", win: "Mr. Saleh's automatic assistant", title: "Mr. Saleh's assistant",
      sub: 'Automatic help for general questions · subject questions go to the teacher', close: 'Close', input: 'Type your reply', send: 'Send',
      inq: 'Inquiries', contact: 'I want to contact the teacher',
      vName: 'Type a name of 2 to 60 characters.', vQ: 'Please write your question in a few more words.', vQlong: 'The question is too long (max 1000 characters).',
      vAge: 'Type your age in digits (e.g. 16) or press "Skip".', vPhone: 'Type a valid phone number, e.g. 05XXXXXXXX.',
      hello: "Hi, I'm Mr. Saleh's automatic assistant 👋 What's your name?", phName: 'Your name', who: 'Tell me who you are', grade: 'Which grade are you in?',
      age: 'How old are you? (you can skip)', skip: 'Skip', phAge: 'Age in digits',
      privacy: "Your details are used only to reply to you. If you are under 18, ask a parent's permission or write their number.", phone: "What's your phone number?",
      open: 'Open the lesson', helped: 'Did this help?', yesHelped: 'Yes, it helped', no: 'No', ask: "What's your question?", phQ: 'Type your question',
      sci: 'This is a subject question, and Mr. Saleh answers subject questions himself. I will forward your question to him.',
      mean: 'Did you mean one of these questions?', none: 'None of these', fwd: 'I will forward your question to Mr. Saleh.',
      kName: 'Name', kRole: 'Role', kGrade: 'Grade', kAge: 'Age', kPhone: 'Phone', kQ: 'Question', noAge: 'Not given', kRoleGrade: 'Role and grade',
      editWhat: 'What would you like to change?', reName: 'Type your name again:', reQ: 'Type your question again:', summary: 'Here is a summary of your request:', edit: 'Edit',
      sending: 'Sending…', ok: 'Your question was received ✔ Mr. Saleh will contact you soon.', okId: 'Inquiry number: ',
      notConf: 'Sending is not enabled on the site yet. Your answers are kept in this window.', fail: 'Sending failed. Check your internet. Your answers are kept.', retry: 'Try again',
      glad: 'Glad I could help! Do you have another question?', yesMore: 'Yes, another question', noThanks: 'No, thanks', yes: 'Yes', more: 'Do you have another question?',
      bye1: n => 'Good luck, ' + n + '! If you need the teacher, press "I want to contact the teacher".', bye2: n => 'Good luck, ' + n + '!',
      direct: 'What is your question or message for Mr. Saleh?',
      roles: { 'طالب': 'Student', 'ولي أمر': 'Parent', 'غير ذلك': 'Other' }, grades: { 'عاشر': 'Grade 10', 'حادي عشر': 'Grade 11', 'ثاني عشر': 'Grade 12' }
    }
  };
  // لغة الموقع: من وسم html (يغيّره زر اللغة في الموقع)، ثم من الإعداد المحفوظ
  const siteLang = () => {
    const l = (document.documentElement.lang || '').slice(0, 2);
    if (TX[l]) return l;
    try { const v = JSON.parse(localStorage.getItem('bousla-lang')); if (TX[v]) return v; } catch {}
    return 'ar';
  };
  let LANG = siteLang();
  const t = (k, ...a) => { const v = TX[LANG][k] ?? TX.ar[k]; return typeof v === 'function' ? v(...a) : v; };
  const roleL = v => (TX[LANG].roles[v] || v), gradeL = v => (TX[LANG].grades[v] || v);

  /* ------------------------------------------------------------------
     6) بناء الواجهة
     ------------------------------------------------------------------ */
  const style = el('style'); style.textContent = CSS; document.head.appendChild(style);

  const fab = el('button', 'ba-fab');
  fab.type = 'button'; fab.setAttribute('aria-label', t('fab')); fab.setAttribute('aria-expanded', 'false');
  const fabImg = el('img'); fabImg.src = AGENT_IMAGE; fabImg.alt = ''; fab.appendChild(fabImg);

  let inqLink = null;
  const win = el('section', 'ba-win'); win.hidden = true; win.dir = LANG === 'en' ? 'ltr' : 'rtl'; win.lang = LANG;
  win.setAttribute('role', 'dialog'); win.setAttribute('aria-label', t('win'));
  const head = el('div', 'ba-head');
  const headImg = el('img'); headImg.src = AGENT_IMAGE; headImg.alt = '';
  const ttl = el('div'); const ttlB = el('b', '', t('title')), ttlS = el('small', '', t('sub')); ttl.append(ttlB, ttlS);
  const xBtn = el('button', 'ba-x', '×'); xBtn.type = 'button'; xBtn.setAttribute('aria-label', t('close'));
  head.append(headImg, ttl, xBtn);
  const contactBtn = el('button', 'ba-contact', t('contact')); contactBtn.type = 'button'; // زر دائم
  const log = el('div', 'ba-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite');
  const form = el('form', 'ba-in'); form.noValidate = true;
  const inp = el('input'); inp.type = 'text'; inp.autocomplete = 'off'; inp.setAttribute('aria-label', t('input')); inp.disabled = true;
  const hp = el('input', 'ba-hp'); hp.type = 'text'; hp.name = 'website'; hp.tabIndex = -1; hp.autocomplete = 'off'; hp.setAttribute('aria-hidden', 'true'); // حقل مخفي ضد الرسائل المزعجة
  const send = el('button', 'ba-send', t('send')); send.type = 'submit'; send.disabled = true;
  form.append(inp, hp, send);
  win.append(head, contactBtn, log, form);
  document.body.append(fab, win);

  // رابط "دخول الأستاذ" الصغير أسفل الموقع (موجود في index.html بالمعرّف ba-teacher)
  const tLink = document.getElementById('ba-teacher');
  if (tLink) { if (configured(PANEL_URL)) tLink.href = PANEL_URL; else tLink.hidden = true; }

  // داخل الموقع المحمي: زر «الاستفسارات» يظهر للأستاذ (المدير) فقط ويفتح اللوحة.
  // اللوحة نفسها محمية بحساب Google، فالزر مجرد اختصار.
  if (configured(PANEL_URL) && /\/c\//.test(location.pathname)) {
    let tries = 0;
    const t = setInterval(() => {
      const me = window.BOUSLA && window.BOUSLA.me;
      if (me && me.is_admin) {
        clearInterval(t);
        const a = el('a', 'ba-inq', t('inq')); inqLink = a; a.href = PANEL_URL; a.target = '_blank'; a.rel = 'noopener';
        document.body.appendChild(a);
      } else if (me || ++tries > 60) clearInterval(t);
    }, 500);
  }

  // تبديل لغة الوكيل فورًا عند تغيير لغة الموقع: تُعاد المحادثة باللغة الجديدة (الاسم والدور يبقيان محفوظين)
  const applyLang = () => {
    const l = siteLang(); if (l === LANG) return; LANG = l;
    win.dir = l === 'en' ? 'ltr' : 'rtl'; win.lang = l;
    fab.setAttribute('aria-label', t('fab')); win.setAttribute('aria-label', t('win'));
    ttlB.textContent = t('title'); ttlS.textContent = t('sub'); xBtn.setAttribute('aria-label', t('close'));
    contactBtn.textContent = t('contact'); inp.setAttribute('aria-label', t('input')); send.textContent = t('send');
    if (inqLink) inqLink.textContent = t('inq');
    if (started) { log.textContent = ''; run(mainFlow); }
  };
  new MutationObserver(applyLang).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  window.addEventListener('storage', e => { if (e.key === 'bousla-lang') applyLang(); });

  /* ------------------------------------------------------------------
     7) عرض الرسائل والأزرار
     ------------------------------------------------------------------ */
  const scroll = () => { log.scrollTop = log.scrollHeight; };
  const botRow = () => { const r = el('div', 'ba-row ba-bot'); const i = el('img'); i.src = AGENT_IMAGE; i.alt = ''; r.appendChild(i); return r; };
  // رسالة من الوكيل (مع صورته بجانبها). node اختياري: رابط أو ملخص
  const bot = async (text, opt = {}) => {
    const my = flowId; // إن بدأ مسار جديد (زر التواصل) يتوقف المسار القديم هنا
    const typing = botRow(); const tb = el('div', 'ba-msg'); const dots = el('span', 'ba-typing'); dots.append(el('i'), el('i'), el('i')); tb.appendChild(dots);
    typing.appendChild(tb); log.appendChild(typing); scroll();
    await sleep(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350);
    typing.remove();
    if (my !== flowId) throw new Error('stale');
    const r = botRow(); const m = el('div', 'ba-msg' + (opt.cls ? ' ' + opt.cls : ''), text);
    if (opt.node) m.appendChild(opt.node);
    r.appendChild(m); log.appendChild(r); scroll();
    return m;
  };
  const me = text => { const r = el('div', 'ba-row ba-me'); r.appendChild(el('div', 'ba-msg', text)); log.appendChild(r); scroll(); };
  // أزرار اختيار: تعيد Promise بقيمة الزر الذي ضُغط، وتُعطَّل بعد الاختيار
  let activeBtns = null;
  const choose = items => new Promise(res => {
    const box = el('div', 'ba-btns'); activeBtns = box;
    items.forEach(it => {
      const b = el('button', 'ba-btn' + (it.main ? ' ba-main' : ''), it.label); b.type = 'button';
      b.addEventListener('click', () => { box.querySelectorAll('button').forEach(x => x.disabled = true); activeBtns = null; if (!it.silent) me(it.label); res(it.value); });
      box.appendChild(b);
    });
    log.appendChild(box); scroll();
    const f = box.querySelector('button'); if (f) f.focus({ preventScroll: true });
  });
  // انتظار نص من المستخدم مع تحقق (validate تعيد رسالة خطأ أو '')
  let waitText = null;
  const ask = (placeholder, validate, type = 'text') => new Promise(res => {
    inp.type = type === 'tel' ? 'tel' : 'text'; inp.inputMode = type === 'tel' ? 'tel' : (type === 'num' ? 'numeric' : 'text');
    inp.dir = type === 'tel' || type === 'num' ? 'ltr' : 'auto';
    inp.placeholder = placeholder; inp.disabled = false; send.disabled = false; inp.value = ''; inp.focus({ preventScroll: true });
    waitText = { res, validate };
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!waitText) return;
    const v = inp.value.trim(); if (!v) return;
    const err = waitText.validate ? waitText.validate(v) : '';
    me(v); inp.value = '';
    if (err) { await bot(err, { cls: 'ba-err' }); inp.focus(); return; }
    const w = waitText; waitText = null; inp.disabled = true; send.disabled = true; inp.placeholder = '';
    w.res(v);
  });
  const stopInput = () => { waitText = null; inp.disabled = true; send.disabled = true; inp.placeholder = ''; if (activeBtns) { activeBtns.querySelectorAll('button').forEach(x => x.disabled = true); activeBtns = null; } };

  /* ------------------------------------------------------------------
     8) التحقق من المدخلات (يتكرر في الخادم أيضًا)
     ------------------------------------------------------------------ */
  const vName = v => (v.length < 2 || v.length > 60) ? t('vName') : '';
  const vQ = v => (v.length < 3) ? t('vQ') : (v.length > 1000 ? t('vQlong') : '');
  const vAge = v => /^\d{1,2}$/.test(v) && +v >= 5 && +v <= 99 ? '' : t('vAge');
  // الهاتف: رقم إسرائيلي محلي يبدأ بـ 0 (9 أو 10 أرقام) أو بصيغة +972
  const cleanPhone = v => { let d = v.replace(/[\s\-().]/g, ''); if (/^\+?972/.test(d)) d = '0' + d.replace(/^\+?972/, ''); return d; };
  const vPhone = v => /^0\d{8,9}$/.test(cleanPhone(v)) ? '' : t('vPhone');

  /* ------------------------------------------------------------------
     9) سير المحادثة (سؤال واحد في كل مرة)
     ------------------------------------------------------------------ */
  // القيم المحفوظة في الجدول عربية دائمًا (يتحقق منها الخادم)، والنص الظاهر بلغة الموقع
  const ROLES = () => ['طالب', 'ولي أمر', 'غير ذلك'].map(v => ({ label: roleL(v), value: v }));
  const GRADES = () => ['عاشر', 'حادي عشر', 'ثاني عشر'].map(v => ({ label: gradeL(v), value: v }));
  const S = { name: '', role: '', grade: '', age: '', phone: '', question: '' }; // الإجابات محفوظة هنا حتى بعد فشل الإرسال
  let openedAt = 0, flowId = 0, started = false;

  const askName = async () => { await bot(t('hello')); S.name = await ask(t('phName'), vName); };
  const askRole = async () => {
    await bot(t('who')); S.role = await choose(ROLES()); S.grade = '';
    if (S.role === 'طالب') { await bot(t('grade')); S.grade = await choose(GRADES()); }
  };
  const askAge = async () => {
    await bot(t('age'));
    const skipP = choose([{ label: t('skip'), value: '' }]); const box = activeBtns;
    const typed = ask(t('phAge'), vAge, 'num');
    const v = await Promise.race([skipP, typed]);
    if (v === '') { waitText = null; inp.disabled = true; send.disabled = true; S.age = ''; }
    else { if (box) box.querySelectorAll('button').forEach(x => x.disabled = true); activeBtns = null; S.age = v; }
  };
  const askPhone = async () => {
    await bot(t('privacy'));
    await bot(t('phone'));
    S.phone = cleanPhone(await ask('05XXXXXXXX', vPhone, 'tel'));
  };

  // عرض إجابة من البنك ثم "هل أفادتك؟"
  const showAnswer = async e => {
    let node = null;
    if (e.l) { node = el('div'); const a = el('a', '', t('open')); a.href = e.l; a.target = '_blank'; a.rel = 'noopener'; node.appendChild(a); }
    await bot(e.a, { node });
    await bot(t('helped'));
    return choose([{ label: t('yesHelped'), value: true, main: true }, { label: t('no'), value: false }]);
  };

  // البحث عن إجابة: يعيد true إن أفادت الإجابة، false إن يجب التحويل للأستاذ
  const answerFlow = async () => {
    await bot(t('ask'));
    S.question = await ask(t('phQ'), vQ);
    if (isScience(S.question)) {                                                        // سؤال علمي: لا نجيب
      await bot(t('sci'));
      return false;
    }
    await loadBank();
    const hits = search(S.question);
    if (hits.strong) return showAnswer(hits[0].e);           // تطابق قوي
    if (hits.length) {                                                                 // تطابق متوسط: أقرب 3 أسئلة
      await bot(t('mean'));
      const pick = await choose(hits.slice(0, 3).map((h, i) => ({ label: h.e.q, value: i })).concat({ label: t('none'), value: -1 }));
      if (pick >= 0) return showAnswer(hits[pick].e);
    }
    await bot(t('fwd'));                                    // لا تطابق
    return false;
  };

  // الملخص مع "إرسال" و"تعديل"
  const summary = () => {
    const dl = el('dl', 'ba-sum');
    const rows = [['kName', S.name], ['kRole', roleL(S.role)], ['kGrade', S.grade && gradeL(S.grade)], ['kAge', S.age || t('noAge')], ['kPhone', S.phone], ['kQ', S.question]];
    rows.forEach(([k, v]) => { if (k === 'kGrade' && !v) return; const dd = el('dd', '', v); if (k === 'kPhone') dd.dir = 'ltr'; dl.append(el('dt', '', t(k) + ':'), dd); });
    return dl;
  };
  const editField = async () => {
    await bot(t('editWhat'));
    const f = await choose([{ label: t('kName'), value: 'name' }, { label: t('kRoleGrade'), value: 'role' }, { label: t('kAge'), value: 'age' }, { label: t('kPhone'), value: 'phone' }, { label: t('kQ'), value: 'question' }]);
    if (f === 'name') { await bot(t('reName')); S.name = await ask(t('phName'), vName); }
    if (f === 'role') await askRole();
    if (f === 'age') await askAge();
    if (f === 'phone') await askPhone();
    if (f === 'question') { await bot(t('reQ')); S.question = await ask(t('phQ'), vQ); }
  };

  // إرسال الاستفسار: نجاح فقط بعد تأكيد الحفظ من الخادم ({ok:true})
  const submit = async () => {
    if (!configured(SCRIPT_URL)) throw new Error('not-configured');
    const body = JSON.stringify({ name: S.name, role: S.role, grade: S.grade, age: S.age, phone: S.phone, question: S.question, website: hp.value, elapsed: Date.now() - openedAt });
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 20000);
    try {
      // text/plain يمنع طلب preflight (CORS) مع Apps Script
      const r = await fetch(SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, signal: ctl.signal });
      const j = await r.json();
      if (!j || j.ok !== true) throw new Error((j && j.error) || 'fail');
      return j;
    } finally { clearTimeout(tm); }
  };

  const contactFlow = async () => {
    await askAge();
    await askPhone();
    for (;;) {
      await bot(t('summary'), { node: summary() });
      const act = await choose([{ label: t('send'), value: 'send', main: true }, { label: t('edit'), value: 'edit' }]);
      if (act === 'edit') { await editField(); continue; }
      for (;;) {
        const wait = await bot(t('sending'));
        try {
          const j = await submit();
          wait.parentElement.remove();
          await bot(t('ok') + (j.id ? '\n' + t('okId') + j.id : ''), { cls: 'ba-ok' });
          S.question = '';
          return;
        } catch (er) {
          wait.parentElement.remove();
          await bot(er && er.message === 'not-configured' ? t('notConf') : t('fail'), { cls: 'ba-err' });
          const again = await choose([{ label: t('retry'), value: 'retry', main: true }, { label: t('edit'), value: 'edit' }]);
          if (again === 'edit') { await editField(); break; }
        }
      }
    }
  };

  // المسار الرئيسي
  const mainFlow = async id => {
    if (!S.name) await askName();
    if (!S.role) await askRole();
    for (;;) {
      if (id !== flowId) return;
      const helped = await answerFlow();
      if (helped) {
        await bot(t('glad'));
        const more = await choose([{ label: t('yesMore'), value: true, main: true }, { label: t('noThanks'), value: false }]);
        if (!more) { await bot(t('bye1', S.name)); return; }
        continue;
      }
      await contactFlow();
      await bot(t('more'));
      const more = await choose([{ label: t('yes'), value: true, main: true }, { label: t('noThanks'), value: false }]);
      if (!more) { await bot(t('bye2', S.name)); return; }
    }
  };

  // الزر الدائم: الانتقال مباشرة إلى التواصل مع الأستاذ (بدون بحث في البنك)
  const directContact = async id => {
    if (!S.name) await askName();
    if (!S.role) await askRole();
    if (id !== flowId) return;
    await bot(t('direct'));
    S.question = await ask(t('phQ'), vQ);
    await contactFlow();
  };

  const run = (fn) => { stopInput(); const id = ++flowId; fn(id).catch(() => {}); };

  /* ------------------------------------------------------------------
     10) فتح وإغلاق النافذة
     ------------------------------------------------------------------ */
  const open = () => {
    win.hidden = false; fab.setAttribute('aria-expanded', 'true');
    if (!started) { started = true; openedAt = Date.now(); loadBank(); run(mainFlow); }
    else inp.disabled ? xBtn.focus() : inp.focus();
  };
  const close = () => { win.hidden = true; fab.setAttribute('aria-expanded', 'false'); fab.focus(); };
  fab.addEventListener('click', () => (win.hidden ? open() : close()));
  xBtn.addEventListener('click', close);
  win.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  contactBtn.addEventListener('click', () => { if (!started) { started = true; openedAt = Date.now(); loadBank(); } me(t('contact')); run(directContact); });
})();
