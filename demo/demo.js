(function (S) {
  var hub = S.MemoryHub(S.makeCode());
  var game = new S.HostGame(hub.host, { total: 8 });
  var stage = document.querySelector('.stage'), box = document.querySelector('.stage-box');
  S.fit(stage, box);
  S.HostUI(stage, game, { joinText: 'في اللعبة الحقيقية يطلع هنا رمز QR ورابط اللعبة، والناس يدخلون من جوالاتهم. هنا الجوالات تحت الشاشة.' });
  var phones = [
    { name: 'سلطان', av: '🐪', auto: true },
    { name: 'نورة', av: '🌙', auto: true },
    { name: '', av: '☕', auto: false }
  ];
  phones.forEach(function (p, i) {
    var el = document.querySelector('[data-pane="p' + i + '"] .phone');
    S.PlayerUI(el, hub.connect('demo' + i), { code: hub.code, name: p.name, avatar: p.av, autoJoin: p.auto, sound: false });
  });
  var tabs = document.querySelectorAll('.tabs button');
  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      tabs.forEach(function (x) { x.classList.toggle('on', x === b); });
      document.querySelectorAll('.frame').forEach(function (f) { f.classList.toggle('on', f.dataset.pane === b.dataset.tab); });
    });
  });
  var hostChange = game.onChange;
  game.onChange = function (st) {
    hostChange(st);
    tabs.forEach(function (b, i) {
      var pid = 'demo' + i, p = st.players[pid];
      if (p) b.textContent = 'جوال ' + p.name;
      var ping = (st.phase === 'question' && p && (st.locked || []).indexOf(pid) < 0) || (st.phase === 'answering' && st.buzzedBy === pid) || (!p && st.phase === 'lobby');
      b.classList.toggle('ping', !!ping && !b.classList.contains('on'));
    });
  };
  document.addEventListener('pointerdown', function () { S.Sound.unlock(); }, { once: true });
})(window.Samra);
