/* سمرة داخل التطبيق (أندرويد وآيفون). تنحمل قبل main.js، وما تسوي شي في المتصفح.
   - رابط الانضمام والـ QR يروحون لموقع اللعبة، لأن اللاعبين يدخلون من المتصفح بدون تحميل.
   - بدون نت: المضيف يلعب على نفس الجوال (وضع تجربة ضد أبو فهد ونورة).
   - تذكير الفطور: إشعارات من الجوال نفسه قبل المغرب بعشر دقايق وعند الأذان، حتى لو التطبيق مقفل.
   - اهتزاز الجرس، ومشاركة رابط الغرفة بالواتساب. */
(function (S) {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  S.isApp = true;
  S.PUBLIC_BASE = 'https://samra-game.weshnaqes.workers.dev/';
  S.PUBLIC_SHORT = 'samra-game.weshnaqes.workers.dev';

  function plugin(name) { try { return C.registerPlugin(name); } catch (e) { return null; } }
  var LN = plugin('LocalNotifications'), Haptics = plugin('Haptics'), Share = plugin('Share'),
    App = plugin('App'), StatusBar = plugin('StatusBar');
  var store = window.localStorage;

  /* ---------- بدون نت ---------- */
  var forced = false;
  try { forced = sessionStorage.getItem('samra_offline_once') === '1'; sessionStorage.removeItem('samra_offline_once'); } catch (e) {}
  if (forced || navigator.onLine === false) S.offline = true;

  function toast(text, ms) {
    var t = document.createElement('div');
    t.className = 'app-toast'; t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, ms || 4500);
  }
  if (forced) document.addEventListener('DOMContentLoaded', function () {
    toast('ما قدرنا نوصل للنت، فشغّلنا اللعب على هالجوال. اضغط «وضع تجربة» وتحدّ أبو فهد ونورة.', 6500);
  });

  /* إذا ما قدرنا نفتح غرفة أونلاين خلال 12 ثانية، نرجع للعب على نفس الجوال بدل ما تعلق الشاشة */
  if (S.Firebase && S.Firebase.createHost) {
    var origCreate = S.Firebase.createHost.bind(S.Firebase);
    S.Firebase.createHost = function () {
      return new Promise(function (resolve, reject) {
        var done = false;
        var timer = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, 12000);
        origCreate().then(function (t) { if (!done) { done = true; clearTimeout(timer); resolve(t); } },
          function (e) { if (!done) { done = true; clearTimeout(timer); reject(e); } });
      }).catch(function (e) {
        try { sessionStorage.setItem('samra_offline_once', '1'); } catch (x) {}
        location.replace('index.html?host');
        throw e;
      });
    };
  }

  /* ---------- اهتزاز ---------- */
  if (Haptics) {
    try {
      Object.defineProperty(navigator, 'vibrate', {
        configurable: true,
        value: function (p) {
          var strong = Array.isArray(p) ? p.length > 1 || p[0] >= 150 : p >= 150;
          Haptics.impact({ style: strong ? 'HEAVY' : 'MEDIUM' }).catch(function () {});
          return true;
        }
      });
    } catch (e) {}
  }

  /* ---------- شريط الحالة ---------- */
  if (StatusBar) {
    StatusBar.setStyle({ style: 'DARK' }).catch(function () {});
  }

  /* ---------- مشاركة رابط الغرفة ---------- */
  S.onHostRoom = function (joinUrl, code, game) {
    if (!Share || S.offline) return;
    var stage = document.querySelector('.viewport');
    if (!stage) return;
    var b = document.createElement('button');
    b.className = 'app-share'; b.type = 'button'; b.textContent = 'شارك رابط الغرفة';
    b.addEventListener('click', function () {
      Share.share({
        title: 'سمرة',
        text: 'تعال العب معنا سمرة 🌙 افتح الرابط وادخل برمز الغرفة ' + code + ':',
        url: joinUrl,
        dialogTitle: 'شارك رابط الغرفة'
      }).catch(function () {});
    });
    stage.appendChild(b);
    setInterval(function () { b.style.display = game && game.s && game.s.phase === 'lobby' ? '' : 'none'; }, 800);
  };

  /* ---------- تذكير الفطور بإشعارات الجوال ---------- */
  var BASE_ID = 7000, CHANNEL = 'iftar';
  function ramadanDay(ms) {
    try {
      var p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', timeZone: 'Asia/Riyadh' }).formatToParts(new Date(ms));
      for (var i = 0; i < p.length; i++) if (p[i].type === 'month') return parseInt(p[i].value, 10) === 9;
    } catch (e) {}
    return false;
  }
  function plan() {
    var A = S.Adhan, mode = A.mode(), out = [], now = Date.now();
    if (mode === 'off') return out;
    var city = A.city()[1];
    for (var d = 0; d < 31 && out.length < 60; d++) {
      var mg = A.maghrib(now + d * 86400000);
      if (mode === 'ramadan' && !ramadanDay(mg)) continue;
      [['before', mg - 10 * 60000], ['adhan', mg]].forEach(function (x, k) {
        if (x[1] < now + 60000) return;
        var n = A.NOTES[x[0]];
        out.push({
          id: BASE_ID + d * 2 + k,
          title: n.title,
          body: n.lines[0] + (x[0] === 'adhan' ? '' : ''),
          largeBody: n.lines.join('\n') + '\n' + n.src,
          summaryText: city,
          channelId: CHANNEL,
          schedule: { at: new Date(x[1]), allowWhileIdle: true },
          extra: { kind: x[0] }
        });
      });
    }
    return out;
  }
  var busy = null;
  function reschedule(ask) {
    if (!LN || !S.Adhan) return Promise.resolve();
    if (busy) return busy;
    busy = (async function () {
      var list = plan();
      var pend = await LN.getPending().catch(function () { return { notifications: [] }; });
      var mine = (pend.notifications || []).filter(function (n) { return n.id >= BASE_ID && n.id < BASE_ID + 1000; })
        .map(function (n) { return { id: n.id }; });
      if (mine.length) await LN.cancel({ notifications: mine }).catch(function () {});
      if (!list.length) return;
      var perm = await LN.checkPermissions().catch(function () { return { display: 'denied' }; });
      if (perm.display !== 'granted') {
        if (!ask || perm.display === 'denied') return;
        perm = await LN.requestPermissions().catch(function () { return { display: 'denied' }; });
        if (perm.display !== 'granted') return;
      }
      if (C.getPlatform() === 'android') {
        await LN.createChannel({ id: CHANNEL, name: 'تذكير الفطور', description: 'قبل المغرب بعشر دقايق وعند الأذان', importance: 4, visibility: 1, vibration: true }).catch(function () {});
      }
      await LN.schedule({ notifications: list });
    })().catch(function () {}).then(function () { busy = null; });
    return busy;
  }
  S.appReminders = { reschedule: reschedule, plan: plan };

  if (S.Adhan) {
    var setMode = S.Adhan.setMode, setCity = S.Adhan.setCity;
    S.Adhan.setMode = function (m) { setMode(m); reschedule(m !== 'off'); };
    S.Adhan.setCity = function (id) { setCity(id); reschedule(false); };
  }
  if (App) App.addListener('resume', function () { reschedule(false); });
  /* أول ما يفتح التطبيق: نحدّث المواعيد، ونطلب الإذن بس إذا فيه تذكير قريب (مثلاً في رمضان) */
  setTimeout(function () { reschedule(true); }, 1500);

  /* ---------- صفحة البداية ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    var app = document.getElementById('app');
    if (!app || app.className !== 'landing') return;
    var land = app.querySelector('.land');
    if (S.offline) {
      var ghost = land.querySelector('.land-btns .ghost'); if (ghost) ghost.style.display = 'none';
      var note = land.querySelector('.note');
      if (note) note.textContent = 'ما فيه نت الحين. تقدر تلعب بروحك ضد أبو فهد ونورة: اضغط «أنا المضيف» وبعدين «وضع تجربة». وإذا رجع النت يدخل الأهل من جوالاتهم.';
      window.addEventListener('online', function () { location.replace('index.html'); });
    }
    if (!S.Adhan) return;
    var A = S.Adhan, box = document.createElement('div');
    box.className = 'app-iftar';
    function opts(list, cur) {
      return list.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
    }
    function draw() {
      var mg = A.maghrib(), label = { ramadan: 'في رمضان', always: 'كل يوم', off: 'طافي' }[A.mode()];
      box.innerHTML = '<div class="row"><span>🕌 المغرب اليوم في ' + A.city()[1] + ': <b>' + A.fmt(mg) + '</b></span>' +
        '<button type="button" data-t>تذكير الفطور: ' + label + '</button></div>' +
        '<div class="set"><label>المدينة<select data-k="city">' + opts(A.CITIES.map(function (c) { return [c[0], c[1]]; }), A.city()[0]) + '</select></label>' +
        '<label>تذكير الفطور<select data-k="remind">' + opts([['ramadan', 'في رمضان بس'], ['always', 'كل يوم'], ['off', 'طافي']], A.mode()) + '</select></label>' +
        '<span class="hint">يوصلك إشعار قبل المغرب بعشر دقايق فيه دعاء الصائم، وإشعار ثاني عند الأذان، حتى لو التطبيق مقفل.</span></div>';
    }
    draw();
    box.addEventListener('click', function (e) { if (e.target.closest('[data-t]')) box.classList.toggle('open'); });
    box.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-k');
      if (k === 'city') A.setCity(e.target.value); else if (k === 'remind') A.setMode(e.target.value);
      var open = box.classList.contains('open'); draw(); if (open) box.classList.add('open');
    });
    land.appendChild(box);
  });
})(window.Samra = window.Samra || {});
