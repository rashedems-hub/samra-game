/* إضافات سمرة: لعب فرق، أوسمة، لوحة الليالي ومسابقة رمضان، أسئلة العايلة، وقراءة السؤال بصوت */
(function (S) {
  var P = S.HostGame.prototype, DAY = 86400000;
  function store() { try { return window.localStorage || null; } catch (e) { return null; } }
  function getJ(k, d) { var ls = store(); try { return ls ? JSON.parse(ls.getItem(k) || 'null') || d : d; } catch (e) { return d; } }
  function setJ(k, v) { var ls = store(); try { if (ls) ls.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ===== لعب فرق ===== */
  S.TEAMS = [{ n: 'فريق الهلال', c: '#F4C452', i: '🌙' }, { n: 'فريق النخلة', c: '#4FD1A5', i: '🌴' }];
  function smaller(s) {
    var n = [0, 0];
    Object.keys(s.players).forEach(function (id) { var t = s.players[id].team; if (t === 0 || t === 1) n[t]++; });
    return n[1] < n[0] ? 1 : 0;
  }
  P.setTeams = function (on) {
    var s = this.s, self = this;
    s.teams = { on: !!on };
    Object.keys(s.players).forEach(function (id) { delete s.players[id].team; });
    if (on) S.sortedPlayers(s).sort(function (a, b) { return a.order - b.order; }).forEach(function (p) { s.players[p.pid].team = smaller(s); });
    self.push();
  };
  P.swapTeam = function (pid) {
    var p = this.s.players[pid];
    if (!p || !this.s.teams || !this.s.teams.on) return;
    p.team = p.team ? 0 : 1;
    this.push();
  };
  S.teamsOn = function (st) { return !!(st && st.teams && st.teams.on); };
  S.teamTotals = function (st) {
    var t = S.TEAMS.map(function (x, i) { return { i: i, n: x.n, c: x.c, ic: x.i, score: 0, size: 0 }; });
    Object.keys(st.players || {}).forEach(function (id) {
      var p = st.players[id];
      if (p.team === 0 || p.team === 1) { t[p.team].score += p.score || 0; t[p.team].size++; }
    });
    return t;
  };
  var oHandle = P.handle;
  P.handle = function (i) {
    var fresh = i && i.type === 'join' && i.pid && !this.s.players[i.pid];
    oHandle.call(this, i);
    if (fresh && this.s.players[i.pid] && S.teamsOn(this.s)) { this.s.players[i.pid].team = smaller(this.s); this.push(); }
  };

  /* ===== الأوسمة: نحسب أداء كل لاعب خلال الجولة ===== */
  function stat(g, pid) { g.stats = g.stats || {}; return g.stats[pid] || (g.stats[pid] = { ok: 0, bad: 0, fast: 0, gold: 0, streak: 0, best: 0 }); }
  function hit(o, dt, gold) {
    o.ok++; o.streak++; if (o.streak > o.best) o.best = o.streak;
    if (dt > 0 && (!o.fast || dt < o.fast)) o.fast = dt;
    if (gold) o.gold++;
  }
  function miss(o) { o.bad++; o.streak = 0; }
  function track(g, kind, x) {
    var s = g.s, now = Date.now();
    if (kind === 'question' || kind === 'draw') g.qStart = now;
    else if (kind === 'correct' && x.pid) hit(stat(g, x.pid), now - (g.qStart || now), s.golden);
    else if (kind === 'solved' && x.pid) hit(stat(g, x.pid), now - (g.qStart || now), false);
    else if ((kind === 'wrong' || kind === 'timeout') && x.pid) miss(stat(g, x.pid));
    else if (kind === 'simulEnd' && s.results) {
      Object.keys(s.results).forEach(function (pid) {
        var r = s.results[pid], a = g.answers && g.answers[pid];
        if (r.ok) hit(stat(g, pid), a ? (s.window || 0) - a.left : 0, s.golden);
        else if (r.v != null) miss(stat(g, pid));
      });
    } else if (kind === 'final') {
      s.badges = badges(g);
      if (!g.noRecord) S.Nights.record(s);
    }
  }
  var oEv = P.ev;
  P.ev = function (kind, extra) { oEv.call(this, kind, extra); try { track(this, kind, extra || {}); } catch (e) {} };
  var oRestart = P.restart;
  P.restart = function () { this.stats = {}; this.s.badges = null; return oRestart.apply(this, arguments); };
  var oMenu = P.menu;
  P.menu = function () { this.s.badges = null; return oMenu.apply(this, arguments); };

  S.BADGES = {
    fast: { i: '⚡', n: 'البرق' }, sniper: { i: '🎯', n: 'القنّاص' }, fire: { i: '🔥', n: 'على نار' },
    gold: { i: '⭐', n: 'صاحب الذهب' }, clean: { i: '🛡️', n: 'ما يغلط' }
  };
  function badges(g) {
    var s = g.s, st = g.stats || {}, out = [];
    var ps = S.sortedPlayers(s).filter(function (p) { return st[p.pid]; });
    function top(val, ok) {
      var best = null;
      ps.forEach(function (p) { var v = val(st[p.pid]); if (ok(v) && (!best || v > best.v)) best = { p: p, v: v }; });
      return best;
    }
    var f = top(function (o) { return o.fast ? -o.fast : null; }, function (v) { return v !== null; });
    if (f) out.push({ pid: f.p.pid, id: 'fast', d: 'أسرع جواب صح (' + (Math.max(0.1, -f.v / 1000)).toFixed(1) + ' ثانية)' });
    var k = top(function (o) { return o.ok; }, function (v) { return v > 0; });
    if (k) out.push({ pid: k.p.pid, id: 'sniper', d: 'أكثر واحد جاوب صح (' + k.v + ')' });
    var r = top(function (o) { return o.best; }, function (v) { return v >= 3; });
    if (r) out.push({ pid: r.p.pid, id: 'fire', d: r.v + ' أجوبة صح ورا بعض' });
    ps.forEach(function (p) { if (st[p.pid].gold) out.push({ pid: p.pid, id: 'gold', d: 'جاب سؤال الذهب صح' }); });
    var c = top(function (o) { return o.bad ? 0 : o.ok; }, function (v) { return v >= 3; });
    if (c) out.push({ pid: c.p.pid, id: 'clean', d: 'ولا غلطة في الجولة' });
    return out;
  }

  /* ===== لوحة الليالي ومسابقة ٣٠ ليلة رمضان (تنحفظ على جهاز المضيف) ===== */
  var NKEY = 'samra_nights_v1';
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dkey(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  /* الليلة تبدأ من المغرب وتستمر لين السحور، فاللعب بعد نص الليل يحسب لنفس الليلة */
  function nightKey(now) { return dkey(now - 5 * 3600000); }
  var HF = null;
  function hijri(t) {
    try {
      if (!HF) HF = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' });
      var o = {};
      HF.formatToParts(new Date(t)).forEach(function (x) { if (x.type !== 'literal') o[x.type] = parseInt(x.value, 10); });
      return o.day && o.month ? { d: o.day, m: o.month, y: o.year } : null;
    } catch (e) { return null; }
  }
  /* ليلة رمضان = يوم الصيام اللي بعدها، مثل ما يقولون «ليلة ١ رمضان» */
  function nightHijri(key) { var p = key.split('-'); return hijri(new Date(+p[0], +p[1] - 1, +p[2], 12).getTime() + DAY); }
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  S.Nights = {
    data: function () { return getJ(NKEY, { nights: {} }); },
    clear: function () { setJ(NKEY, { nights: {} }); },
    tonightKey: function () { return nightKey(Date.now()); },
    tonightHijri: function () { return nightHijri(nightKey(Date.now())); },
    record: function (s) {
      var ps = S.sortedPlayers(s); if (!ps.length) return;
      var d = this.data(), key = nightKey(Date.now()), n = d.nights[key] || (d.nights[key] = { h: nightHijri(key), p: {} });
      ps.forEach(function (p, i) {
        var nm = String(p.name).trim(); if (!nm) return;
        var r = n.p[nm] || (n.p[nm] = { pts: 0, wins: 0, games: 0, b: 0, av: p.avatar });
        r.pts += Math.max(0, p.score); r.games++; r.av = p.avatar;
        if (i === 0 && p.score > 0 && (ps.length === 1 || ps[1].score < p.score)) r.wins++;
        (s.badges || []).forEach(function (b) { if (b.pid === p.pid) r.b++; });
      });
      var keys = Object.keys(d.nights).sort();
      while (keys.length > 400) delete d.nights[keys.shift()];
      setJ(NKEY, d);
    },
    /* يجمع ليالي معيّنة: النقاط، عدد الليالي، كم ليلة فاز فيها (الأعلى نقاط بالليلة)، والأوسمة */
    sum: function (keep) {
      var d = this.data(), agg = {};
      Object.keys(d.nights).forEach(function (k) {
        var n = d.nights[k]; if (!keep(n, k)) return;
        var best = null;
        Object.keys(n.p).forEach(function (nm) {
          var r = n.p[nm], a = agg[nm] || (agg[nm] = { name: nm, av: r.av, pts: 0, nights: 0, won: 0, wins: 0, b: 0, games: 0 });
          a.wins += r.wins; a.pts += r.pts; a.nights++; a.b += r.b; a.games += r.games; a.av = r.av;
          if (!best || r.pts > best.pts) best = { nm: nm, pts: r.pts };
        });
        if (best && best.pts > 0) agg[best.nm].won++;
      });
      return Object.keys(agg).map(function (k) { return agg[k]; }).sort(function (a, b) { return b.pts - a.pts || b.won - a.won; });
    },
    tonight: function () { var key = nightKey(Date.now()); return this.sum(function (n, k) { return k === key; }); },
    all: function () { return this.sum(function () { return true; }); },
    /* مسابقة رمضان: ليالي شهر ٩ الهجري. لو ما بدأ رمضان نعرض آخر رمضان فيه سجل */
    ramadan: function () {
      var h = this.tonightHijri(), d = this.data(), y = h && h.m === 9 ? h.y : null;
      if (!y) Object.keys(d.nights).forEach(function (k) { var x = d.nights[k].h; if (x && x.m === 9 && (!y || x.y > y)) y = x.y; });
      if (!y) return null;
      var rows = this.sum(function (n) { return n.h && n.h.m === 9 && n.h.y === y; });
      return { y: y, live: !!(h && h.m === 9 && h.y === y), night: h && h.m === 9 ? h.d : 0, done: !(h && h.m === 9 && h.y === y), rows: rows };
    },
    nextRamadan: function () {
      var now = Date.now();
      for (var i = 0; i < 400; i++) {
        var t = now + i * DAY, h = hijri(t + DAY);
        if (h && h.m === 9 && h.d === 1) { var d = new Date(t); return d.getDate() + ' ' + MONTHS[d.getMonth()]; }
      }
      return '';
    }
  };

  /* ===== أسئلة العايلة: تنكتب من الإعدادات وتنحفظ على جهاز المضيف ===== */
  var FKEY = 'samra_family_v1';
  S.Family = {
    list: function () { return getJ(FKEY, []); },
    add: function (q) { var l = this.list(); l.push(q); setJ(FKEY, l); this.sync(); },
    remove: function (i) { var l = this.list(); l.splice(i, 1); setJ(FKEY, l); this.sync(); },
    sync: function () {
      var l = this.list(), m = S.modeById('family');
      S.BANKS = S.BANKS || {};
      S.BANKS.family = l.map(function (o) { return { q: o.q, c: o.c, a: o.a, x: o.x || '', cat: 'العايلة' }; });
      if (m.id === 'family') m.ready = l.length >= 3;
    }
  };
  S.MODES.push({ id: 'family', icon: '👨‍👩‍👧', name: 'أسئلة العايلة', desc: 'أسئلة كتبتوها أنتم', ready: false, offText: 'أضيفوا ٣ أسئلة من ⚙️' });
  S.Family.sync();
  var oPick = P.pick;
  P.pick = function (mode) { if (mode === 'family') S.Family.sync(); return oPick.apply(this, arguments); };

  /* ===== قراءة السؤال بصوت (من جهاز المضيف) ===== */
  var voice = null;
  function pickVoice() {
    var vs = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
    voice = vs.filter(function (v) { return /^ar[-_]SA/i.test(v.lang); })[0] || vs.filter(function (v) { return /^ar/i.test(v.lang); })[0] || null;
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    pickVoice();
    try { window.speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch (e) {}
  }
  S.Speak = {
    disabled: true,
    ok: function () { if (S.Speak.disabled) return false; return !!(typeof window !== 'undefined' && window.speechSynthesis && window.SpeechSynthesisUtterance); },
    on: function () { var ls = store(); return (ls && ls.getItem('samra_tts')) !== '0'; },
    set: function (v) { var ls = store(); if (ls) ls.setItem('samra_tts', v ? '1' : '0'); if (!v) this.stop(); },
    stop: function () { if (this.ok()) window.speechSynthesis.cancel(); },
    /* الآيفون ما يقرا إلا إذا أول قراءة كانت من لمسة، فنقرا شي فاضي أول لمسة */
    prime: function () {
      if (!this.ok()) return;
      try { if (!voice) pickVoice(); var u = new window.SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'ar-SA'; window.speechSynthesis.speak(u); } catch (e) {}
    },
    say: function (text) {
      if (S.Speak.disabled) return;
      if (!this.ok() || !this.on() || !text || (S.Sound && S.Sound.isMuted && S.Sound.isMuted())) return;
      var ss = window.speechSynthesis;
      if (!voice) pickVoice();
      var u = new window.SpeechSynthesisUtterance(String(text).replace(/[«»"]/g, ''));
      u.lang = voice ? voice.lang : 'ar-SA';
      if (voice) u.voice = voice;
      u.rate = 0.92; u.volume = 1;
      S.Speak._u = u; /* سفاري يرمي القراءة لو ما انحفظت */
      function go() { try { ss.resume(); } catch (e) {} ss.speak(u); }
      /* سفاري يضيّع القراءة لو انلغت وبدت بنفس اللحظة */
      if (ss.speaking || ss.pending) { ss.cancel(); setTimeout(go, 120); } else go();
    }
  };
})(window.Samra = window.Samra || {});
