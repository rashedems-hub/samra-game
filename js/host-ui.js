/* شاشة المضيف: التلفزيون أو اللابتوب */
(function (S) {
  var L = ['أ', 'ب', 'ج', 'د'], C = 2 * Math.PI * 27, esc = S.esc;

  S.HostUI = function (stage, game, opt) {
    opt = opt || {};
    stage.innerHTML = S.skyHTML() + '<div class="host-root"></div><div class="confetti"></div><div class="fx-flash"></div><div class="fx-banner"></div><div class="fx-layer"></div>';
    var root = stage.querySelector('.host-root'), flashEl = stage.querySelector('.fx-flash'),
      bannerEl = stage.querySelector('.fx-banner'), layer = stage.querySelector('.fx-layer'), conf = stage.querySelector('.confetti');
    var s = null, lastEv = 0, lastTick = -1;

    stage.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      S.Sound.unlock();
      var a = b.dataset.act;
      if (a === 'start') game.start();
      else if (a === 'next') game.next();
      else if (a === 'again') game.restart();
      else if (a === 'mute') { S.Sound.toggle(); b.textContent = S.Sound.isMuted() ? '🔇' : '🔊'; }
    });

    game.onChange = function (st) { s = st; render(st); fx(st); };

    function avatar(p) {
      return '<div class="av pop" style="--c:' + p.color + '"><span>' + esc(p.avatar) + '</span><b>' + esc(p.name) + '</b></div>';
    }
    function lobby(st) {
      var ps = S.sortedPlayers(st);
      var code = String(st.code).split('').map(function (d, i) { return '<span class="tile" style="animation-delay:' + (i * 0.12) + 's">' + esc(d) + '</span>'; }).join('');
      return '<header class="brand"><h1 class="logo big">سمرة</h1><p class="sub">مسابقات ليالي رمضان، للعايلة والربع</p></header>' +
        '<div class="lobby"><section class="card join"><h2>ادخلوا من جوالاتكم</h2>' +
        '<div class="join-row">' + (opt.joinUrl ? '<div class="qr"></div>' : '') +
        '<div class="join-text"><p>' + esc(opt.joinText || 'امسحوا الرمز بالكاميرا، أو افتحوا الرابط واكتبوا رمز الغرفة.') + '</p>' +
        (opt.shortUrl ? '<p class="url" dir="ltr">' + esc(opt.shortUrl) + '</p>' : '') + '</div></div>' +
        '<p class="label">رمز الغرفة</p><div class="code" dir="ltr">' + code + '</div></section>' +
        '<section class="card players"><h2>اللاعبين <span class="count">' + ps.length + '</span></h2>' +
        '<div class="avatars">' + ps.map(avatar).join('') + (ps.length < 12 ? '<div class="av empty"><span>؟</span><b>ننتظرك</b></div>' : '') + '</div>' +
        '<button class="btn gold pulse" data-act="start"' + (ps.length ? '' : ' disabled') + '>ابدأ اللعبة</button>' +
        '<p class="hint">' + (ps.length ? 'لما يدخل الكل اضغط ابدأ' : 'تحتاج لاعب واحد على الأقل') + '</p></section></div>';
    }
    function ring(ans) {
      return '<div class="ring' + (ans ? ' ans' : '') + '"><svg viewBox="0 0 68 68"><circle cx="34" cy="34" r="27" class="ring-bg"/>' +
        '<circle cx="34" cy="34" r="27" class="ring-fg" style="stroke-dasharray:' + C + ';stroke-dashoffset:0"/></svg><span class="ring-txt"></span></div>';
    }
    function play(st) {
      var q = st.question || { text: '', choices: [] }, ps = S.sortedPlayers(st);
      var wrong = st.wrongChoices || [], locked = st.locked || [];
      var by = st.buzzedBy && st.players[st.buzzedBy];
      var choices = q.choices.map(function (c, i) {
        var cls = 'choice';
        if (st.phase === 'reveal') cls += i === st.correct ? ' correct' : (wrong.indexOf(i) >= 0 ? ' wrong' : ' dim');
        else if (wrong.indexOf(i) >= 0) cls += ' wrong';
        return '<div class="' + cls + '"><span class="letter">' + L[i] + '</span><span>' + esc(c) + '</span></div>';
      }).join('');
      var status = '';
      if (st.phase === 'question') status = wrong.length || locked.length ? 'الجرس مفتوح لباقي اللاعبين' : 'اللي يضغط الجرس أول يجاوب';
      else if (st.phase === 'answering') status = (by ? esc(by.name) : '') + ' يجاوب الحين...';
      else if (st.phase === 'reveal') status = st.picked && st.picked.ok && st.players[st.picked.pid] ?
        esc(st.players[st.picked.pid].name) + ' جاوب صح!' : 'الجواب الصح: ' + esc(q.choices[st.correct]);
      var last = st.qIndex + 1 >= st.total;
      var action = st.phase === 'reveal' ? '<button class="btn gold" data-act="next">' + (last ? 'النتيجة النهائية' : 'السؤال التالي') + '</button>' : '';
      var timed = st.phase === 'question' || st.phase === 'answering';
      return '<div class="topbar"><span class="logo sm">سمرة</span><span class="pill">الجولة ١: الجرس</span>' +
        '<span class="pill soft">سؤال ' + (st.qIndex + 1) + ' من ' + st.total + '</span><span class="grow"></span>' +
        (timed ? ring(st.phase === 'answering') : '') +
        '<button class="mute-btn" data-act="mute" aria-label="الصوت">' + (S.Sound.isMuted() ? '🔇' : '🔊') + '</button></div>' +
        '<div class="play"><section class="qcard ' + st.phase + '"><p class="qtext">' + esc(q.text) + '</p><div class="choices">' + choices + '</div>' +
        '<div class="status-row"><p class="status">' + status + '</p>' + action + '</div></section>' +
        '<aside class="board"><h3>النقاط</h3>' + ps.map(function (p, i) {
          var cls = 'row' + (st.phase === 'answering' && st.buzzedBy === p.pid ? ' buzzing' : '') +
            (st.phase !== 'reveal' && locked.indexOf(p.pid) >= 0 ? ' locked' : '');
          return '<div class="' + cls + '" style="--c:' + p.color + '"><span class="rank">' + (i + 1) + '</span><span class="ava">' + esc(p.avatar) +
            '</span><span class="nm">' + esc(p.name) + '</span><span class="sc">' + p.score + '</span></div>';
        }).join('') + '</aside></div>';
    }
    function final(st) {
      var ps = S.sortedPlayers(st), top = ps.slice(0, 3);
      var pod = [1, 0, 2].filter(function (i) { return top[i]; }).map(function (i) {
        var p = top[i];
        return '<div class="pod p' + (i + 1) + '" style="--c:' + p.color + '"><div class="ava big">' + esc(p.avatar) + '</div><b>' + esc(p.name) +
          '</b><span class="sc">' + p.score + '</span><div class="block">' + (i + 1) + '</div></div>';
      }).join('');
      return '<header class="brand sm"><h1 class="logo">سمرة</h1><p class="sub">' + (top[0] ? 'الفايز: ' + esc(top[0].name) + ' 🏆' : '') + '</p></header>' +
        '<div class="podium">' + pod + '</div><div class="rest">' + ps.slice(3).map(function (p, i) {
          return '<span>' + (i + 4) + '. ' + esc(p.name) + ' (' + p.score + ')</span>';
        }).join('') + '</div><div class="center"><button class="btn gold" data-act="again">العب مرة ثانية</button></div>';
    }
    function render(st) {
      root.innerHTML = st.phase === 'lobby' ? lobby(st) : st.phase === 'final' ? final(st) : play(st);
      if (st.phase === 'lobby' && opt.joinUrl) S.drawQR(root.querySelector('.qr'), opt.joinUrl);
    }
    function again(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
    function float(text, cls) {
      var d = document.createElement('div'); d.className = 'float ' + cls; d.innerHTML = text;
      layer.appendChild(d); setTimeout(function () { d.remove(); }, 1700);
    }
    function confetti(n) {
      var cols = ['#F4C452', '#FF8A3D', '#4FD1A5', '#FFE29A', '#FF6B9A', '#7AA2FF'];
      for (var i = 0; i < (n || 70); i++) {
        var c = document.createElement('i');
        c.style.left = (Math.random() * 100) + '%'; c.style.background = cols[i % cols.length];
        c.style.animationDuration = (1.8 + Math.random() * 1.8) + 's'; c.style.animationDelay = (Math.random() * 0.6) + 's';
        conf.appendChild(c); (function (x) { setTimeout(function () { x.remove(); }, 4200); })(c);
      }
    }
    function fx(st) {
      var e = st.event;
      if (!e || e.id <= lastEv) return;
      lastEv = e.id;
      var p = e.pid && st.players[e.pid], nm = p ? esc(p.name) : '';
      if (e.kind === 'buzz') { again(flashEl, 'on'); bannerEl.innerHTML = '🔔 ' + nm + ' ضغط الجرس أول!'; again(bannerEl, 'on'); S.Sound.buzz(); }
      else if (e.kind === 'correct') { float('+100 ' + nm, 'ok'); S.Sound.ok(); confetti(36); }
      else if (e.kind === 'wrong') { float('−50 ' + nm, 'bad'); S.Sound.bad(); var q = root.querySelector('.qcard'); if (q) again(q, 'shake'); }
      else if (e.kind === 'timeout') { float('خلص وقت ' + nm, 'bad'); S.Sound.bad(); }
      else if (e.kind === 'nobody') { bannerEl.innerHTML = 'محد ضغط! خلص الوقت'; again(bannerEl, 'on'); S.Sound.bad(); }
      else if (e.kind === 'join') { S.Sound.join(); }
      else if (e.kind === 'final') { S.Sound.fanfare(); confetti(110); }
    }
    (function loop() {
      if (s && (s.phase === 'question' || s.phase === 'answering')) {
        var left = Math.max(0, s.deadline - Date.now()), total = s.window || 1;
        var fg = root.querySelector('.ring-fg'), tx = root.querySelector('.ring-txt');
        if (fg) fg.style.strokeDashoffset = (C * (1 - left / total)).toFixed(1);
        var sec = Math.ceil(left / 1000);
        if (tx) tx.textContent = sec;
        if (sec <= 5 && sec > 0 && sec !== lastTick) { lastTick = sec; S.Sound.tick(); }
      }
      requestAnimationFrame(loop);
    })();

    s = game.s; render(game.s);
  };
})(window.Samra = window.Samra || {});
