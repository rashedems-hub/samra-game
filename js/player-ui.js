/* جوال اللاعب */
(function (S) {
  var L = ['أ', 'ب', 'ج', 'د'], esc = S.esc;

  S.PlayerUI = function (root, connect, opt) {
    opt = opt || {};
    var sound = opt.sound !== false;
    root.classList.add('phone');
    root.innerHTML = '<div class="ph-head"><span class="logo sm">سمرة</span><span class="chip"></span></div><div class="ph-body"></div><div class="fx-flash"></div>';
    var body = root.querySelector('.ph-body'), chip = root.querySelector('.chip'), flashEl = root.querySelector('.fx-flash');
    var t = null, s = null, me = null, myPid = null, joining = false, key = '', lastEv = -1, lastQ = -2, picked = null, myRes = null, localDeadline = 0;

    function vibrate(ms) { if (opt.vibrate !== false && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }
    function again(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

    function showJoin(code, name, av, err) {
      key = 'join';
      av = S.AVATARS.indexOf(av) >= 0 ? av : S.AVATARS[0];
      body.innerHTML = '<form class="join-form" autocomplete="off"><h2>ادخل الغرفة</h2>' +
        '<label>رمز الغرفة<input name="code" inputmode="numeric" pattern="[0-9]*" maxlength="4" dir="ltr" placeholder="0000" value="' + esc(code || '') + '"></label>' +
        '<label>اسمك<input name="name" maxlength="14" placeholder="مثلاً: سلطان" value="' + esc(name || '') + '"></label>' +
        '<p class="lbl">اختر شكلك</p><div class="av-pick">' + S.AVATARS.map(function (a) {
          return '<button type="button" data-av="' + a + '"' + (a === av ? ' class="on"' : '') + '>' + a + '</button>';
        }).join('') + '</div>' + (err ? '<p class="err">' + esc(err) + '</p>' : '') +
        '<button class="btn gold wide" type="submit">ادخل</button></form>';
      var form = body.querySelector('form'), chosen = av;
      form.addEventListener('click', function (e) {
        var b = e.target.closest('[data-av]'); if (!b) return;
        chosen = b.dataset.av;
        form.querySelectorAll('[data-av]').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var c = form.querySelector('[name=code]').value.replace(/\D/g, ''), n = form.querySelector('[name=name]').value.trim();
        if (c.length !== 4) return showJoin(c, n, chosen, 'رمز الغرفة أربعة أرقام');
        if (!n) return showJoin(c, n, chosen, 'اكتب اسمك');
        doJoin(c, n, chosen);
      });
    }

    function doJoin(code, name, av) {
      if (joining) return;
      joining = true; key = 'connecting';
      if (sound) S.Sound.unlock();
      body.innerHTML = '<p class="wait">ندخلك الغرفة...</p>';
      connect(code).then(function (tr) {
        t = tr; myPid = tr.pid;
        tr.onState(onState);
        tr.send({ type: 'join', pid: myPid, name: name, avatar: av });
      }).catch(function (e) {
        joining = false;
        showJoin(code, name, av, e && e.message === 'no-room' ? 'ما لقينا غرفة بهالرمز، تأكد منه' : 'ما قدرنا نتصل، جرّب مرة ثانية');
      });
    }

    function onState(st) {
      s = st;
      me = st.players ? st.players[myPid] : null;
      if (!me) return;
      localDeadline = Date.now() + ((st.deadline || 0) - (st.hostNow || 0));
      if (st.qIndex !== lastQ) { lastQ = st.qIndex; picked = null; myRes = null; }
      chip.innerHTML = '<span>' + esc(me.avatar) + '</span>' + esc(me.name) + ' <b>' + me.score + '</b>';
      var e = st.event, fresh = null;
      if (e) {
        if (lastEv < 0) lastEv = e.id;
        else if (e.id > lastEv) { lastEv = e.id; fresh = e; }
      } else if (lastEv < 0) lastEv = 0;
      if (fresh && fresh.pid === myPid) {
        if (fresh.kind === 'correct') myRes = 'ok';
        else if (fresh.kind === 'wrong') myRes = 'bad';
        else if (fresh.kind === 'timeout') myRes = 'late';
      }
      render(st);
      if (fresh) fx(fresh);
    }

    function view(st) {
      var locked = (st.locked || []).indexOf(myPid) >= 0;
      if (st.phase === 'lobby') return 'lobby';
      if (st.phase === 'question') return locked ? 'locked' : 'buzz';
      if (st.phase === 'answering') return st.buzzedBy === myPid ? (picked != null ? 'sent' : 'answer') : 'other';
      return st.phase;
    }
    function render(st) {
      var v = view(st);
      var k = v + '|' + st.qIndex + '|' + (st.buzzedBy || '') + '|' + (v === 'lobby' ? Object.keys(st.players).length : '') + '|' + (myRes || '');
      if (k === key) return;
      key = k;
      var q = st.question || { text: '', choices: [] }, n = st.qIndex + 1;
      var by = st.buzzedBy && st.players[st.buzzedBy];
      var h = '';
      if (v === 'lobby') {
        h = '<div class="big-ava" style="--c:' + me.color + '">' + esc(me.avatar) + '</div><h2>أهلاً ' + esc(me.name) + '!</h2>' +
          '<p>انتظر المضيف يبدأ اللعبة</p><p>في الغرفة ' + Object.keys(st.players).length + ' لاعبين</p>';
      } else if (v === 'buzz') {
        h = '<p class="qmini">سؤال ' + n + ' من ' + st.total + '</p><button class="buzzer" data-act="buzz">اضغط!</button>' +
          '<p>' + (myRes === 'bad' ? '' : 'اضغط أول واحد عشان تجاوب') + '</p><div class="bar"><i></i></div>';
      } else if (v === 'locked') {
        h = '<div class="icon">🔒</div><h2>' + (myRes === 'bad' ? 'غلط، −50' : myRes === 'late' ? 'خلص وقتك' : 'طلعت من هالسؤال') + '</h2><p>الجرس الحين لباقي اللاعبين</p>';
      } else if (v === 'other') {
        h = '<div class="icon ring-bell">🔔</div><h2>' + (by ? esc(by.name) : '') + ' ضغط أول</h2><p>ننتظر جوابه...</p>';
      } else if (v === 'answer') {
        h = '<p class="first">أنت أول واحد!</p><p class="qmini">' + esc(q.text) + '</p><div class="ph-choices">' +
          q.choices.map(function (c, i) {
            var dis = (st.wrongChoices || []).indexOf(i) >= 0;
            return '<button data-choice="' + i + '"' + (dis ? ' disabled' : '') + '><span>' + L[i] + '</span>' + esc(c) + '</button>';
          }).join('') + '</div><div class="bar"><i></i></div>';
      } else if (v === 'sent') {
        h = '<h2>وصل جوابك</h2><p>ننتظر النتيجة...</p>';
      } else if (v === 'reveal') {
        var ans = '<div class="answer-box">الجواب: ' + esc(q.choices[st.correct]) + '</div>';
        if (myRes === 'ok') h = '<p class="result ok">صح! +100</p>' + ans;
        else if (myRes === 'bad') h = '<p class="result bad">غلط، −50</p>' + ans;
        else {
          var w = st.picked && st.picked.ok && st.players[st.picked.pid];
          h = '<h2>' + (w ? esc(w.name) + ' جاوب صح' : 'محد جاوبه صح') + '</h2>' + ans;
        }
        h += '<p>انتظر السؤال الجاي</p>';
      } else if (v === 'final') {
        var ps = S.sortedPlayers(st), rank = 1;
        ps.forEach(function (p, i) { if (p.pid === myPid) rank = i + 1; });
        h = '<div class="icon">' + (rank === 1 ? '🏆' : rank <= 3 ? '🎉' : '🌙') + '</div><h2>' + (rank === 1 ? 'مبروك! أنت الفايز' : 'مركزك ' + rank + ' من ' + ps.length) +
          '</h2><p>نقاطك ' + me.score + '</p>';
      }
      body.innerHTML = h;
    }

    function fx(e) {
      if (e.kind === 'buzz' && e.pid === myPid) { again(flashEl, 'on'); vibrate([60, 40, 60]); if (sound) S.Sound.buzz(); }
      else if (e.kind === 'correct' && e.pid === myPid) { vibrate(80); if (sound) S.Sound.ok(); }
      else if (e.kind === 'wrong' && e.pid === myPid) { vibrate([200]); if (sound) S.Sound.bad(); }
      else if (e.kind === 'question') { vibrate(30); }
    }

    body.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('[data-act="buzz"]');
      if (!b || !t || b.classList.contains('pressed')) return;
      e.preventDefault();
      b.classList.add('pressed'); b.textContent = '...';
      vibrate(25);
      t.buzz();
      setTimeout(function () { if (b.isConnected) { b.classList.remove('pressed'); b.textContent = 'اضغط!'; } }, 1500);
    });
    body.addEventListener('click', function (e) {
      var b = e.target.closest('[data-choice]');
      if (!b || !t || picked != null || b.disabled) return;
      picked = +b.dataset.choice;
      t.send({ type: 'answer', pid: myPid, choice: picked });
      if (s) render(s);
    });

    (function loop() {
      if (s && (s.phase === 'question' || s.phase === 'answering')) {
        var bar = body.querySelector('.bar i');
        if (bar) {
          var left = Math.max(0, localDeadline - Date.now());
          bar.style.width = (100 * left / (s.window || 1)).toFixed(1) + '%';
        }
      }
      requestAnimationFrame(loop);
    })();

    if (opt.autoJoin) doJoin(opt.code, opt.name, opt.avatar);
    else showJoin(opt.code, opt.name, opt.avatar);
    return { rootEl: root, state: function () { return s; }, pid: function () { return myPid; } };
  };
})(window.Samra = window.Samra || {});
