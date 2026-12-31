/* جوال اللاعب */
(function (S) {
  var L = ['أ', 'ب', 'ج', 'د'], esc = S.esc;

  S.PlayerUI = function (root, connect, opt) {
    opt = opt || {};
    var sound = opt.sound !== false;
    root.classList.add('phone');
    root.innerHTML = '<div class="ph-head"><span class="logo sm">سمرة</span><span class="chip"></span>' + (opt.onBack ? '<button class="ph-exit" type="button" aria-label="خروج">✕</button>' : '') + '</div><div class="ph-body"></div><div class="fx-flash"></div><div class="ph-notice"></div>';
    var exitB = root.querySelector('.ph-exit');
    if (exitB) exitB.addEventListener('click', function () {
      if (key === 'join' || window.confirm('تبي تطلع من الغرفة؟')) opt.onBack();
    });
    var body = root.querySelector('.ph-body'), chip = root.querySelector('.chip'), flashEl = root.querySelector('.fx-flash'), noticeEl = root.querySelector('.ph-notice'), noticeKey = '', noticeGone = '';
    var t = null, s = null, me = null, myPid = null, joining = false, key = '', lastEv = -1, lastQ = -2, picked = null, myRes = null, localDeadline = 0;

    function vibrate(ms) { if (opt.vibrate !== false && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }
    function again(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

    function showJoin(code, name, av, err) {
      key = 'join';
      av = S.AVATARS.indexOf(av) >= 0 ? av : S.AVATARS[0];
      body.innerHTML = '<form class="join-form" autocomplete="off">' + (opt.onBack ? '<button type="button" class="back-btn" data-back><span>→</span> رجوع</button>' : '') + '<h2>ادخل الغرفة</h2>' +
        '<label>رمز الغرفة<input name="code" inputmode="numeric" pattern="[0-9]*" maxlength="4" dir="ltr" placeholder="0000" value="' + esc(code || '') + '"></label>' +
        '<label>اسمك<input name="name" maxlength="14" placeholder="مثلاً: سلطان" value="' + esc(name || '') + '"></label>' +
        '<p class="lbl">اختر شكلك</p><div class="av-pick">' + S.AVATARS.map(function (a) {
          return '<button type="button" data-av="' + a + '"' + (a === av ? ' class="on"' : '') + '>' + S.pic(a) + '</button>';
        }).join('') + '</div>' + (err ? '<p class="err">' + esc(err) + '</p>' : '') +
        '<button class="btn gold wide" type="submit">ادخل</button></form>';
      var form = body.querySelector('form'), chosen = av;
      form.addEventListener('click', function (e) {
        if (e.target.closest('[data-back]')) { if (opt.onBack) opt.onBack(); return; }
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
      if (st.qIndex !== lastQ) { lastQ = st.qIndex; picked = null; myRes = null; myOrd = []; }
      var tm = S.teamsOn && S.teamsOn(st) && (me.team === 0 || me.team === 1) ? S.TEAMS[me.team] : null;
      chip.innerHTML = '<span>' + S.pic(me.avatar) + '</span>' + esc(me.name) + (tm ? ' <i class="tdot" style="background:' + tm.c + '"></i>' : '') + ' <b>' + me.score + '</b>';
      var e = st.event, fresh = null;
      if (e) {
        if (lastEv < 0) lastEv = e.id;
        else if (e.id > lastEv) { lastEv = e.id; fresh = e; }
      } else if (lastEv < 0) lastEv = 0;
      if (fresh && fresh.pid === myPid) {
        if (fresh.kind === 'solved' || (fresh.kind === 'drawEnd' && fresh.delta)) myRes = 'ok' + fresh.delta;
        else if (fresh.kind === 'correct') myRes = 'ok';
        else if (fresh.kind === 'wrong') myRes = 'bad';
        else if (fresh.kind === 'timeout') myRes = 'late';
      }
      render(st);
      if (fresh) fx(fresh);
      showNotice(st.notice);
    }
    /* تذكير الفطور والأذان يوصل من شاشة المضيف */
    function showNotice(n) {
      var k = n ? n.kind + '|' + n.title : '';
      if (k === noticeKey) return;
      noticeKey = k;
      if (!n || k === noticeGone) { noticeEl.innerHTML = ''; return; }
      noticeEl.innerHTML = '<div class="notice ' + esc(n.kind) + '"><h2>' + esc(n.title) + '</h2>' + (n.lines || []).map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') +
        '<small>' + esc(n.src || '') + '</small><button class="btn gold" type="button">تمام</button></div>';
      vibrate([60, 80, 60]);
      noticeEl.querySelector('button').onclick = function () { noticeGone = k; noticeEl.innerHTML = ''; };
    }

    function view(st) {
      var locked = (st.locked || []).indexOf(myPid) >= 0;
      if (st.phase === 'lobby') return 'lobby';
      if (st.phase === 'menu') return 'menu';
      if (S.TYPED[st.mode] && st.phase === 'drawing') return st.drawer === myPid ? 'draw' : (st.solved || []).indexOf(myPid) >= 0 ? 'solved' : 'guess';
      if (S.TYPED[st.mode] && st.phase === 'reveal') return 'dreveal';
      if (S.SIMUL[st.mode] && st.phase === 'all') return picked != null || (st.answered || []).indexOf(myPid) >= 0 ? 'sent' : st.mode;
      if (S.SIMUL[st.mode] && st.phase === 'reveal') return 'sreveal';
      if (st.phase === 'question') return locked ? 'locked' : 'buzz';
      if (st.phase === 'answering') return st.buzzedBy === myPid ? (picked != null ? 'sent' : 'answer') : 'other';
      return st.phase;
    }
    function render(st) {
      var v = view(st);
      var k = v + '|' + st.qIndex + '|' + (st.buzzedBy || '') + '|' + (v === 'lobby' ? Object.keys(st.players).length : '') + '|' + (myRes || '') + '|' + (v === 'order' ? myOrd.join('') : '');
      if (k === key) { if (v === 'guess') updHint(st); return; }
      key = k; pad = null;
      var q = st.question || { text: '', choices: [] }, n = st.qIndex + 1;
      var by = st.buzzedBy && st.players[st.buzzedBy];
      var h = '';
      if (v === 'lobby') {
        h = '<div class="big-ava" style="--c:' + me.color + '">' + S.pic(me.avatar) + '</div><h2>أهلاً ' + esc(me.name) + '!</h2>' +
          (S.teamsOn && S.teamsOn(st) && (me.team === 0 || me.team === 1) ? '<p class="pteam" style="--t:' + S.TEAMS[me.team].c + '">' + S.TEAMS[me.team].i + ' أنت في ' + esc(S.TEAMS[me.team].n) + '</p>' : '') +
          '<p>انتظر المضيف يبدأ اللعبة</p><p>في الغرفة ' + Object.keys(st.players).length + ' لاعبين</p>';
      } else if (v === 'buzz') {
        h = '<p class="qmini">سؤال ' + n + ' من ' + st.total + '</p>' + (st.golden ? '<p class="gold-note">⭐ سؤال الذهب: النقاط دبل</p>' : '') + '<button class="buzzer" data-act="buzz">اضغط!</button>' +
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
        var ans = '<div class="answer-box">الجواب: ' + esc(q.choices[st.correct]) + (st.explain ? '<small class="explain">💡 ' + esc(st.explain) + '</small>' : '') + '</div>';
        var gm = st.golden ? 2 : 1;
        if (myRes === 'ok') h = '<p class="result ok">صح! +' + (100 * gm) + '</p>' + ans;
        else if (myRes === 'bad') h = '<p class="result bad">غلط، −' + (50 * gm) + '</p>' + ans;
        else {
          var w = st.picked && st.picked.ok && st.players[st.picked.pid];
          h = '<h2>' + (w ? esc(w.name) + ' جاوب صح' : 'محد جاوبه صح') + '</h2>' + ans;
        }
        h += '<p>انتظر السؤال الجاي</p>';
      } else if (v === 'tf') {
        h = '<p class="qmini">سؤال ' + n + ' من ' + st.total + (q.cat ? ' · ' + esc(q.cat) : '') + '</p>' + (st.golden ? '<p class="gold-note">⭐ سؤال الذهب: النقاط دبل</p>' : '') + '<p class="pstate">' + esc(q.text) + '</p>' +
          '<div class="ph-tf"><button class="yes" data-tf="0">✔ صح</button><button class="no" data-tf="1">✖ خطأ</button></div><div class="bar"><i></i></div>';
      } else if (v === 'order') {
        h = '<p class="qmini">سؤال ' + n + ' من ' + st.total + '</p><p class="pstate sm">' + esc(q.text) + '</p><p class="dnote">اضغطها بالترتيب من ١ إلى ٤</p><div class="ph-choices ph-ord">' +
          q.choices.map(function (c, i) {
            var at = myOrd.indexOf(i);
            return '<button data-ord="' + i + '"' + (at >= 0 ? ' class="on" disabled' : '') + '><span>' + (at >= 0 ? NUM[at] : '•') + '</span>' + esc(c) + '</button>';
          }).join('') + '</div>' + (myOrd.length ? '<button class="btn ghost" data-act="ordclear">امسح</button>' : '') + '<div class="bar"><i></i></div>';
      } else if (v === 'sreveal') {
        var r = (st.results || {})[myPid], cor = st.correct;
        var corTxt = st.mode === 'tf' ? (cor === 0 ? 'صح ✔' : 'خطأ ✖') : (cor || []).map(function (ci, k) { return NUM[k] + '. ' + esc(q.choices[ci]); }).join('<br>');
        h = (r && r.ok ? '<p class="result ok">صح! +' + r.delta + '</p>' : r && r.delta ? '<p class="result ok">قريب! ' + r.right + ' من ٤ صح، +' + r.delta + '</p>' : r && r.v != null ? '<p class="result bad">غلط</p>' : '<p class="result bad">ما لحقت تجاوب</p>') +
          '<div class="answer-box">' + (st.mode === 'tf' ? 'الجواب: ' : '') + corTxt + (st.explain ? '<small class="explain">💡 ' + esc(st.explain) + '</small>' : '') + '</div><p>انتظر السؤال الجاي</p>';
      } else if (v === 'menu') {
        h = '<div class="icon">🎲</div><h2>المضيف يختار اللعبة</h2><p>جهّز نفسك...</p>';
      } else if (v === 'draw') {
        h = '<p class="dword-ph">ارسم: <b>' + esc(st.secret ? st.secret.word : '') + '</b></p><p class="dnote">لا تكتب حروف ولا أرقام 😉</p>' +
          '<div class="dwrap">' + S.canvasHTML('ph') + '</div>' + S.toolsHTML() + '<div class="bar"><i></i></div>';
      } else if (v === 'guess') {
        var dr = st.players[st.drawer], md = st.mode;
        var top = md === 'pic' ? 'صورة ' + n + ' من ' + st.total : md === 'emoji' ? 'لغز ' + n + ' من ' + st.total + (st.clue && st.clue.cat ? ' · ' + esc(st.clue.cat) : '') : 'رسمة ' + n + ' من ' + st.total + ' · الرسّام ' + (dr ? esc(dr.name) : '');
        h = '<p class="qmini">' + top + '</p>' + (md === 'emoji' && st.clue ? '<div class="pemo">' + esc(st.clue.e) + '</div>' : '') + '<div class="hintbox">' + S.hintHTML(st.hint) + '</div>' +
          '<p>' + (md === 'pic' ? 'الصورة تبان شوي شوي على الشاشة، خمّن' : md === 'emoji' ? 'وش معنى هالإيموجيات؟' : 'شوف الرسمة على الشاشة وخمّن') + '</p><form class="pguess" autocomplete="off"><input maxlength="30" placeholder="وش هي؟" enterkeyhint="send">' +
          '<button class="btn gold">أرسل</button></form><p class="miss"></p><div class="bar"><i></i></div>';
      } else if (v === 'solved') {
        h = '<div class="icon">✅</div><p class="result ok">صح! ' + (myRes && myRes.indexOf('ok') === 0 && myRes.length > 2 ? '+' + myRes.slice(2) : '') + '</p><p>ننتظر الباقين يعرفونها</p>';
      } else if (v === 'dreveal') {
        var mine = st.drawer === myPid, got = (st.solved || []).indexOf(myPid) >= 0;
        h = '<div class="answer-box">' + (st.mode === 'draw' ? 'الكلمة' : 'الجواب') + ': ' + esc(st.word || '') + '</div><h2>' + (mine ? ((st.solved || []).length ? 'عرفها ' + st.solved.length + '، برافو عليك! 🎨' : 'محد عرفها هالمرة') : got ? 'عرفتها 👏' : 'فاتتك هالمرة') + '</h2><p>' + (st.mode === 'draw' ? 'انتظر الرسمة الجاية' : 'انتظر الجاي') + '</p>';
      } else if (v === 'final') {
        var ps = S.sortedPlayers(st), rank = 1;
        ps.forEach(function (p, i) { if (p.pid === myPid) rank = i + 1; });
        h = '<div class="icon">' + (rank === 1 ? '🏆' : rank <= 3 ? '🎉' : '🌙') + '</div><h2>' + (rank === 1 ? 'مبروك! أنت الفايز' : 'مركزك ' + rank + ' من ' + ps.length) +
          '</h2><p>نقاطك ' + me.score + '</p>';
        if (S.teamsOn && S.teamsOn(st) && (me.team === 0 || me.team === 1)) {
          var tt = S.teamTotals(st), mt = tt[me.team], ot = tt[1 - me.team];
          h += '<p class="pteam" style="--t:' + mt.c + '">' + mt.ic + ' ' + esc(mt.n) + ': ' + (mt.score > ot.score ? 'فريقك فاز! 🎉' : mt.score === ot.score ? 'تعادل 🤝' : 'فاز ' + esc(ot.n)) + '</p>';
        }
        var myB = (st.badges || []).filter(function (b) { return b.pid === myPid && S.BADGES && S.BADGES[b.id]; });
        if (myB.length) h += '<div class="pbadges">' + myB.map(function (b) { var m = S.BADGES[b.id]; return '<span>' + S.pic(m.i) + ' ' + esc(m.n) + '</span>'; }).join('') + '</div>';
      }
      body.innerHTML = h;
      if (v === 'draw') {
        pad = S.DrawPad(body.querySelector('.dcanvas'), { local: true, emit: function (m) { m.pid = myPid; t.send(m); } });
        S.bindTools(body.querySelector('.dtools'), pad);
      }
      if (v === 'guess') { var inp = body.querySelector('.pguess input'); if (inp && !opt.noFocus) inp.focus(); }
    }
    var pad = null, myOrd = [], NUM = ['١', '٢', '٣', '٤'];
    function updHint(st) { var hb = body.querySelector('.hintbox'); if (hb) hb.innerHTML = S.hintHTML(st.hint); }

    function fx(e) {
      if (e.kind === 'buzz' && e.pid === myPid) { again(flashEl, 'on'); vibrate([60, 40, 60]); if (sound) S.Sound.buzz(); }
      else if (e.kind === 'correct' && e.pid === myPid) { vibrate(80); if (sound) S.Sound.ok(); }
      else if (e.kind === 'wrong' && e.pid === myPid) { vibrate([200]); if (sound) S.Sound.bad(); }
      else if (e.kind === 'question' || e.kind === 'draw') { vibrate(30); }
      else if (e.kind === 'simulEnd') { var rr = (s && s.results || {})[myPid]; if (rr && rr.ok) { vibrate(80); if (sound) S.Sound.ok(); } else vibrate([150]); }
      else if ((e.kind === 'solved' || (e.kind === 'drawEnd' && e.delta)) && e.pid === myPid) { vibrate(80); if (sound) S.Sound.ok(); }
      else if (e.kind === 'miss' && e.pid === myPid) {
        var m = body.querySelector('.miss'); if (m) { m.textContent = '✗ لا، جرّب غيرها'; again(m, 'on'); }
        vibrate(40);
      }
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
    body.addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = e.target.querySelector('input');
      if (!t || !inp || !inp.value.trim()) return;
      t.send({ type: 'guess', pid: myPid, text: inp.value.trim() });
      inp.value = ''; inp.focus();
    });
    body.addEventListener('click', function (e) {
      var tb = e.target.closest('[data-tf]'), ob = e.target.closest('[data-ord]'), cb = e.target.closest('[data-act="ordclear"]');
      if (tb && t && picked == null) { picked = +tb.dataset.tf; t.send({ type: 'answer', pid: myPid, choice: picked }); if (s) render(s); return; }
      if (cb) { myOrd = []; if (s) render(s); return; }
      if (ob && t && picked == null) {
        var oi = +ob.dataset.ord;
        if (myOrd.indexOf(oi) < 0) myOrd.push(oi);
        if (myOrd.length === 4) { picked = 1; t.send({ type: 'answer', pid: myPid, order: myOrd.slice() }); }
        if (s) render(s);
        return;
      }
      var b = e.target.closest('[data-choice]');
      if (!b || !t || picked != null || b.disabled) return;
      picked = +b.dataset.choice;
      t.send({ type: 'answer', pid: myPid, choice: picked });
      if (s) render(s);
    });

    (function loop() {
      if (s && (s.phase === 'question' || s.phase === 'answering' || s.phase === 'drawing' || s.phase === 'all')) {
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

