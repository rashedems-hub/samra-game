/* تشغيل اللعبة: صفحة البداية، المضيف، اللاعب */
(function (S) {
  var qs = new URLSearchParams(location.search);
  var online = !qs.has('local') && S.Firebase.configured();
  var app = document.getElementById('app');
  var base = location.origin + location.pathname;
  var suffix = online ? '' : '&local';
  document.addEventListener('pointerdown', function () { S.Sound.unlock(); }, { once: true });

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
        shortUrl: location.host + location.pathname,
        joinText: online ? 'امسحوا الرمز بالكاميرا، أو افتحوا الرابط هذا واكتبوا رمز الغرفة. ما يحتاج تحميل.' :
          'وضع التجربة: امسح الرمز أو افتح الرابط في تبويب ثاني بنفس المتصفح.'
      });
      window.addEventListener('beforeunload', function (e) { if (game.s.phase !== 'lobby') { e.preventDefault(); e.returnValue = ''; } });
    }).catch(function (e) {
      stage.innerHTML = S.skyHTML() + '<div class="msg">ما قدرنا نفتح غرفة (' + S.esc(e && e.message) + '). تأكد من النت وإعدادات Firebase.</div>';
    });
  }

  function startPlayer() {
    app.className = 'phone-page';
    app.innerHTML = '<div></div>';
    S.PlayerUI(app.firstChild, online ? function (c) { return S.Firebase.joinPlayer(c); } : S.localJoin, { code: qs.get('join') || '' });
  }
})(window.Samra = window.Samra || {});
