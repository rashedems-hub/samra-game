/* تشغيل اللعبة: صفحة البداية، المضيف، اللاعب */
(function (S) {
  var qs = new URLSearchParams(location.search);
  /* S.offline: التطبيق فتح بدون نت (من app/native.js)، فنلعب على نفس الجهاز */
  var online = !qs.has('local') && !S.offline && S.Firebase.configured();
  var app = document.getElementById('app');
  /* في التطبيق الرابط اللي ينمسح لازم يكون رابط الموقع، مو ملف داخل الجوال */
  var base = S.PUBLIC_BASE || (location.origin + location.pathname);
  var suffix = online ? '' : '&local';
  document.addEventListener('pointerdown', function () { S.Sound.unlock(); }, { once: true });

  /* الرجوع للصفحة الرئيسية من أي مكان (زر الخروج وزر الرجوع) */
  S.goHome = function () {
    S.leaving = true;
    try { S.Sound.stopMusic && S.Sound.stopMusic(); } catch (e) {}
    location.href = location.pathname + (qs.has('local') ? '?local' : '');
  };
  if (qs.has('host')) startHost();
  else if (qs.has('join') || qs.has('play')) startPlayer();
  else landing();

  function landing() {
    app.className = 'landing';
    app.innerHTML = S.skyHTML() + '<div class="land"><h1 class="logo big">سمرة</h1><p class="sub">مسابقات ليالي رمضان، للعايلة والربع</p>' +
      '<div class="land-btns"><a class="btn gold" href="?host' + suffix + '">أنا المضيف</a><a class="btn ghost" href="?play' + suffix + '">ادخل لاعب</a></div>' +
      '<p class="note">' + (online ?
        'المضيف يفتح اللعبة على التلفزيون أو اللابتوب، والباقين يدخلون من جوالاتهم برمز الغرفة.' :
        'وضع التجربة: افتح المضيف في تبويب، واللاعبين في تبويبات ثانية بنفس المتصفح. للّعب من جوالات مختلفة نربط Firebase.') + '</p></div>';
    if (!online || !S.Account || !S.Account.ok()) return;
    var chip = document.createElement('button');
    chip.className = 'acct-chip';
    app.querySelector('.land-btns').after(chip);
    var ui = S.AccountUI(app, show);
    function show(u) {
      /* نعرض الاسم المستعار بس، والإيميل ما يطلع هنا أبد */
      var nk = u ? S.Account.nick(u) : '';
      chip.innerHTML = u ? (nk ? '<span class="acct-dot">' + S.esc(nk.charAt(0)) + '</span><b>' + S.esc(nk) + '</b>' :
        '<span class="acct-dot">👤</span><b>✏️ حط اسمك</b>') :
        '<span class="acct-dot">👤</span><b>سجّل دخول</b>';
    }
    chip.addEventListener('click', function () { ui.open(); });
    show(null);
    S.Account.start().then(function () {
      if (S.Admin) S.Admin.touch();
      var u = S.Account.user();
      show(u);
      if (!u && !S.Account.seen()) ui.open('pick');
      else if (u && S.Account.needsName(u)) { S.Account.askedName(u); ui.open('name', true); }
    });
  }

  function startHost() {
    app.className = 'viewport';
    app.innerHTML = '<div class="stage"></div>';
    var stage = app.firstChild;
    S.fit(stage, app);
    var made = online ? S.Firebase.createHost() : Promise.resolve(S.LocalHost(S.makeCode()));
    made.then(function (t) {
      var joinUrl = base + '?join=' + t.code + suffix;
      var game = new S.HostGame(t, { total: 15 });
      S.HostUI(stage, game, {
        joinUrl: joinUrl,
        shortUrl: S.PUBLIC_SHORT || (location.host + location.pathname),
        joinText: S.offline ? 'ما فيه نت الحين: العب بروحك من «وضع تجربة»، وإذا رجع النت يقدر الأهل يدخلون من جوالاتهم.' : online ? 'امسحوا الرمز بالكاميرا، أو افتحوا الرابط هذا واكتبوا رمز الغرفة. ما يحتاج تحميل.' :
          'وضع التجربة: امسح الرمز أو افتح الرابط في تبويب ثاني بنفس المتصفح.'
      });
      if (S.onHostRoom) S.onHostRoom(joinUrl, t.code, game);
      window.addEventListener('beforeunload', function (e) { if (game.s.phase !== 'lobby' && !S.leaving) { e.preventDefault(); e.returnValue = ''; } });
    }).catch(function (e) {
      stage.innerHTML = S.skyHTML() + '<div class="msg">ما قدرنا نفتح غرفة (' + S.esc(e && e.message) + '). تأكد من النت وإعدادات Firebase.</div>';
    });
  }

  function startPlayer() {
    app.className = 'phone-page';
    app.innerHTML = '<div></div>';
    S.PlayerUI(app.firstChild, online ? function (c) { return S.Firebase.joinPlayer(c); } : S.localJoin, { code: qs.get('join') || '', name: (S.Account && S.Account.ok() && S.Account.name()) || '', onBack: S.goHome });
  }
})(window.Samra = window.Samra || {});
