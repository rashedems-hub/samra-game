/* شاشة المضيف: التلفزيون أو اللابتوب */
(function (S) {
  var L = ['أ', 'ب', 'ج', 'د'], C = 2 * Math.PI * 27, esc = S.esc;

  S.HostUI = function (stage, game, opt) {
    opt = opt || {};
    stage.innerHTML = S.skyHTML() + '<div class="host-root"></div><div class="confetti"></div><div class="fx-flash"></div><div class="fx-banner"></div><div class="fx-layer"></div><div class="notice-wrap"></div><div class="settings-wrap"></div>';
    var root = stage.querySelector('.host-root'), flashEl = stage.querySelector('.fx-flash'),
      bannerEl = stage.querySelector('.fx-banner'), layer = stage.querySelector('.fx-layer'), conf = stage.querySelector('.confetti'),
      noticeEl = stage.querySelector('.notice-wrap'), setEl = stage.querySelector('.settings-wrap');
    var s = null, lastEv = 0, lastTick = -1;
    /* وضع التجربة: أنت تجاوب من نفس الشاشة، ومعك لاعبين وهميين */
    var test = false, ME = 'me', BOTS = [
      { pid: 'bot1', name: 'أبو فهد', avatar: '🧔', skill: 0.6 },
      { pid: 'bot2', name: 'نورة', avatar: '🧕', skill: 0.5 }
    ], botTimers = [], botKey = '';
    function startTest() {
      if (test) return;
      test = true; game.noRecord = true;
      game.handle({ type: 'join', pid: ME, name: 'أنت', avatar: '🌙' });
      BOTS.forEach(function (b) { game.handle({ type: 'join', pid: b.pid, name: b.name, avatar: b.avatar }); });
    }
    function clearBots() { botTimers.forEach(clearTimeout); botTimers = []; }
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function isBot(pid) { return BOTS.some(function (b) { return b.pid === pid; }); }
    game.pickWord = function (pid, used) {
      if (!test || !isBot(pid)) return null;
      var keys = Object.keys(S.BOT_DRAWINGS).filter(function (k) { return used.indexOf(k) < 0; });
      return keys.length ? keys[Math.floor(Math.random() * keys.length)] : null;
    };
    function later(ms, q, fn) {
      botTimers.push(setTimeout(function () { var g = game.s; if (g.phase === 'drawing' && g.qIndex === q) fn(g); }, ms));
    }
    function scheduleDrawBots(st) {
      if (st.phase !== 'drawing') { clearBots(); botKey = ''; return; }
      var key = 'd' + st.qIndex;
      if (key === botKey) return;
      botKey = key; clearBots();
      var q = st.qIndex, word = game.word;
      if (isBot(st.drawer) && S.BOT_DRAWINGS[word]) {
        var at = 900;
        S.BOT_DRAWINGS[word].forEach(function (stroke, si) {
          for (var k = 0; k < stroke.p.length; k += 8) {
            (function (chunk) {
              later(at, q, function () { game.handle({ type: 'stroke', pid: st.drawer, sid: 'b' + q + '_' + si, c: stroke.c, w: stroke.w, p: chunk }); });
            })(stroke.p.slice(k, k + 10));
            at += 85;
          }
          at += 350;
        });
      }
      var drawing = st.mode === 'draw', win = st.window || 60000;
      var pool = drawing ? S.DRAW_WORDS : (st.mode === 'pic' ? S.PIC_BANK : S.EMOJI_BANK).map(function (o) { return o.a; });
      BOTS.forEach(function (b) {
        if (b.pid === st.drawer) return;
        var wrong = Math.floor(rnd(0, 3));
        for (var k = 0; k < wrong; k++) later(rnd(win * 0.1, win * 0.45), q, function () {
          var w = pool[Math.floor(Math.random() * pool.length)];
          if (w !== word) game.handle({ type: 'guess', pid: b.pid, text: w.split('|')[0] });
        });
        if (Math.random() < (drawing ? 0.8 : 0.7)) {
          var tryIt = function (g) {
            if (drawing && (!game.strokes || game.strokes.length < 2)) return later(5000, q, tryIt);
            game.handle({ type: 'guess', pid: b.pid, text: word.split('|')[0] });
          };
          later(drawing ? rnd(16000, 58000) : rnd(win * 0.3, win * 0.92), q, tryIt);
        }
      });
    }
    function scheduleSimulBots(st) {
      if (st.phase !== 'all') { clearBots(); botKey = ''; return; }
      var key = 's' + st.qIndex;
      if (key === botKey) return;
      botKey = key; clearBots();
      var q = st.qIndex, win = st.window || 12000;
      BOTS.forEach(function (b) {
        botTimers.push(setTimeout(function () {
          var g = game.s; if (g.phase !== 'all' || g.qIndex !== q || !game.q) return;
          var good = Math.random() < b.skill + 0.15, a = game.q.a;
          if (st.mode === 'tf') game.handle({ type: 'answer', pid: b.pid, choice: good ? a : 1 - a });
          else {
            var o = a.slice();
            if (!good) { var t = o[1]; o[1] = o[2]; o[2] = t; if (Math.random() < 0.5) { t = o[0]; o[0] = o[3]; o[3] = t; } }
            game.handle({ type: 'answer', pid: b.pid, order: o });
          }
        }, rnd(win * 0.25, win * 0.85)));
      });
    }
    function scheduleBots(st) {
      if (!test) return;
      if (S.TYPED[st.mode]) return scheduleDrawBots(st);
      if (S.SIMUL[st.mode]) return scheduleSimulBots(st);
      if (st.phase !== 'question') { if (st.phase !== 'answering') { clearBots(); botKey = ''; } return; }
      var key = st.qIndex + ':' + (st.locked || []).length;
      if (key === botKey) return;
      botKey = key; clearBots();
      var left = Math.max(0, st.deadline - Date.now());
      BOTS.forEach(function (b) {
        if ((st.locked || []).indexOf(b.pid) >= 0) return;
        if (Math.random() < 0.25) return; /* أحياناً ما يدري ويسكت */
        var at = Math.min(rnd(4500, 11000), Math.max(1200, left - 900));
        botTimers.push(setTimeout(function () {
          var g = game.s;
          if (g.phase !== 'question' || g.qIndex !== st.qIndex || g.locked.indexOf(b.pid) >= 0) return;
          game.handle({ type: 'buzz', pid: b.pid });
          botTimers.push(setTimeout(function () {
            var g2 = game.s;
            if (g2.phase !== 'answering' || g2.buzzedBy !== b.pid || !game.q) return;
            var n = game.q.choices.length, ch = game.q.a;
            if (Math.random() > b.skill) {
              var wrong = []; for (var i = 0; i < n; i++) if (i !== game.q.a && g2.wrongChoices.indexOf(i) < 0) wrong.push(i);
              if (wrong.length) ch = wrong[Math.floor(Math.random() * wrong.length)];
            }
            game.handle({ type: 'answer', pid: b.pid, choice: ch });
          }, rnd(1200, 2600)));
        }, at));
      });
    }
    var myOrd = [], myOrdQ = -1;
    function iCanAll(st) { return test && st.phase === 'all' && st.players[ME] && (st.answered || []).indexOf(ME) < 0; }
    function iCanAnswer(st) { return test && st.phase === 'question' && st.players[ME] && (st.locked || []).indexOf(ME) < 0; }

    stage.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      S.Sound.unlock(); S.Sound.startMusic();
      var a = b.dataset.act;
      if (a === 'start') game.menu();
      else if (a === 'mode') game.pick(b.dataset.id);
      else if (a === 'menu') game.menu();
      else if (a === 'test') startTest();
      else if (a === 'pick') {
        if (!iCanAnswer(game.s)) return;
        var ch = parseInt(b.dataset.i, 10);
        if ((game.s.wrongChoices || []).indexOf(ch) >= 0) return;
        game.handle({ type: 'buzz', pid: ME });
        if (game.s.phase === 'answering' && game.s.buzzedBy === ME) game.handle({ type: 'answer', pid: ME, choice: ch });
      }
      else if (a === 'tf') {
        if (!iCanAll(game.s)) return;
        game.handle({ type: 'answer', pid: ME, choice: parseInt(b.dataset.i, 10) });
      }
      else if (a === 'ord') {
        if (!iCanAll(game.s)) return;
        var oi = parseInt(b.dataset.i, 10);
        if (myOrd.indexOf(oi) >= 0) return;
        myOrd.push(oi);
        if (myOrd.length === 4) game.handle({ type: 'answer', pid: ME, order: myOrd.slice() });
        else render(game.s);
      }
      else if (a === 'ordclear') { myOrd = []; render(game.s); }
      else if (a === 'next') game.next();
      else if (a === 'again') game.restart();
      else if (a === 'mute') { S.Sound.toggle(); b.textContent = S.Sound.isMuted() ? '🔇' : '🔊'; }
      else if (a === 'music') { S.Sound.toggleMusic(); b.classList.toggle('off', !S.Sound.musicOn()); }
      else if (a === 'settings') settings(!setEl.querySelector('.settings:not(.wide)'));
      else if (a === 'settings-close') settings(false);
      else if (a === 'exit') exitAsk();
      else if (a === 'exit-menu') { settings(false); game.menu(); }
      else if (a === 'exit-home') { settings(false); if (S.goHome) S.goHome(); }
      else if (a === 'try-before') { settings(false); showNotice(S.Adhan.NOTES.before); }
      else if (a === 'try-adhan') { settings(false); showNotice(S.Adhan.NOTES.adhan); }
      else if (a === 'notice-close') showNotice(null);
      else if (a === 'fs') toggleFs();
      else if (a === 'teams') game.setTeams(!S.teamsOn(game.s));
      else if (a === 'swap') game.swapTeam(b.dataset.pid);
      else if (a === 'lb') { lbTab = b.dataset.t || lbTab; leaderboard(); }
      else if (a === 'lb-clear') { if (confirm('أكيد تبي تمسح سجل كل الليالي؟')) { S.Nights.clear(); leaderboard(); } }
      else if (a === 'family') family('');
      else if (a === 'feedback') { settings(false); S.Admin.feedbackUI(); }
      else if (a === 'admin') { settings(false); S.Admin.open(); }
      else if (a === 'fam-del') { S.Family.remove(parseInt(b.dataset.i, 10)); family(''); }
      else if (a === 'fam-add') famAdd();
    });

    stage.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!e.target.classList.contains('tguess')) return;
      var inp = e.target.querySelector('input');
      if (!inp || !inp.value.trim()) return;
      game.handle({ type: 'guess', pid: ME, text: inp.value });
      inp.value = ''; inp.focus();
    });
    game.onDraw = function (kind, d) {
      var cv = root.querySelector('.dcanvas'); if (!cv) return;
      if (kind === 'stroke') {
        var st = game.strokes[game.strokes.length - 1];
        if (st) S.paintStroke(cv.getContext('2d'), st, d.cont ? st.p.length - d.p.length - 2 : 0);
      } else S.repaint(cv, game.strokes);
    };

    var lastPhase = '', lastQ = -2;
    game.onChange = function (st) {
      s = st; render(st); fx(st); scheduleBots(st);
      if (st.phase !== lastPhase) {
        S.Sound.mood(st.phase);
        if (st.phase === 'reveal') { S.Sound.reveal(); speakReveal(st); }
        else if (st.phase === 'final' || st.phase === 'menu' || st.phase === 'lobby') S.Speak.stop();
        lastPhase = st.phase;
      }
      if ((st.phase === 'question' || st.phase === 'drawing' || st.phase === 'all') && st.qIndex !== lastQ) { lastQ = st.qIndex; lastTick = -1; S.Sound.question(); if (st.question && st.phase !== 'drawing') S.Speak.say(st.question.text); }
    };
    function soundBtns() {
      return '<div class="snd-btns"><button class="adhan-chip" data-act="settings">' + chipTxt + '</button><button class="mute-btn" data-act="settings" aria-label="الإعدادات">⚙️</button><button class="mute-btn music' + (S.Sound.musicOn() ? '' : ' off') + '" data-act="music" aria-label="الخلفية">🎶</button>' +
        '<button class="mute-btn" data-act="mute" aria-label="الصوت">' + (S.Sound.isMuted() ? '🔇' : '🔊') + '</button></div>';
    }

    function avatar(p) {
      return '<div class="av pop" style="--c:' + p.color + '"><span>' + S.pic(p.avatar) + '</span><b>' + esc(p.name) + '</b></div>';
    }
    function teamLobby(st, ps) {
      return '<div class="team-cols">' + S.teamTotals(st).map(function (t) {
        return '<div class="team-col" style="--t:' + t.c + '"><h4>' + t.ic + ' ' + esc(t.n) + ' <small>' + t.size + '</small></h4><div class="avatars">' +
          ps.filter(function (p) { return st.players[p.pid].team === t.i; }).map(function (p) {
            return '<div class="av pop tap" data-act="swap" data-pid="' + esc(p.pid) + '" style="--c:' + p.color + '"><span>' + S.pic(p.avatar) + '</span><b>' + esc(p.name) + '</b></div>';
          }).join('') + '</div></div>';
      }).join('') + '</div><p class="hint tswap">اضغط على أي لاعب عشان تنقله للفريق الثاني</p>';
    }
    function teamBar(st) {
      if (!S.teamsOn(st)) return '';
      var t = S.teamTotals(st), lead = t[0].score === t[1].score ? -1 : t[0].score > t[1].score ? 0 : 1;
      return '<div class="tbar">' + t.map(function (x) {
        return '<div class="tchip' + (lead === x.i ? ' lead' : '') + '" style="--t:' + x.c + '"><span>' + x.ic + ' ' + esc(x.n) + '</span><b>' + x.score + '</b></div>';
      }).join('') + '</div>';
    }
    function tdot(st, pid) {
      var p = st.players[pid];
      return S.teamsOn(st) && p && (p.team === 0 || p.team === 1) ? '<i class="tdot" style="background:' + S.TEAMS[p.team].c + '"></i>' : '';
    }
    /* زر الخروج: يطلع نافذة تأكيد، يا يرجع لقائمة الألعاب يا يطلع للصفحة الرئيسية */
    function exitBtn(cls) { return '<button class="exit-btn' + (cls ? ' ' + cls : '') + '" data-act="exit" aria-label="خروج"><span>✕</span>خروج</button>'; }
    function exitAsk() {
      var inGame = game.s.phase !== 'lobby' && game.s.phase !== 'menu';
      setEl.innerHTML = '<div class="settings confirm"><h2>' + (inGame ? 'تبي توقف اللعبة؟' : 'تبي تطلع؟') + '</h2>' +
        '<p class="set-note">' + (inGame ? 'تقدر ترجع لقائمة الألعاب وتختار لعبة ثانية، أو تطلع للصفحة الرئيسية.' : 'بترجع للصفحة الرئيسية، والغرفة هذي بتنقفل.') + '</p>' +
        '<div class="confirm-btns">' + (inGame ? '<button class="btn gold" data-act="exit-menu">قائمة الألعاب</button>' : '') +
        '<button class="btn ' + (inGame ? 'ghost' : 'gold') + '" data-act="exit-home">الصفحة الرئيسية</button>' +
        '<button class="btn ghost" data-act="settings-close">' + (inGame ? 'كمّل اللعب' : 'لا، خلني') + '</button></div></div>';
    }
    /* الشاشة الرئيسية: دعاء أو ذكر يتغيّر كل مرة، وتحته وقت الصلاة الجاية كبير */
    var duaPick = S.Dua ? S.Dua.pick() : null;
    function homeCard() {
      if (!S.Prayer) return '';
      var now = Date.now(), nx = S.Prayer.next(now), c = S.Adhan.city(), all = S.Prayer.today(now);
      return '<section class="home-card">' + (duaPick ? '<div class="dua"><p>' + esc(duaPick.t) + '</p><small>' + esc(duaPick.s) + '</small></div>' : '') +
        '<div class="pray-next"><span class="pn-lbl">الصلاة الجاية في ' + esc(c[1]) + '</span>' +
        '<b class="pn-name">' + esc(nx.n) + '</b><b class="pn-time">' + S.Adhan.fmt(nx.t) + '</b>' +
        '<span class="pn-left">' + S.Adhan.left(nx.t - now) + '</span></div>' +
        '<div class="pray-row">' + all.map(function (p) {
          return '<span class="' + (p.k === nx.k && Math.abs(p.t - nx.t) < 60000 ? 'on' : '') + '"><em>' + esc(p.n) + '</em>' + S.Adhan.fmt(p.t).replace(/ /g, '&nbsp;') + '</span>';
        }).join('') + '</div></section>';
    }
    function lobby(st) {
      var ps = S.sortedPlayers(st);
      var code = String(st.code).split('').map(function (d, i) { return '<span class="tile" style="animation-delay:' + (i * 0.12) + 's">' + esc(d) + '</span>'; }).join('');
      return exitBtn('corner') + soundBtns() + '<header class="brand"><h1 class="logo big">سمرة</h1><p class="sub">مسابقات ليالي رمضان، للعايلة والربع</p></header>' +
        '<div class="lobby"><section class="card join"><h2>ادخلوا من جوالاتكم</h2>' +
        '<div class="join-row">' + (opt.joinUrl ? '<div class="qr"></div>' : '') +
        '<div class="join-text"><p>' + esc(opt.joinText || 'امسحوا الرمز بالكاميرا، أو افتحوا الرابط واكتبوا رمز الغرفة.') + '</p>' +
        (opt.shortUrl ? '<p class="url" dir="ltr">' + esc(opt.shortUrl) + '</p>' : '') + '</div></div>' +
        '<p class="label">رمز الغرفة</p><div class="code" dir="ltr">' + code + '</div></section>' +
        '<section class="card players"><h2>اللاعبين <span class="count">' + ps.length + '</span></h2>' +
        (S.teamsOn(st) ? teamLobby(st, ps) : '<div class="avatars">' + ps.map(avatar).join('') + (ps.length < 12 ? '<div class="av empty"><span>؟</span><b>ننتظرك</b></div>' : '') + '</div>') +
        '<div class="lobby-tools"><button class="btn ghost sm-btn" data-act="teams">👥 لعب فرق: ' + (S.teamsOn(st) ? 'شغّال' : 'طافي') + '</button><button class="btn ghost sm-btn" data-act="lb">🏆 لوحة الليالي</button></div>' +
        '<button class="btn gold pulse" data-act="start"' + (ps.length ? '' : ' disabled') + '>ابدأ اللعبة</button>' +
        '<p class="hint">' + (test ? 'وضع التجربة شغال: أنت وأبو فهد ونورة. اضغط ابدأ' : ps.length ? 'لما يدخل الكل اضغط ابدأ' : 'تحتاج لاعب واحد على الأقل') + '</p>' +
        (test ? '' : '<button class="btn ghost test-btn" data-act="test">🧪 وضع تجربة: العب بروحك</button>') + '</section></div>';
    }
    function ring(ans) {
      return '<div class="ring' + (ans ? ' ans' : '') + '"><svg viewBox="0 0 68 68"><circle cx="34" cy="34" r="27" class="ring-bg"/>' +
        '<circle cx="34" cy="34" r="27" class="ring-fg" style="stroke-dasharray:' + C + ';stroke-dashoffset:0"/></svg><span class="ring-txt"></span></div>';
    }
    function ansPanel(head, x) {
      return '<div class="ans-reveal"><b>' + head + '</b>' + (x ? '<p class="explain">💡 ' + esc(x) + '</p>' : '') + '</div>';
    }
    function goldPill(st) { return st.golden ? '<span class="pill gold-pill">⭐ سؤال الذهب: النقاط دبل</span>' : ''; }
    function play(st) {
      var q = st.question || { text: '', choices: [] }, ps = S.sortedPlayers(st);
      var wrong = st.wrongChoices || [], locked = st.locked || [];
      var by = st.buzzedBy && st.players[st.buzzedBy];
      var choices = q.choices.map(function (c, i) {
        var cls = 'choice';
        if (st.phase === 'reveal') cls += i === st.correct ? ' correct' : (wrong.indexOf(i) >= 0 ? ' wrong' : ' dim');
        else if (wrong.indexOf(i) >= 0) cls += ' wrong';
        var tap = iCanAnswer(st) && wrong.indexOf(i) < 0;
        if (tap) cls += ' tap';
        return '<div class="' + cls + '"' + (tap ? ' data-act="pick" data-i="' + i + '"' : '') + '><span class="letter">' + L[i] + '</span><span>' + esc(c) + '</span></div>';
      }).join('');
      var status = '';
      if (iCanAnswer(st)) status = 'اضغط على الجواب الصح قبل لا يسبقونك!';
      else if (test && st.phase === 'question' && st.players[ME]) status = 'انقفل عليك هالسؤال، ننتظر الباقين';
      else if (st.phase === 'question') status = wrong.length || locked.length ? 'الجرس مفتوح لباقي اللاعبين' : 'اللي يضغط الجرس أول يجاوب';
      else if (st.phase === 'answering') status = by ? (st.buzzedBy === ME ? 'دورك تجاوب...' : 'الجواب عند ' + esc(by.name) + '...') : '';
      else if (st.phase === 'reveal') status = st.picked && st.picked.ok && st.players[st.picked.pid] ?
        (st.picked.pid === ME ? 'صح عليك!' : 'جواب صح من ' + esc(st.players[st.picked.pid].name) + '!') : 'محد جابها هالمرة';
      var panel = st.phase === 'reveal' ? ansPanel('✅ الإجابة الصحيحة: ' + esc(q.choices[st.correct]), st.explain) : '';
      var last = st.qIndex + 1 >= st.total;
      var action = st.phase === 'reveal' ? '<button class="btn gold" data-act="next">' + (last ? 'النتيجة النهائية' : 'السؤال التالي') + '</button>' : '';
      var timed = st.phase === 'question' || st.phase === 'answering';
      return '<div class="topbar">' + exitBtn() + '<span class="logo sm">سمرة</span><span class="pill">' + esc(S.modeById(st.mode).name) + '</span>' +
        '<span class="pill soft">سؤال ' + (st.qIndex + 1) + ' من ' + st.total + '</span>' + goldPill(st) + '<span class="grow"></span>' +
        (timed ? ring(st.phase === 'answering') : '') +
        soundBtns() + '</div>' +
        '<div class="play"><section class="qcard ' + st.phase + '">' + (q.cat ? '<span class="cat">' + esc(q.cat) + '</span>' : '') + '<p class="qtext">' + esc(q.text) + '</p><div class="choices">' + choices + '</div>' + panel +
        '<div class="status-row"><p class="status">' + status + '</p>' + action + '</div></section>' +
        '<aside class="board"><h3>النقاط</h3>' + teamBar(st) + ps.map(function (p, i) {
          var cls = 'row' + (st.phase === 'answering' && st.buzzedBy === p.pid ? ' buzzing' : '') +
            (st.phase !== 'reveal' && locked.indexOf(p.pid) >= 0 ? ' locked' : '');
          return '<div class="' + cls + '" style="--c:' + p.color + '"><span class="rank">' + (i + 1) + '</span><span class="ava">' + S.pic(p.avatar) +
            '</span><span class="nm">' + tdot(st, p.pid) + esc(p.name) + '</span><span class="sc">' + p.score + '</span></div>';
        }).join('') + '</aside></div>';
    }
    function final(st) {
      var ps = S.sortedPlayers(st), top = ps.slice(0, 3);
      var pod = [1, 0, 2].filter(function (i) { return top[i]; }).map(function (i) {
        var p = top[i];
        return '<div class="pod p' + (i + 1) + '" style="--c:' + p.color + '"><div class="ava big">' + S.pic(p.avatar) + '</div><b>' + esc(p.name) +
          '</b><span class="sc">' + p.score + '</span><div class="block">' + (i + 1) + '</div></div>';
      }).join('');
      var teams = S.teamsOn(st), tt = teams ? S.teamTotals(st) : null, tw = tt && tt[0].score !== tt[1].score ? tt[tt[0].score > tt[1].score ? 0 : 1] : null;
      var sub = teams ? (tw ? 'الفايز: ' + tw.ic + ' ' + esc(tw.n) + ' 🏆' : 'تعادل بين الفريقين 🤝') : (top[0] ? 'الفايز: ' + esc(top[0].name) + ' 🏆' : '');
      var tres = teams ? '<div class="team-final">' + tt.map(function (t) {
        return '<div class="tfin' + (tw && tw.i === t.i ? ' win' : '') + '" style="--t:' + t.c + '"><span>' + t.ic + ' ' + esc(t.n) + '</span><b>' + t.score + '</b></div>';
      }).join('') + '</div>' : '';
      var bd = (st.badges || []).map(function (b) {
        var p = st.players[b.pid], m = S.BADGES[b.id]; if (!p || !m) return '';
        return '<div class="badge"><span class="bi">' + S.pic(m.i) + '</span><b>' + esc(m.n) + '</b><small>' + S.pic(p.avatar) + ' ' + esc(p.name) + '</small><em>' + esc(b.d) + '</em></div>';
      }).join('');
      return soundBtns() + '<header class="brand sm"><h1 class="logo">سمرة</h1><p class="sub">' + sub + '</p></header>' + tres +
        '<div class="podium' + (teams ? ' short' : '') + '">' + pod + '</div><div class="rest">' + ps.slice(3).map(function (p, i) {
          return '<span>' + (i + 4) + '. ' + esc(p.name) + ' (' + p.score + ')</span>';
        }).join('') + '</div>' + (bd ? '<div class="badges">' + bd + '</div>' : '') +
        '<div class="center final-btns"><button class="btn gold" data-act="again">العب مرة ثانية</button><button class="btn ghost" data-act="menu">غيّر اللعبة</button><button class="btn ghost" data-act="lb">🏆 لوحة الليالي</button></div>';
    }
    function menu(st) {
      var n = Object.keys(st.players).length;
      S.Family.sync();
      return exitBtn('corner') + soundBtns() + '<header class="brand sm"><h1 class="logo">سمرة</h1><p class="sub">وش نلعب الحين؟</p></header><div class="modes">' +
        S.MODES.map(function (m) {
          var ok = m.ready && n >= (m.min || 1), fam = m.id === 'family' && !m.ready;
          return '<button class="mode' + (ok ? '' : ' off') + '"' + (ok ? ' data-act="mode" data-id="' + m.id + '"' : fam ? ' data-act="family"' : ' disabled') + '><span class="mi">' + S.pic(m.icon) +
            '</span><b>' + esc(m.name) + '</b><small>' + (fam ? 'اضغط واكتبوا ٣ أسئلة' : !m.ready ? esc(m.offText || 'قريباً') : ok ? esc(m.desc) : 'تحتاج لاعبين اثنين على الأقل') + '</small></button>';
        }).join('') + '</div>' + homeCard();
    }
    /* شاشة الرسم: تنبني مرة لكل رسمة، وبعدها نحدّث الأجزاء بس عشان ما تنمسح اللوحة */
    var drawKey = '', belowKey = '';
    function drawBoard(st) {
      var ps = S.sortedPlayers(st), solved = st.solved || [];
      return '<h3>النقاط</h3>' + teamBar(st) + ps.map(function (p, i) {
        var mark = p.pid === st.drawer ? ' ✏️' : solved.indexOf(p.pid) >= 0 ? ' ✅' : '';
        return '<div class="row' + (p.pid === st.drawer ? ' buzzing' : '') + '" style="--c:' + p.color + '"><span class="rank">' + (i + 1) + '</span><span class="ava">' + S.pic(p.avatar) +
          '</span><span class="nm">' + tdot(st, p.pid) + esc(p.name) + mark + '</span><span class="sc">' + p.score + '</span></div>';
      }).join('') + '<h3 class="fh">التخمينات</h3><div class="feed">' + (st.feed || []).slice().reverse().map(function (f) {
        var p = st.players[f.pid]; if (!p) return '';
        return f.ok ? '<p class="ok">✅ ' + (f.pid === ME ? 'عرفتها!' : esc(p.name) + ' عرفها!') + '</p>' : '<p><b>' + esc(p.name) + ':</b> ' + esc(f.text) + '</p>';
      }).join('') + '</div>';
    }
    function drawBelow(st) {
      var drawer = st.players[st.drawer];
      if (st.phase === 'reveal') {
        var n = (st.solved || []).length, last = st.qIndex + 1 >= st.total, all = Object.keys(st.players).length - (st.drawer ? 1 : 0);
        return '<p class="status">' + (n ? 'عرفها ' + n + ' من ' + all : 'محد عرفها هالمرة') + '</p>' +
          '<button class="btn gold" data-act="next">' + (last ? 'النتيجة النهائية' : st.mode === 'draw' ? 'الرسمة التالية' : 'التالي') + '</button>';
      }
      if (test && st.drawer === ME) return '<p class="dmine">ارسم: <b>' + esc(st.secret ? st.secret.word : '') + '</b></p>' + S.toolsHTML();
      if (test && (st.solved || []).indexOf(ME) >= 0) return '<p class="status">✅ عرفتها! ننتظر الباقين</p>';
      if (test) return '<form class="tguess"><input maxlength="30" placeholder="اكتب تخمينك هنا..." autocomplete="off"><button class="btn gold">خمّن</button></form>';
      return '<p class="status">' + (drawer || st.mode !== 'draw' ? 'اكتبوا تخمينكم من جوالاتكم' : '') + '</p>';
    }
    var UNIT = { draw: 'رسمة', pic: 'صورة', emoji: 'لغز' };
    function clueHTML(st) {
      var c = st.clue || { e: '' };
      if (st.mode === 'pic') return '<div class="clue pic"><span class="pglyph" style="--fx:' + (c.fx || 0) + '%;--fy:' + (c.fy || 0) + '%">' + S.pic(c.e) + '</span></div>';
      return '<div class="clue emo"><span class="eglyph">' + esc(c.e) + '</span></div>';
    }
    function drawScreen(st) {
      var drawer = st.players[st.drawer], who = st.drawer === ME ? 'دورك بالرسم' : 'الرسّام: ' + (drawer ? esc(drawer.name) : '');
      var lead = st.mode === 'pic' ? '🔍 وش الصورة؟' : st.mode === 'emoji' ? '😎 وش معناها؟' + (st.clue && st.clue.cat ? ' <small class="ccat">' + esc(st.clue.cat) + '</small>' : '') : '🎨 ' + who;
      var head = st.phase === 'reveal' ? '<span class="dwho">' + (st.mode === 'draw' ? 'الكلمة' : 'الجواب') + ': <b class="dword">' + esc(st.word) + '</b></span>' :
        '<span class="dwho">' + lead + '</span><span class="dhint-wrap">' + S.hintHTML(st.hint) + '</span>';
      return '<div class="topbar">' + exitBtn() + '<span class="logo sm">سمرة</span><span class="pill">' + esc(S.modeById(st.mode).name) + '</span>' +
        '<span class="pill soft">' + (UNIT[st.mode] || '') + ' ' + (st.qIndex + 1) + ' من ' + st.total + '</span><span class="grow"></span>' +
        (st.phase === 'drawing' ? ring(false) : '') + soundBtns() + '</div>' +
        '<div class="play draw"><section class="dcard ' + st.phase + '"><div class="dhead">' + head + '</div>' +
        '<div class="dwrap">' + (st.mode === 'draw' ? S.canvasHTML() : clueHTML(st)) + '</div><div class="dbelow">' + drawBelow(st) + '</div></section>' +
        '<aside class="board">' + drawBoard(st) + '</aside></div>';
    }
    /* الصورة تبدأ مقرّبة ومغبّشة، وكل شوي تبعد وتوضح */
    var lastPicStep = -1;
    function picZoom(st) {
      var g = root.querySelector('.pglyph'); if (!g) return;
      var step = 6;
      if (st.phase === 'drawing') {
        var left = Math.max(0, st.deadline - Date.now()), prog = 1 - left / (st.window || 1);
        step = Math.min(5, Math.floor(prog * 6));
      }
      if (step === lastPicStep) return;
      var r = 1 - step / 6, first = lastPicStep === -1;
      lastPicStep = step;
      if (first) g.style.transition = 'none';
      g.style.transform = 'scale(' + (1 + 6 * Math.pow(r, 1.4)).toFixed(2) + ')';
      g.style.transformOrigin = (50 + (parseFloat(g.style.getPropertyValue('--fx')) || 0)) + '% ' + (50 + (parseFloat(g.style.getPropertyValue('--fy')) || 0)) + '%';
      g.style.filter = 'blur(' + (14 * Math.pow(r, 1.5)).toFixed(1) + 'px)';
      if (first) { void g.offsetWidth; g.style.transition = ''; }
    }
    function renderDraw(st) {
      var key = st.qIndex + ':' + st.phase, bk = st.phase + ':' + ((st.solved || []).indexOf(ME) >= 0);
      if (key !== drawKey) {
        drawKey = key; belowKey = bk;
        root.innerHTML = drawScreen(st);
        var cv = root.querySelector('.dcanvas');
        if (cv) S.repaint(cv, game.strokes);
        lastPicStep = -1; picZoom(st);
        if (test && st.drawer === ME && st.phase === 'drawing') {
          var pad = S.DrawPad(cv, { emit: function (m) { m.pid = ME; game.handle(m); }, prefix: 'me' });
          S.bindTools(root.querySelector('.dtools'), pad);
        }
        var inp = root.querySelector('.tguess input'); if (inp) inp.focus();
        return;
      }
      var hw = root.querySelector('.dhint-wrap'); if (hw) hw.innerHTML = S.hintHTML(st.hint);
      var bd = root.querySelector('.board'); if (bd) bd.innerHTML = drawBoard(st);
      if (bk !== belowKey) { belowKey = bk; root.querySelector('.dbelow').innerHTML = drawBelow(st); }
    }
    var NUM = ['١', '٢', '٣', '٤'];
    function simulScreen(st) {
      var q = st.question || { text: '', choices: [] }, ps = S.sortedPlayers(st), ans = st.answered || [], res = st.results || {};
      var rev = st.phase === 'reveal', tf = st.mode === 'tf';
      if (st.qIndex !== myOrdQ) { myOrdQ = st.qIndex; myOrd = []; }
      var body = '';
      if (tf) {
        body = '<div class="tf-btns">' + ['صح', 'خطأ'].map(function (c, i) {
          var cls = 'tfb ' + (i ? 'no' : 'yes');
          if (rev) cls += i === st.correct ? ' correct' : ' dim';
          var tap = iCanAll(st);
          if (tap) cls += ' tap';
          return '<div class="' + cls + '"' + (tap ? ' data-act="tf" data-i="' + i + '"' : '') + '><span class="tfi">' + (i ? '✖' : '✔') + '</span>' + c + '</div>';
        }).join('') + '</div>';
      } else if (rev) {
        body = '<div class="ord-list">' + st.correct.map(function (ci, k) {
          return '<div class="ord correct"><span class="letter">' + NUM[k] + '</span><span>' + esc(q.choices[ci]) + '</span></div>';
        }).join('') + '</div>';
      } else {
        var mine = iCanAll(st);
        body = '<div class="ord-list">' + q.choices.map(function (c, i) {
          var at = myOrd.indexOf(i), cls = 'ord' + (at >= 0 ? ' chosen' : mine ? ' tap' : '');
          return '<div class="' + cls + '"' + (mine && at < 0 ? ' data-act="ord" data-i="' + i + '"' : '') + '><span class="letter">' + (at >= 0 ? NUM[at] : L[i]) + '</span><span>' + esc(c) + '</span></div>';
        }).join('') + '</div>' + (mine && myOrd.length ? '<button class="btn ghost sm-btn" data-act="ordclear">امسح وابدأ من جديد</button>' : '');
      }
      var n = 0; Object.keys(res).forEach(function (k) { if (res[k].ok) n++; });
      var status;
      if (rev) status = n ? 'جاوب صح ' + n + ' من ' + ps.length : 'محد جابها صح!';
      else if (iCanAll(st)) status = tf ? 'صح ولا خطأ؟ جاوب بسرعة، الأسرع ياخذ نقاط أكثر' : 'اضغط الأشياء بالترتيب الصح، من ١ إلى ٤';
      else status = 'جاوب ' + ans.length + ' من ' + ps.length + (test ? '، ننتظر الباقين' : '. جاوبوا من جوالاتكم');
      if (rev) body += tf ? ansPanel(st.correct === 0 ? '✅ العبارة صحيحة' : '❌ العبارة خطأ', st.explain) : (st.explain ? ansPanel('هذا الترتيب الصحيح', st.explain) : '');
      var last = st.qIndex + 1 >= st.total;
      var action = rev ? '<button class="btn gold" data-act="next">' + (last ? 'النتيجة النهائية' : 'السؤال التالي') + '</button>' : '';
      return '<div class="topbar">' + exitBtn() + '<span class="logo sm">سمرة</span><span class="pill">' + esc(S.modeById(st.mode).name) + '</span>' +
        '<span class="pill soft">سؤال ' + (st.qIndex + 1) + ' من ' + st.total + '</span>' + goldPill(st) + '<span class="grow"></span>' +
        (rev ? '' : ring(false)) + soundBtns() + '</div>' +
        '<div class="play"><section class="qcard simul ' + st.phase + '">' + (q.cat ? '<span class="cat">' + esc(q.cat) + '</span>' : '') +
        '<p class="qtext' + (tf ? ' tfq' : '') + '">' + esc(q.text) + '</p>' + body +
        '<div class="status-row"><p class="status">' + status + '</p>' + action + '</div></section>' +
        '<aside class="board"><h3>النقاط</h3>' + teamBar(st) + ps.map(function (p, i) {
          var r = res[p.pid], mark = rev ? (r && r.ok ? ' ✅' : r && r.delta ? ' ½' : ' ❌') : ans.indexOf(p.pid) >= 0 ? ' ✔️' : '';
          return '<div class="row" style="--c:' + p.color + '"><span class="rank">' + (i + 1) + '</span><span class="ava">' + S.pic(p.avatar) +
            '</span><span class="nm">' + tdot(st, p.pid) + esc(p.name) + mark + '</span><span class="sc">' + (rev && r && r.delta ? '<small class="plus">+' + r.delta + '</small> ' : '') + p.score + '</span></div>';
        }).join('') + '</aside></div>';
    }
    /* وقت المغرب والتذكير */
    var chipTxt = '', shown = {}, curNotice = null;
    function nextMaghrib(now) {
      var mg = S.Adhan.maghrib(now);
      return now > mg + 40 * 60000 ? S.Adhan.maghrib(now + 86400000) : mg;
    }
    function adhanTick() {
      var now = Date.now(), mg = nextMaghrib(now), c = S.Adhan.city();
      chipTxt = '🌙 <span class="ac-city">المغرب في ' + esc(c[1]) + ' </span>' + S.Adhan.fmt(mg) + (mg > now ? '<span class="ac-left"> · ' + S.Adhan.left(mg - now) + '</span>' : '');
      var el = root.querySelector('.adhan-chip'); if (el) el.innerHTML = chipTxt;
      var hc = root.querySelector('.home-card'); if (hc) hc.outerHTML = homeCard();
      if (!S.Adhan.active()) return;
      if (now >= mg - 10 * 60000 && now < mg && !shown['b' + mg]) { shown['b' + mg] = 1; showNotice(S.Adhan.NOTES.before); }
      if (now >= mg && now < mg + 20 * 60000 && !shown['a' + mg]) { shown['a' + mg] = 1; showNotice(S.Adhan.NOTES.adhan); }
    }
    function showNotice(n) {
      curNotice = n;
      noticeEl.innerHTML = n ? '<div class="notice ' + n.kind + '"><h2>' + esc(n.title) + '</h2>' + n.lines.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') +
        '<small>' + esc(n.src) + '</small><button class="btn gold" data-act="notice-close">تمام</button></div>' : '';
      if (n) S.Sound.chime();
      if (game.notice) game.notice(n ? { kind: n.kind, title: n.title, lines: n.lines, src: n.src } : null);
    }
    function fsOk() { var d = document.documentElement; return !!(d.requestFullscreen || d.webkitRequestFullscreen); }
    function toggleFs() {
      var d = document, el = d.documentElement;
      if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else if (el.requestFullscreen) el.requestFullscreen(); else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    }
    function opts(list, cur) { return list.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>'; }).join(''); }
    function settings(open) {
      if (!open) { setEl.innerHTML = ''; return; }
      setEl.innerHTML = '<div class="settings"><h2>⚙️ الإعدادات</h2>' +
        '<label>مدينتك (لأوقات الصلاة)<select data-set="city">' + opts(S.Adhan.CITIES, S.Adhan.city()[0]) + '</select></label>' +
        '<label>تذكير الفطور<select data-set="remind">' + opts([['ramadan', 'في رمضان بس'], ['always', 'كل يوم'], ['off', 'طافي']], S.Adhan.mode()) + '</select></label>' +
        (S.Speak.ok() ? '<label>قراءة السؤال بصوت<select data-set="tts">' + opts([['1', 'شغّالة'], ['0', 'طافية']], S.Speak.on() ? '1' : '0') + '</select></label>' : '') +
        '<div class="set-btns"><button class="btn ghost" data-act="family">👨‍👩‍👧 أسئلة العايلة (' + S.Family.list().length + ')</button><button class="btn ghost" data-act="lb">🏆 لوحة الليالي</button></div>' +
        (S.Admin ? '<div class="set-btns"><button class="btn ghost" data-act="feedback">💬 أرسل اقتراح</button>' + (S.Admin.role ? '<button class="btn gold" data-act="admin">🛠️ لوحة التحكم</button>' : '') + '</div>' : '') +
        '<div class="set-btns"><button class="btn ghost" data-act="try-before">جرّب تذكير الفطور</button><button class="btn ghost" data-act="try-adhan">جرّب تنبيه الأذان</button>' +
        (fsOk() ? '<button class="btn ghost" data-act="fs">⛶ ملء الشاشة</button>' : '') + '</div>' +
        '<p class="set-note">وقت المغرب محسوب فلكياً لمدينتك، وممكن يفرق دقيقة عن تقويم أم القرى. التذكير يطلع قبل الأذان بعشر دقايق.</p>' +
        '<button class="btn gold" data-act="settings-close">تمام</button></div>';
    }
    stage.addEventListener('change', function (e) {
      var k = e.target.dataset && e.target.dataset.set; if (!k) return;
      if (k === 'city') S.Adhan.setCity(e.target.value);
      else if (k === 'remind') S.Adhan.setMode(e.target.value);
      else if (k === 'style') S.Sound.setStyle(e.target.value);
      else if (k === 'tts') { S.Speak.set(e.target.value === '1'); if (e.target.value === '1') S.Speak.say('أهلاً بكم في سمرة'); }
      adhanTick();
    });
    document.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'Escape') { settings(false); if (curNotice) showNotice(null); return; }
      if ((e.key === ' ' || e.key === 'Enter') && game.s.phase === 'reveal' && !setEl.innerHTML) { e.preventDefault(); game.next(); }
    });
    setInterval(adhanTick, 15000);
    adhanTick();

    /* قراءة الجواب الصح بصوت لما ينكشف */
    function speakReveal(st) {
      var q = st.question || {}, t = '';
      if (S.TYPED[st.mode]) t = (st.mode === 'draw' ? 'الكلمة: ' : 'الجواب: ') + (st.word || '');
      else if (st.mode === 'tf') t = st.correct === 0 ? 'العبارة صحيحة' : 'العبارة خطأ';
      else if (st.mode === 'order') t = 'الترتيب الصحيح: ' + (st.correct || []).map(function (ci) { return q.choices[ci]; }).join('، ثم ');
      else if (q.choices && st.correct != null) t = 'الإجابة الصحيحة: ' + q.choices[st.correct];
      if (st.explain) t += '. ' + st.explain;
      S.Speak.say(t);
    }
    /* لوحة الليالي ومسابقة رمضان */
    var lbTab = 'night';
    function lbRows(rows, night) {
      if (!rows.length) return '<p class="lb-empty">ما فيه نتايج للحين. العبوا جولة وارجعوا هنا.</p>';
      return '<div class="lb-table"><div class="lb-row lb-head"><span>#</span><span>اللاعب</span><span>النقاط</span><span>' + (night ? 'فاز بجولات' : 'فاز بليالي') +
        '</span><span>' + (night ? 'جولات' : 'ليالي') + '</span><span>أوسمة</span></div>' + rows.slice(0, 12).map(function (r, i) {
          return '<div class="lb-row' + (i === 0 ? ' first' : '') + '"><span>' + (i === 0 ? '👑' : i + 1) + '</span><span class="lb-nm">' + S.pic(r.av || '') + ' ' + esc(r.name) +
            '</span><span class="lb-pts">' + r.pts + '</span><span>' + (night ? r.wins : r.won) + '</span><span>' + (night ? r.games : r.nights) + '</span><span>' + (r.b ? '🏅' + r.b : '-') + '</span></div>';
        }).join('') + '</div>';
    }
    function leaderboard() {
      var body = '', head = '';
      if (lbTab === 'ramadan') {
        var R = S.Nights.ramadan();
        if (!R) {
          var nx = S.Nights.nextRamadan();
          head = '<p class="lb-note">🌙 المسابقة تبدأ لحالها من أول ليلة في رمضان' + (nx ? '، تقريباً مساء ' + esc(nx) : '') +
            '. كل ليلة تلعبونها تنحسب، واللي يجمع أكثر نقاط في الشهر هو بطل رمضان.</p>';
        } else if (R.live) {
          head = '<p class="lb-note">🌙 ليلة ' + R.night + ' من رمضان ' + R.y + ' هـ · ' + (R.night >= 29 ? 'آخر الليالي، والبطل يبان الليلة!' : 'باقي ' + (30 - R.night) + ' ليلة') + '</p>';
        } else {
          head = '<p class="lb-note">انتهت مسابقة رمضان ' + R.y + ' هـ' + (R.rows[0] ? ' · 👑 بطل رمضان: <b>' + esc(R.rows[0].name) + '</b>' : '') + '</p>';
        }
        body = R ? lbRows(R.rows, false) : '';
      } else if (lbTab === 'all') body = lbRows(S.Nights.all(), false);
      else {
        var h = S.Nights.tonightHijri();
        head = h && h.m === 9 ? '<p class="lb-note">🌙 ليلة ' + h.d + ' من رمضان</p>' : '';
        body = lbRows(S.Nights.tonight(), true);
      }
      var tabs = [['night', 'الليلة'], ['ramadan', 'مسابقة رمضان'], ['all', 'كل الليالي']].map(function (t) {
        return '<button class="lb-tab' + (t[0] === lbTab ? ' on' : '') + '" data-act="lb" data-t="' + t[0] + '">' + t[1] + '</button>';
      }).join('');
      setEl.innerHTML = '<div class="settings wide lb"><h2>🏆 لوحة الليالي</h2><div class="lb-tabs">' + tabs + '</div>' + head + body +
        '<p class="set-note">السجل محفوظ على هالجهاز. خلوا كل واحد يدخل بنفس اسمه كل ليلة عشان تنجمع نقاطه. جولات وضع التجربة ما تنحسب.</p>' +
        '<div class="set-btns"><button class="btn gold" data-act="settings-close">تمام</button><button class="btn ghost" data-act="lb-clear">مسح السجل</button></div></div>';
    }
    /* أسئلة العايلة */
    function family(err, keep) {
      var l = S.Family.list(), k = keep || { q: '', c: ['', '', '', ''], a: 0, x: '' };
      var list = l.length ? '<div class="fam-list">' + l.map(function (q, i) {
        return '<div class="fam-q"><span><b>' + (i + 1) + '. ' + esc(q.q) + '</b><small>✅ ' + esc(q.c[q.a]) + '</small></span><button class="fam-del" data-act="fam-del" data-i="' + i + '" aria-label="احذف">🗑️</button></div>';
      }).join('') + '</div>' : '<p class="lb-empty">ما فيه أسئلة للحين. اكتبوا أول سؤال تحت.</p>';
      setEl.innerHTML = '<div class="settings wide fam"><h2>👨‍👩‍👧 أسئلة العايلة <small>(' + l.length + ')</small></h2>' +
        '<p class="set-note">اكتبوا أسئلة عنكم وعن ذكرياتكم، وتطلع لكم لعبة «أسئلة العايلة» لما يصير عندكم ٣ أسئلة أو أكثر. تنحفظ على هالجهاز.</p>' + list +
        '<div class="fam-form"><label>السؤال<input data-f="q" maxlength="120" placeholder="مثال: مين أكبر واحد في العايلة؟" value="' + esc(k.q) + '"></label>' +
        '<p class="fam-tip">اكتب خيارين أو أكثر، واضغط الدائرة جنب الجواب الصح</p>' +
        [0, 1, 2, 3].map(function (i) {
          return '<div class="fam-c"><input type="radio" name="famok" value="' + i + '"' + (k.a === i ? ' checked' : '') + ' aria-label="الجواب الصح"><input data-f="c" data-i="' + i + '" maxlength="40" placeholder="الخيار ' + (i + 1) + '" value="' + esc(k.c[i] || '') + '"></div>';
        }).join('') +
        '<label>شرح يطلع بعد الجواب (اختياري)<input data-f="x" maxlength="120" value="' + esc(k.x) + '"></label>' +
        (err ? '<p class="fam-err">' + esc(err) + '</p>' : '') + '</div>' +
        '<div class="set-btns"><button class="btn gold" data-act="fam-add">➕ أضف السؤال</button><button class="btn ghost" data-act="settings">رجوع للإعدادات</button><button class="btn ghost" data-act="settings-close">سكّر</button></div></div>';
    }
    function famAdd() {
      var g = function (sel) { return setEl.querySelector(sel); };
      var q = (g('[data-f=q]').value || '').trim(), x = (g('[data-f=x]').value || '').trim();
      var raw = [0, 1, 2, 3].map(function (i) { return (g('[data-f=c][data-i="' + i + '"]').value || '').trim(); });
      var okEl = g('input[name=famok]:checked'), ai = okEl ? parseInt(okEl.value, 10) : 0;
      var keep = { q: q, c: raw, a: ai, x: x };
      if (!q) return family('اكتب السؤال أول', keep);
      var c = [], a = -1;
      raw.forEach(function (v, i) { if (v) { if (i === ai) a = c.length; c.push(v); } });
      if (c.length < 2) return family('تحتاج خيارين على الأقل', keep);
      if (a < 0) return family('اختر الجواب الصح بالدائرة جنب خيار مكتوب', keep);
      S.Family.add({ q: q, c: c, a: a, x: x });
      family('');
      var f = setEl.querySelector('[data-f=q]'); if (f) f.focus();
      if (game.s.phase === 'menu') render(game.s);
    }

    function render(st) {
      if (S.SIMUL[st.mode] && (st.phase === 'all' || st.phase === 'reveal')) { drawKey = ''; root.innerHTML = simulScreen(st); return; }
      if (S.TYPED[st.mode] && (st.phase === 'drawing' || st.phase === 'reveal')) return renderDraw(st);
      drawKey = '';
      root.innerHTML = st.phase === 'lobby' ? lobby(st) : st.phase === 'menu' ? menu(st) : st.phase === 'final' ? final(st) : play(st);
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
      if (e.kind === 'buzz') { again(flashEl, 'on'); bannerEl.innerHTML = e.pid === ME ? '🔔 الجرس لك!' : '🔔 الجرس لـ' + nm + '!'; again(bannerEl, 'on'); S.Sound.buzz(); }
      else if (e.kind === 'correct') { float('+100 ' + nm, 'ok'); S.Sound.ok(); confetti(36); }
      else if (e.kind === 'wrong') { float('−50 ' + nm, 'bad'); S.Sound.bad(); var q = root.querySelector('.qcard'); if (q) again(q, 'shake'); }
      else if (e.kind === 'timeout') { float('خلص وقت ' + nm, 'bad'); S.Sound.timeup(); }
      else if (e.kind === 'nobody') { bannerEl.innerHTML = 'محد ضغط! خلص الوقت'; again(bannerEl, 'on'); S.Sound.timeup(); }
      else if (e.kind === 'join') { S.Sound.join(); }
      else if (e.kind === 'simulEnd') {
        var me = st.results && st.results[ME];
        bannerEl.innerHTML = test && me ? (me.ok ? '✅ صح عليك! +' + me.delta : me.delta ? '👌 قريب! +' + me.delta : '❌ فاتتك') : e.n ? '✅ جاوب صح ' + e.n : 'محد جابها!';
        again(bannerEl, 'on');
        if (e.n) { S.Sound.ok(); confetti(24); } else S.Sound.bad();
      }
      else if (e.kind === 'draw') { bannerEl.innerHTML = st.mode === 'pic' ? '🔍 صورة جديدة!' : st.mode === 'emoji' ? '😎 لغز جديد!' : e.pid === ME ? '🎨 دورك بالرسم!' : '🎨 الرسّام: ' + nm; again(bannerEl, 'on'); }
      else if (e.kind === 'solved' || (e.kind === 'drawEnd' && e.pid)) { float('+' + e.delta + ' ' + nm, 'ok'); S.Sound.ok(); confetti(24); }
      if (e.kind === 'drawEnd' && !e.n) { bannerEl.innerHTML = 'محد عرفها! خلص الوقت'; again(bannerEl, 'on'); S.Sound.timeup(); }
      else if (e.kind === 'final') { S.Sound.fanfare(); confetti(110); }
    }
    (function loop() {
      if (s && (s.phase === 'question' || s.phase === 'answering' || s.phase === 'drawing' || s.phase === 'all')) {
        var left = Math.max(0, s.deadline - Date.now()), total = s.window || 1;
        var fg = root.querySelector('.ring-fg'), tx = root.querySelector('.ring-txt');
        if (fg) fg.style.strokeDashoffset = (C * (1 - left / total)).toFixed(1);
        var sec = Math.ceil(left / 1000);
        if (tx) tx.textContent = sec;
        if (sec <= 5 && sec > 0 && sec !== lastTick) { lastTick = sec; S.Sound.tick(sec); }
        if (s.mode === 'pic' && s.phase === 'drawing') picZoom(s);
      }
      requestAnimationFrame(loop);
    })();

    s = game.s; render(game.s);
  };
})(window.Samra = window.Samra || {});

