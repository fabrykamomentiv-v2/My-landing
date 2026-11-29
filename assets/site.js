/* Фабрика моментів — спільний скрипт сайту.
   Версія 3, 29.11.2026: банер-повідомлення («Зрозуміло») замість «Прийняти / Відхилити»;
   аналітика працює одразу, відмова — посиланням «Відмовитися від аналітики» у футері.
   Підключається на всіх сторінках: <script src="/assets/site.js" defer></script>

   ЩО РОБИТЬ
   1. Заглушки посилань: <a href="#" data-fm-stub="Telegram тимчасово недоступний">.
   2. Повідомлення про cookies + режим згоди Google (Consent Mode v2).
      Аналітика (GA4, Clarity) — увімкнена, доки відвідувач не відмовився у футері.
      Реклама — завжди «ні» (реклами на сайті немає).
   3. Завантаження Google Tag Manager.
   GTM міняти не потрібно: тригери чекають події fm_consent_ready / fm_consent_update
   з fm_analytics = granted — скрипт подає їх так само, як раніше. */
(function () {
  'use strict';

  var SETTINGS = {
    bannerEnabled: true,    // false — вимикає і повідомлення, і GTM
    gtmId: 'GTM-MZNHJWXN',  // контейнер «fabrykamomentiv.online»
    policyUrl: '/polityka-konfidentsiinosti/#cookies',
    consentDays: 182        // скільки пам'ятати відмову і те, що повідомлення прочитано (≈ 6 міс.)
  };
  var KEY = 'fm_consent';

  /* ---------- 1. Заглушки ---------- */
  var toastTimer = null;
  function toast(text) {
    var t = document.querySelector('.fm-toast');
    if (!t) {
      t = document.createElement('div');
      t.className = 'fm-toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2500);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('[data-fm-stub]') : null;
    if (!a) return;
    e.preventDefault();
    toast(a.getAttribute('data-fm-stub') || 'Тимчасово недоступно');
  });

  /* ---------- 2. Згода ---------- */
  if (!SETTINGS.bannerEnabled) return;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  if (!window.gtag) window.gtag = gtag;

  var NOTICE = 'fm_notice';
  function readJSON(k) {
    try {
      var c = JSON.parse(localStorage.getItem(k) || 'null');
      return c && c.exp > Date.now() ? c : null;
    } catch (e) { return null; }
  }
  function saveJSON(k, o) {
    try {
      o.exp = Date.now() + SETTINGS.consentDays * 864e5;
      localStorage.setItem(k, JSON.stringify(o));
    } catch (e) { /* приватний режим: не збережеться */ }
  }

  // Відмова від аналітики зберігається як раніше: { analytics: 'denied' }.
  // Хто колись натиснув «Відхилити» на старому банері — для того аналітика лишається вимкненою.
  var saved = readJSON(KEY);
  var on = !(saved && saved.analytics === 'denied');

  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: on ? 'granted' : 'denied'
  });
  if (on) window.dataLayer.push({ event: 'fm_consent_ready', fm_analytics: 'granted' });

  // Внутрішній трафік: відкрити сайт один раз з ?internal=1
  try { if (/[?&]internal=1/.test(location.search)) localStorage.setItem('fm_internal', '1'); } catch (e) {}

  /* ---------- 3. Google Tag Manager ---------- */
  if (SETTINGS.gtmId) {
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(SETTINGS.gtmId);
    document.head.appendChild(s);
  }

  /* ---------- Повідомлення про cookies ---------- */
  var box = document.createElement('div');
  box.className = 'fm-cookie';
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', 'Про cookies');
  box.hidden = true;
  box.innerHTML =
    '<p><strong>Про cookies</strong><br>Ми використовуємо cookies, щоб сайт працював, і щоб бачити, що зробити зручнішим. ' +
    'Детальніше — у <a href="' + SETTINGS.policyUrl + '">політиці конфіденційності</a>.</p>' +
    '<div class="fm-cookie-actions">' +
    '<button type="button" class="fm-btn fm-btn-accent" data-fm-ok>Зрозуміло</button>' +
    '</div>';
  document.body.appendChild(box);
  box.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-fm-ok]')) {
      saveJSON(NOTICE, { seen: 1 });
      box.hidden = true;
    }
  });

  /* ---------- Футер: «Відмовитися від аналітики» / «Увімкнути аналітику» ---------- */
  // Розмітка в HTML лишається старою: <a href="#" data-fm-cookie-settings hidden> або <li data-fm-cookie-settings hidden><a>
  var links = document.querySelectorAll('[data-fm-cookie-settings]');
  function label() {
    for (var i = 0; i < links.length; i++) {
      var a = links[i].tagName === 'A' ? links[i] : links[i].querySelector('a');
      if (a) a.textContent = on ? 'Відмовитися від аналітики' : 'Увімкнути аналітику';
    }
  }
  function setAnalytics(v) {
    on = v;
    var st = v ? 'granted' : 'denied';
    if (v) { try { localStorage.removeItem(KEY); } catch (e) {} } else saveJSON(KEY, { analytics: 'denied' });
    gtag('consent', 'update', { analytics_storage: st });
    window.dataLayer.push({ event: 'fm_consent_update', fm_analytics: st });
    if (!v && window.clarity) {
      window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
    }
    label();
    toast(v ? 'Аналітику увімкнено' : 'Аналітику вимкнено. Сайт і форма працюють як і раніше.');
  }
  for (var i = 0; i < links.length; i++) {
    links[i].hidden = false;
    links[i].addEventListener('click', function (e) { e.preventDefault(); setAnalytics(!on); });
  }
  label();

  if (!readJSON(NOTICE)) box.hidden = false;
})();
