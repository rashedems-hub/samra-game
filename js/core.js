/* سمرة: أدوات مشتركة */
(function (S) {
  S.AVATARS = ['🌙', '⭐', '🏮', '🐪', '🌴', '☕', '🍯', '🦅', '🐎', '🕌', '🧕', '🧔'];
  S.esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  /* صور ثلاثية الأبعاد بدل الإيموجي (Fluent Emoji من مايكروسوفت، رخصة MIT، الملفات داخل img/e).
     لو الصورة مو موجودة يرجع الإيموجي نفسه */
  var PICS = {}; '1f308 1f30b 1f319 1f334 1f335 1f339 1f33b 1f33d 1f347 1f349 1f34b 1f34c 1f34d 1f34e 1f353 1f354 1f355 1f366 1f369 1f36f 1f381 1f382 1f388 1f389 1f3a8 1f3af 1f3b8 1f3c6 1f3d4 1f3dc 1f3dd 1f3ee 1f3f0 1f404 1f407 1f408 1f40d 1f40e 1f411 1f412 1f413 1f418 1f419 1f41d 1f41f 1f422 1f427 1f42a 1f42c 1f42f 1f451 1f453 1f48d 1f4a1 1f4da 1f4dc 1f4f1 1f507 1f50a 1f50d 1f511 1f514 1f522 1f525 1f54b 1f54c 1f56f 1f5e3 1f60e 1f680 1f681 1f682 1f697 1f6b2 1f916 1f941 1f955 1f980 1f981 1f982 1f985 1f989 1f98b 1f992 1f9b7 1f9d4 1f9d5 1f9f2 1fa81 231b 23f0 23f1 2600 2602 2615 2693 2696 2699 26bd 26f5 2702 2708 2744 2b50'.split(' ').forEach(function (k) { PICS[k] = 1; });
  S.picKey = function (e) {
    var out = [];
    for (var i = 0; i < String(e).length; i++) {
      var cp = String(e).codePointAt(i); if (cp > 0xffff) i++;
      if (cp !== 0xfe0f && cp !== 0x200d) out.push(cp.toString(16));
    }
    return out.join('-');
  };
  S.pic = function (e, cls) {
    var k = S.picKey(e);
    if (!PICS[k]) return S.esc(e);
    return '<img class="pic' + (cls ? ' ' + cls : '') + '" src="img/e/' + k + '.png" alt="' + S.esc(e) + '" draggable="false">';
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
        /* الجوالات: نخلّي المسرح أضيق عشان كل شي يكبر (الخطوط كانت صغيرة على الآيفون) */
        var tw = w < 520 ? 580 : 720;
        var th = Math.max(900, Math.round(tw * h / w));
        stage.classList.add('tall'); stage.classList.toggle('narrow', tw < 720);
        stage.style.width = tw + 'px'; stage.style.height = th + 'px';
        stage.style.transform = 'scale(' + Math.min(w / tw, h / th) + ')';
        return;
      }
      stage.classList.remove('tall'); stage.classList.remove('narrow');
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
    return '<div class="sky" aria-hidden="true"><div class="sky-pattern"></div>' + stars + '<div class="moon"></div><div class="skyline"></div>' +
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
