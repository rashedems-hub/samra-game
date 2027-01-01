/* لوحة التحكم: إحصائيات، اقتراحات اللاعبين، أسئلة تنضاف من السحابة، والمشرفين.
   المدير يتحدد من admins/{uid} في Firebase، والمشرف من editors/{uid} (يضيفه المدير من اللوحة) */
(function (S) {
  var esc = S.esc;
  var A = S.Admin = { role: '', uid: '', booted: false, bankIds: {} };

  /* الألعاب اللي نقدر نضيف لها أسئلة، وشكل كل وحدة */
  var KINDS = {
    quiz: 'choice', proverb: 'choice', who: 'choice', tf: 'tf', order: 'order', emoji: 'clue', pic: 'clue', draw: 'word'
  };
  A.KINDS = KINDS;
  function modeName(id) { var m = S.modeById ? S.modeById(id) : null; return (m && m.name) || id; }
  function day(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function daysBack(n) { var d = new Date(); d.setDate(d.getDate() - n); return day(d); }
  function db() { return S.Firebase && S.Firebase.db; }
  function uidNow() { var u = typeof firebase !== 'undefined' && firebase.apps.length && firebase.auth().currentUser; return u ? u.uid : ''; }
  function platform() { return S.isApp ? (/iPhone|iPad|iPod|Mac/.test(navigator.userAgent) ? 'ios' : 'android') : 'web'; }
  function noop() {}

  /* ندمج سؤال من السحابة في بنك لعبته */
  function merge(mode, id, it) {
    var key = mode + '/' + id;
    if (A.bankIds[key] || !it) return;
    var k = KINDS[mode], cat = it.cat || 'أسئلة مضافة';
    if (k === 'choice' && it.c && it.c.length === 4 && it.q) {
      var row = { cat: cat, q: it.q, c: it.c.slice(0, 4), a: 0, cloud: key };
      if (mode === 'quiz') S.QUESTIONS.push(row); else if (S.BANKS[mode]) S.BANKS[mode].push(row);
    } else if (k === 'tf' && it.q && S.BANKS.tf) S.BANKS.tf.push({ cat: cat, q: it.q, t: !!it.t, cloud: key });
    else if (k === 'order' && it.q && it.items && it.items.length === 4 && S.BANKS.order) S.BANKS.order.push({ cat: cat, q: it.q, items: it.items.slice(0, 4), cloud: key });
    else if (k === 'clue' && it.e && it.a) (mode === 'pic' ? S.PIC_BANK : S.EMOJI_BANK).push({ e: it.e, a: it.a, cat: cat, cloud: key });
    else if (k === 'word' && it.a && S.DRAW_WORDS) S.DRAW_WORDS.push(it.a);
    else return;
    A.bankIds[key] = 1;
  }
  A.loadBank = function () {
    if (!db()) return Promise.resolve();
    return db().ref('bank').once('value').then(function (snap) {
      var all = snap.val() || {};
      Object.keys(all).forEach(function (m) { if (!KINDS[m]) return; Object.keys(all[m] || {}).forEach(function (id) { merge(m, id, all[m][id]); }); });
    }).catch(noop);
  };

  /* زيارة اليوم: مرة وحدة لكل حساب في اليوم */
  function logVisit(uid) {
    var k = 'samra_seen_' + day() + '_' + uid;
    try { if (localStorage.getItem(k)) return; } catch (e) {}
    db().ref('stats/days/' + day() + '/' + uid).set({ t: firebase.database.ServerValue.TIMESTAMP, p: platform() }).then(function () {
      try { localStorage.setItem(k, '1'); } catch (e) {}
    }).catch(noop);
  }
  /* المسجلين: نحفظ الاسم وطريقة الدخول بس، بدون الإيميل */
  function logUser(u) {
    if (!u || u.isAnonymous) return;
    /* الاسم داخل المفتاح: إذا غيّر اسمه ينحفظ الجديد، والإيميل ما ينحفظ أبد */
    var n = (S.Account && S.Account.nick ? S.Account.nick(u) : '') || 'لاعب';
    var k = 'samra_user_' + u.uid + ':' + n;
    try { if (localStorage.getItem(k)) return; } catch (e) {}
    var pr = ((u.providerData && u.providerData[0] && u.providerData[0].providerId) || 'password').replace('.com', '');
    var c = Date.parse((u.metadata && u.metadata.creationTime) || '') || Date.now();
    db().ref('users/' + u.uid).set({ n: String(n).slice(0, 40), pr: pr, c: c }).then(function () {
      try { localStorage.setItem(k, '1'); } catch (e) {}
    }).catch(noop);
  }
  A.saveUser = function (u) { if (db()) logUser(u); };
  function checkRole(uid) {
    A.role = ''; A.uid = uid;
    return db().ref('admins/' + uid).once('value').then(function (s) {
      if (s.val() === true) return (A.role = 'admin');
      return db().ref('editors/' + uid).once('value').then(function (e) { if (e.exists()) A.role = 'editor'; });
    }).catch(noop).then(function () { if (A.onRole) A.onRole(A.role); return A.role; });
  }

  function boot() {
    if (A.booted || !db()) return;
    A.booted = true;
    A.loadBank();
    firebase.auth().onAuthStateChanged(function (u) {
      if (!u) return;
      logVisit(u.uid); logUser(u); checkRole(u.uid);
    });
  }
  /* نشغّل الإحصائيات أول ما يشتغل Firebase */
  var oInit = S.Firebase.init;
  S.Firebase.init = function () {
    var p = oInit.apply(this, arguments);
    p.then(boot, noop);
    return p;
  };
  /* من الشاشة الرئيسية: نسجّل الزيارة حتى لو ما بدأ لعبة */
  A.touch = function () { if (S.Firebase.configured() && navigator.onLine !== false) S.Firebase.init().catch(noop); };

  /* كل لعبة تنلعب نسجلها عشان أكثر الألعاب لعباً */
  if (S.HostGame && S.HostGame.prototype) {
    var P = S.HostGame.prototype, oPick = P.pick;
    P.pick = function (mode) {
      var r = oPick.apply(this, arguments), uid = uidNow();
      if (uid && db() && this.s.mode === mode) {
        db().ref('stats/games/' + day()).push({ m: String(mode).slice(0, 20), n: Object.keys(this.s.players || {}).length, u: uid }).catch(noop);
      }
      return r;
    };
  }

  A.sendFeedback = function (text, name) {
    return S.Firebase.init().then(function (uid) {
      return db().ref('feedback').push({ t: text, n: (name || '').slice(0, 40), u: uid, at: firebase.database.ServerValue.TIMESTAMP, p: platform() });
    });
  };

  /* ============ الواجهة ============ */
  var wrap, tab = 'sum', qMode = 'quiz', msg = '', busy = false, cache = {};
  function el() {
    if (wrap) return wrap;
    wrap = document.createElement('div');
    wrap.className = 'acct-wrap adm-wrap';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', onClick);
    wrap.addEventListener('submit', onSubmit);
    wrap.addEventListener('change', function (e) { if (e.target.name === 'qmode') { qMode = e.target.value; draw(); } });
    return wrap;
  }
  function close() { if (wrap) { wrap.innerHTML = ''; wrap.classList.remove('on'); } }
  function card(inner, wide) {
    el().classList.add('on');
    wrap.innerHTML = '<div class="acct-card' + (wide ? ' adm-card' : '') + '" role="dialog" aria-modal="true"><button class="adm-x" data-x="close" aria-label="إغلاق">✕</button>' + inner +
      (msg ? '<p class="acct-ok">' + esc(msg) + '</p>' : '') + (busy ? '<div class="acct-busy"><i></i></div>' : '') + '</div>';
  }

  /* نموذج الاقتراح، لأي لاعب */
  A.feedbackUI = function (err) {
    msg = err || ''; busy = false;
    var nm = (S.Account && S.Account.user && S.Account.user() && S.Account.nick) ? S.Account.nick(S.Account.user()) : '';
    card('<h2>💬 اقتراحك</h2><p class="acct-note">عندك فكرة لعبة، سؤال، أو شي ما عجبك؟ اكتبه وبيوصلنا.</p>' +
      '<form class="acct-form adm-fb"><label>اسمك (اختياري)<input name="n" maxlength="30" value="' + esc(nm) + '"></label>' +
      '<label>وش ودّك تقول؟<textarea name="t" rows="5" maxlength="600" required></textarea></label>' +
      '<button class="btn gold" type="submit">أرسل</button></form>');
  };

  /* اللوحة */
  A.open = function () { msg = ''; tab = A.role === 'admin' ? 'sum' : 'q'; draw(); if (A.role === 'admin') loadStats(); loadBankList(); };
  function tabs() {
    var t = A.role === 'admin' ? [['sum', '📊 الملخص'], ['fb', '💬 الرسائل' + (cache.fb ? ' (' + cache.fb.length + ')' : '')], ['q', '❓ الأسئلة'], ['ed', '👥 المشرفين']] : [['q', '❓ الأسئلة']];
    return '<div class="adm-tabs">' + t.map(function (x) { return '<button class="' + (tab === x[0] ? 'on' : '') + '" data-x="tab" data-t="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
  }
  function draw() {
    if (!A.role) return close();
    var body = tab === 'sum' ? sumView() : tab === 'fb' ? fbView() : tab === 'ed' ? edView() : qView();
    card('<h2>لوحة التحكم</h2>' + tabs() + '<div class="adm-body">' + body + '</div>', true);
  }

  function loadStats() {
    var from = daysBack(13), d = db();
    Promise.all([
      d.ref('stats/days').orderByKey().startAt(from).once('value'),
      d.ref('stats/games').orderByKey().startAt(daysBack(6)).once('value'),
      d.ref('users').once('value'),
      d.ref('feedback').once('value'),
      d.ref('editors').once('value')
    ]).then(function (r) {
      cache.days = r[0].val() || {}; cache.games = r[1].val() || {}; cache.users = r[2].val() || {};
      var fb = r[3].val() || {};
      cache.fb = Object.keys(fb).map(function (k) { var o = fb[k]; o.id = k; return o; }).sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
      var ed = r[4].val() || {};
      cache.ed = Object.keys(ed).map(function (k) { return { uid: k, n: ed[k].n }; });
      draw();
    }).catch(function () { msg = 'ما قدرنا نجيب البيانات. تأكد إن قواعد Firebase الجديدة منشورة.'; draw(); });
  }
  function bars(rows, max) {
    max = max || Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1]));
    return '<div class="adm-bars">' + rows.map(function (r) {
      return '<div class="adm-bar"><span>' + esc(r[0]) + '</span><i><b style="width:' + Math.round(r[1] / max * 100) + '%"></b></i><em>' + r[1] + '</em></div>';
    }).join('') + '</div>';
  }
  function sumView() {
    if (!cache.days) return '<p class="acct-note">لحظة نجيب الأرقام…</p>';
    var today = day(), dd = cache.days, week = {}, plat = { ios: 0, android: 0, web: 0 };
    for (var i = 0; i < 7; i++) Object.keys(dd[daysBack(i)] || {}).forEach(function (u) { week[u] = 1; });
    Object.keys(dd[today] || {}).forEach(function (u) { var p = dd[today][u].p; if (plat[p] !== undefined) plat[p]++; });
    var users = Object.keys(cache.users), wk = Date.now() - 7 * 864e5;
    var newU = users.filter(function (k) { return (cache.users[k].c || 0) >= wk; }).length;
    var gm = {}, gToday = 0;
    Object.keys(cache.games).forEach(function (d) {
      Object.keys(cache.games[d] || {}).forEach(function (k) { var m = cache.games[d][k].m; gm[m] = (gm[m] || 0) + 1; if (d === today) gToday++; });
    });
    var tiles = [['زوار اليوم', Object.keys(dd[today] || {}).length], ['زوار الأسبوع', Object.keys(week).length], ['المسجلين', users.length, newU ? '+' + newU + ' هالأسبوع' : ''], ['ألعاب اليوم', gToday]];
    var days = [];
    for (var j = 13; j >= 0; j--) { var k = daysBack(j); days.push([k.slice(5).replace('-', '/'), Object.keys(dd[k] || {}).length]); }
    var top = Object.keys(gm).sort(function (a, b) { return gm[b] - gm[a]; }).slice(0, 6).map(function (m) { return [modeName(m), gm[m]]; });
    return '<div class="adm-tiles">' + tiles.map(function (t) { return '<div><b>' + t[1] + '</b><span>' + t[0] + '</span>' + (t[2] ? '<small>' + t[2] + '</small>' : '') + '</div>'; }).join('') + '</div>' +
      '<h3>الزوار آخر أسبوعين</h3>' + bars(days) +
      '<h3>أكثر الألعاب لعباً هالأسبوع</h3>' + (top.length ? bars(top) : '<p class="acct-note">ما انلعبت ألعاب للحين.</p>') +
      '<h3>أجهزة زوار اليوم</h3>' + bars([['آيفون', plat.ios], ['أندرويد', plat.android], ['المتصفح', plat.web]]) +
      '<button class="acct-link" data-x="reload">🔄 حدّث الأرقام</button>';
  }
  function when(t) { if (!t) return ''; var d = new Date(t); return day(d).slice(5).replace('-', '/') + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function fbView() {
    if (!cache.fb) return '<p class="acct-note">لحظة…</p>';
    if (!cache.fb.length) return '<p class="acct-note">ما وصلت رسائل للحين.</p>';
    return '<div class="adm-list">' + cache.fb.map(function (f) {
      return '<div class="adm-item"><p>' + esc(f.t) + '</p><small>' + esc(f.n || 'بدون اسم') + ' · ' + when(f.at) + (f.p ? ' · ' + esc(f.p) : '') +
        '</small><button class="acct-link danger" data-x="fb-del" data-id="' + esc(f.id) + '">حذف</button></div>';
    }).join('') + '</div>';
  }
  function edView() {
    var list = cache.ed || [];
    return '<p class="acct-note">المشرف يقدر يضيف أسئلة للألعاب بس. يلقى «معرّفه» في شاشة حسابه داخل التطبيق ويرسله لك.</p>' +
      '<form class="acct-form adm-ed"><label>معرّف الشخص<input name="uid" dir="ltr" required placeholder="مثلاً: a1B2c3..."></label>' +
      '<label>اسمه<input name="n" maxlength="30" required></label><button class="btn gold" type="submit">أضفه مشرف</button></form>' +
      (list.length ? '<h3>المشرفين</h3><div class="adm-list">' + list.map(function (e) {
        return '<div class="adm-item row"><p>' + esc(e.n) + '</p><small dir="ltr">' + esc(e.uid.slice(0, 10)) + '…</small><button class="acct-link danger" data-x="ed-del" data-id="' + esc(e.uid) + '">شيل الصلاحية</button></div>';
      }).join('') + '</div>' : '<p class="acct-note">ما فيه مشرفين للحين.</p>');
  }
  function loadBankList() {
    db().ref('bank').once('value').then(function (s) { cache.bank = s.val() || {}; draw(); }).catch(function () { cache.bank = {}; draw(); });
  }
  function fld(name, label, extra) { return '<label>' + label + '<input name="' + name + '" ' + (extra || 'required') + '></label>'; }
  function qForm() {
    var k = KINDS[qMode], h = '';
    if (k === 'choice') h = fld('q', 'السؤال') + fld('c0', '✅ الجواب الصح') + fld('c1', '❌ خيار غلط') + fld('c2', '❌ خيار غلط') + fld('c3', '❌ خيار غلط');
    else if (k === 'tf') h = fld('q', 'العبارة') + '<div class="adm-tf"><label><input type="radio" name="t" value="1" checked> صح</label><label><input type="radio" name="t" value="0"> خطأ</label></div>';
    else if (k === 'order') h = fld('q', 'وش يرتبون؟ (مثلاً: من الأصغر للأكبر)') + fld('i0', '١ (الأول)') + fld('i1', '٢') + fld('i2', '٣') + fld('i3', '٤ (الأخير)');
    else if (k === 'clue') h = fld('e', qMode === 'pic' ? 'الإيموجي اللي يطلع مقرّب' : 'الإيموجي (مثلاً: 🌙⭐)') + fld('a', 'الجواب') + fld('alt', 'أجوبة ثانية مقبولة، بينها فاصلة', '');
    else h = fld('a', 'الكلمة اللي يرسمونها');
    if (k !== 'word') h += fld('cat', 'التصنيف (اختياري)', 'maxlength="20"');
    return '<form class="acct-form adm-q">' + h + '<button class="btn gold" type="submit">أضف السؤال</button></form>';
  }
  function qLabel(it) {
    var k = KINDS[qMode];
    if (k === 'choice') return it.q + ' ← ' + (it.c && it.c[0]);
    if (k === 'tf') return it.q + ' ← ' + (it.t ? 'صح' : 'خطأ');
    if (k === 'order') return it.q + ': ' + (it.items || []).join('، ');
    if (k === 'clue') return it.e + ' ← ' + String(it.a).split('|').join(' / ');
    return it.a;
  }
  function qView() {
    var opts = Object.keys(KINDS).filter(function (m) { return S.modeById && S.modeById(m); }).map(function (m) {
      return '<option value="' + m + '"' + (m === qMode ? ' selected' : '') + '>' + esc(modeName(m)) + '</option>';
    }).join('');
    var items = (cache.bank && cache.bank[qMode]) || {}, ids = Object.keys(items).sort(function (a, b) { return (items[b].at || 0) - (items[a].at || 0); });
    return '<label class="adm-pick">اللعبة<select name="qmode">' + opts + '</select></label>' + qForm() +
      '<h3>الأسئلة المضافة لهاللعبة (' + ids.length + ')</h3>' +
      (ids.length ? '<div class="adm-list">' + ids.map(function (id) {
        var it = items[id], mine = A.role === 'admin' || it.by === A.uid;
        return '<div class="adm-item row"><p>' + esc(qLabel(it)) + '</p>' + (mine ? '<button class="acct-link danger" data-x="q-del" data-id="' + esc(id) + '">حذف</button>' : '') + '</div>';
      }).join('') + '</div>' : '<p class="acct-note">ما انضاف شي للحين. اللي تضيفه يطلع للاعبين من أول لعبة جديدة.</p>');
  }

  function onClick(e) {
    if (e.target === wrap) return close();
    var b = e.target.closest('[data-x]'); if (!b) return;
    var x = b.dataset.x, id = b.dataset.id, d = db();
    if (x === 'close') return close();
    if (x === 'tab') { tab = b.dataset.t; msg = ''; return draw(); }
    if (x === 'reload') { cache.days = null; draw(); return loadStats(); }
    if (x === 'fb-del' && confirm('تحذف الرسالة؟')) return d.ref('feedback/' + id).remove().then(function () { cache.fb = cache.fb.filter(function (f) { return f.id !== id; }); draw(); });
    if (x === 'ed-del' && confirm('تشيل صلاحية المشرف؟')) return d.ref('editors/' + id).remove().then(function () { cache.ed = cache.ed.filter(function (f) { return f.uid !== id; }); draw(); });
    if (x === 'q-del' && confirm('تحذف السؤال؟')) return d.ref('bank/' + qMode + '/' + id).remove().then(function () { delete cache.bank[qMode][id]; msg = 'انحذف، ويختفي من أول ما يفتحون التطبيق من جديد.'; draw(); });
  }
  function val(f, n) { var i = f.elements[n]; return i ? String(i.value || '').trim() : ''; }
  function onSubmit(e) {
    e.preventDefault();
    var f = e.target, d = db();
    if (f.classList.contains('adm-fb')) {
      var t = val(f, 't'); if (t.length < 2) return;
      f.querySelector('button').disabled = true;
      return A.sendFeedback(t, val(f, 'n')).then(function () {
        msg = ''; card('<h2>وصلنا 🌙</h2><p class="acct-note">شكراً على اقتراحك، بنقراه أكيد.</p><button class="btn gold" data-x="close">تمام</button>');
      }).catch(function () { A.feedbackUI('ما انرسل، تأكد من النت وجرب مرة ثانية.'); wrap.querySelector('textarea').value = t; });
    }
    if (f.classList.contains('adm-ed')) {
      var uid = val(f, 'uid'), n = val(f, 'n');
      if (!/^[A-Za-z0-9]{20,40}$/.test(uid)) { msg = 'المعرّف غلط. انسخه كامل من شاشة حساب الشخص.'; return draw(); }
      return d.ref('editors/' + uid).set({ n: n.slice(0, 30), at: firebase.database.ServerValue.TIMESTAMP }).then(function () {
        cache.ed = (cache.ed || []).filter(function (x) { return x.uid !== uid; }).concat([{ uid: uid, n: n }]); msg = 'صار ' + n + ' مشرف. يقفل التطبيق ويفتحه وتطلع له اللوحة.'; draw();
      }).catch(function () { msg = 'ما انحفظ. تأكد إن قواعد Firebase الجديدة منشورة.'; draw(); });
    }
    if (f.classList.contains('adm-q')) {
      var k = KINDS[qMode], it = { by: A.uid, at: firebase.database.ServerValue.TIMESTAMP }, cat = val(f, 'cat');
      if (cat) it.cat = cat.slice(0, 20);
      if (k === 'choice') { it.q = val(f, 'q'); it.c = [val(f, 'c0'), val(f, 'c1'), val(f, 'c2'), val(f, 'c3')]; }
      else if (k === 'tf') { it.q = val(f, 'q'); it.t = f.querySelector('input[name=t]:checked').value === '1'; }
      else if (k === 'order') { it.q = val(f, 'q'); it.items = [val(f, 'i0'), val(f, 'i1'), val(f, 'i2'), val(f, 'i3')]; }
      else if (k === 'clue') { it.e = val(f, 'e'); it.a = [val(f, 'a')].concat(val(f, 'alt').split(/[،,]/).map(function (s) { return s.trim(); }).filter(Boolean)).join('|'); }
      else it.a = val(f, 'a');
      var ref = d.ref('bank/' + qMode).push();
      return ref.set(it).then(function () {
        cache.bank = cache.bank || {}; cache.bank[qMode] = cache.bank[qMode] || {};
        it.at = Date.now(); cache.bank[qMode][ref.key] = it; merge(qMode, ref.key, it);
        msg = 'انضاف ✅ ويطلع في «' + modeName(qMode) + '».'; draw();
      }).catch(function () { msg = 'ما انحفظ. تأكد إن عندك صلاحية وإن قواعد Firebase الجديدة منشورة.'; draw(); });
    }
  }
})(window.Samra = window.Samra || {});
