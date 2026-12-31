/* سمرة: أدوات مشتركة */
(function (S) {
  S.AVATARS = ['🌙', '⭐', '🏮', '🐪', '🌴', '☕', '🍯', '🦅', '🐎', '🕌', '🧕', '🧔'];
  S.esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  S.makeCode = function () {
    var c = '';
    for (var i = 0; i < 4; i++) c += Math.floor(Math.random() * 10);
    if (c[0] === '0') c = '1' + c.slice(1);
    return c;
  };
  S.sortedPlayers = function (st) {
    var ps = st && st.players ? st.players : {};
    return Object.keys(ps).map(function (pid) {
      var p = ps[pid];
      return { pid: pid, name: p.name, avatar: p.avatar, color: p.color, score: p.score || 0, order: p.order || 0 };
    }).sort(function (a, b) { return b.score - a.score || a.order - b.order; });
  };
  S.localPid = function () {
    var k = 'samra-pid', v = null;
    try { v = sessionStorage.getItem(k); } catch (e) {}
    if (!v) {
      v = 'p' + Math.random().toString(36).slice(2, 10);
      try { sessionStorage.setItem(k, v); } catch (e) {}
    }
    return v;
  };
  /* يكبّر ويصغّر شاشة المضيف (1280×720) على قد المكان */
  S.fit = function (stage, box) {
    function f() {
      var w = box.clientWidth, h = box.clientHeight || (w * 720 / 1280);
      /* الجوال بالطول: الشاشة تصير عمودية وتعبّي الطول كله */
      if (!box.dataset.autoh && h > w * 1.1) {
        var th = Math.max(1000, Math.round(720 * h / w));
        stage.classList.add('tall');
        stage.style.width = '720px'; stage.style.height = th + 'px';
        stage.style.transform = 'scale(' + Math.min(w / 720, h / th) + ')';
        return;
      }
      stage.classList.remove('tall');
      stage.style.width = ''; stage.style.height = '';
      var k = box.dataset.autoh ? w / 1280 : Math.min(w / 1280, h / 720);
      stage.style.transform = 'scale(' + k + ')';
      if (box.dataset.autoh) box.style.height = (720 * k) + 'px';
    }
    f();
    window.addEventListener('resize', f);
    if (window.ResizeObserver) new ResizeObserver(f).observe(box);
    return f;
  };
  S.lanternSVG = function (cls, style) {
    return '<svg class="lantern ' + cls + '" style="' + style + '" viewBox="0 0 60 140" aria-hidden="true">' +
      '<line x1="30" y1="0" x2="30" y2="34" stroke="#F4C452" stroke-width="2"/>' +
      '<path d="M22 34h16l5 9H17z" fill="#F4C452"/>' +
      '<path d="M15 43h30l-5 52H20z" fill="#FF8A3D"/>' +
      '<path d="M22 47h16l-3 44h-10z" fill="#FFE29A" opacity=".85"/>' +
      '<path d="M15 43h30l-5 52H20z" fill="none" stroke="#F4C452" stroke-width="2"/>' +
      '<rect x="18" y="95" width="24" height="8" rx="2" fill="#F4C452"/>' +
      '<path d="M26 103h8l-4 14z" fill="#F4C452"/></svg>';
  };
  S.skyHTML = function () {
    var stars = '';
    for (var i = 0; i < 42; i++) {
      stars += '<i class="star" style="top:' + (Math.random() * 70).toFixed(1) + '%;left:' + (Math.random() * 100).toFixed(1) +
        '%;animation-delay:' + (Math.random() * 3).toFixed(2) + 's;opacity:' + (0.3 + Math.random() * 0.7).toFixed(2) + '"></i>';
    }
    return '<div class="sky" aria-hidden="true">' + stars + '<div class="moon"></div>' +
      S.lanternSVG('l1', 'right:70px;') + S.lanternSVG('l2', 'right:170px;height:110px;animation-delay:-1.2s') + '</div>';
  };
  S.drawQR = function (el, url) {
    if (!el) return;
    if (!window.qrcode) { el.style.display = 'none'; return; }
    try {
      var q = window.qrcode(0, 'M'); q.addData(url); q.make();
      el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch (e) { el.style.display = 'none'; }
  };
})(window.Samra = window.Samra || {});
