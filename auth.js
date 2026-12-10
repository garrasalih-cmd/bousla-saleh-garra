/* بوصلة · تسجيل الدخول المشترك بين صفحة الدخول والموقع المحمي.
   - الدخول عبر Supabase Auth (اسم مستخدم + كلمة سر).
   - يُرسل رمز الدخول (access token) إلى الـ Service Worker الذي يجلب المحتوى من المخزن الخاص. */
(() => {
  const API = 'https://vnebomzdqmynxoetlait.supabase.co';
  const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZuZWJvbXpkcW15bnhvZXRsYWl0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NjM5MjksImV4cCI6MjExMjQzOTkyOX0.-bucMIvhhznFEKZAHQ3_oSQXy99muElOkP5pvC3LZJg'; // مفتاح عام (anon)، الحماية في قواعد الخادم
  const DOMAIN = 'bousla.local';            // بريد داخلي: الطالب يكتب اسم المستخدم فقط
  const base = new URL('./', document.currentScript.src).href; // جذر الموقع
  const sb = supabase.createClient(API, KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'bousla-auth' } });

  // إرسال الرمز إلى الـ Service Worker وانتظار التأكيد
  const swTok = async session => {
    if (!('serviceWorker' in navigator)) return;
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 8000))]);
    const sw = reg && (reg.active || reg.waiting || reg.installing); if (!sw) return;
    await new Promise(res => {
      const ch = new MessageChannel(); ch.port1.onmessage = () => res();
      sw.postMessage({ type: 'tok', tok: session ? session.access_token : null }, [ch.port2]);
      setTimeout(res, 2000);
    });
  };
  sb.auth.onAuthStateChange((ev, session) => { if (ev !== 'INITIAL_SESSION') swTok(session); });

  const toLogin = q => {
    const here = location.href.startsWith(base + 'c/') ? location.href.slice(base.length) : '';
    const p = new URLSearchParams(q || ''); if (here) p.set('next', here);
    location.replace(base + 'index.html' + (p.toString() ? '?' + p : ''));
  };
  const signOut = async q => { try { await sb.auth.signOut(); } catch {} await swTok(null); location.replace(base + 'index.html' + (q ? '?' + q : '')); };

  // يتحقق من الجلسة ومن أن المستخدم عضو مسموح له
  const member = async () => {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { toLogin(); return null; }
    await swTok(session);
    const { data: me, error } = await sb.from('members').select('username,display_name,is_admin').eq('user_id', session.user.id).maybeSingle();
    if (error) throw error;
    if (!me) { await signOut('denied=1'); return null; }
    window.BOUSLA = { sb, me, session, signOut: () => signOut() };
    return me;
  };
  const signIn = (username, password) => sb.auth.signInWithPassword({ email: username.trim().toLowerCase() + '@' + DOMAIN, password });
  const setup = password => sb.functions.invoke('members', { body: { action: 'bootstrap', password } });
  window.bouslaAuth = { sb, base, swTok, member, signIn, signOut, setup };
})();
