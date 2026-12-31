/* ألعاب الكل يجاوب مع بعض: صح ولا خطأ، ورتّبها. المضيف يجمع الأجوبة بالسر ويكشفها لما يخلص الوقت أو يجاوب الكل */
(function (S) {
  S.SIMUL = { tf: 1, order: 1 };
  var CFG = { tf: { ms: 12000, rounds: 15 }, order: { ms: 30000, rounds: 10 } };
  var P = S.HostGame.prototype;
  S.TIMING.SIMUL = CFG;

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  P.startSimul = function () {
    var s = this.s, mode = s.mode, cfg = CFG[mode], bank = S.BANKS[mode] || [];
    var pool = bank.map(function (o) { return { q: o.q + '|' + (o.items ? o.items.join('،') : ''), o: o }; });
    var n = Math.min(cfg.rounds, pool.length);
    this.order = S.drawFresh(pool, n).map(function (x) {
      var o = x.o;
      if (mode === 'tf') return { text: o.q, cat: o.cat || '', choices: ['صح', 'خطأ'], a: o.t ? 0 : 1, x: o.x || (S.EXPLAIN && S.EXPLAIN[o.q]) || '' };
      var idx = shuffle([0, 1, 2, 3]);
      while (idx.join() === '0,1,2,3') idx = shuffle(idx);
      return { text: o.q, cat: o.cat || '', choices: idx.map(function (i) { return o.items[i]; }), a: [0, 1, 2, 3].map(function (k) { return idx.indexOf(k); }), hint: o.h || '', x: o.x || '' };
    });
    this.total = s.total = n;
    s.qIndex = -1; s.phase = 'menu';
    this.nextSimul();
  };

  P.nextSimul = function () {
    var s = this.s;
    if (['lobby', 'menu', 'reveal', 'final'].indexOf(s.phase) < 0) return;
    clearTimeout(this.timer);
    s.qIndex++;
    s.answered = []; s.results = null; s.correct = null; s.explain = ''; s.picked = null; s.buzzedBy = null; s.locked = []; s.wrongChoices = [];
    s.golden = this.total >= 5 && s.qIndex === this.total - 1;
    this.answers = {};
    if (s.qIndex >= this.total) {
      s.phase = 'final'; s.question = null; s.deadline = 0;
      this.ev('final'); this.push();
      return;
    }
    this.q = this.order[s.qIndex];
    s.question = { text: this.q.text, cat: this.q.cat, choices: this.q.choices, hint: this.q.hint || '' };
    s.phase = 'all';
    this.arm(this.endSimul, CFG[s.mode].ms);
    this.ev('question');
    this.push();
  };

  P.handleSimul = function (i, p) {
    var s = this.s;
    if (!S.SIMUL[s.mode] || i.type !== 'answer') return false;
    if (s.phase !== 'all' || !p || this.answers[i.pid]) return true;
    var v;
    if (s.mode === 'tf') {
      v = parseInt(i.choice, 10);
      if (v !== 0 && v !== 1) return true;
    } else {
      v = (i.order || []).map(function (x) { return parseInt(x, 10); });
      if (v.length !== 4 || v.slice().sort().join() !== '0,1,2,3') return true;
    }
    this.answers[i.pid] = { v: v, left: Math.max(0, s.deadline - Date.now()) };
    s.answered.push(i.pid);
    if (s.answered.length >= Object.keys(s.players).length) return this.endSimul(), true;
    this.push();
    return true;
  };

  P.endSimul = function () {
    var s = this.s, q = this.q, win = s.window || 1, res = {}, n = 0, self = this;
    if (s.phase !== 'all') return;
    clearTimeout(this.timer);
    Object.keys(s.players).forEach(function (pid) {
      var a = self.answers[pid], r = { ok: false, delta: 0, v: a ? a.v : null };
      if (a) {
        var speed = Math.round(50 * a.left / win);
        if (s.mode === 'tf') { r.ok = a.v === q.a; if (r.ok) r.delta = 50 + speed; }
        else {
          var right = 0;
          for (var k = 0; k < 4; k++) if (a.v[k] === q.a[k]) right++;
          r.ok = right === 4; r.right = right;
          r.delta = r.ok ? 60 + Math.round(40 * a.left / win) : right * 15;
        }
        if (s.golden) r.delta *= 2;
        s.players[pid].score += r.delta;
      }
      if (r.ok) n++;
      res[pid] = r;
    });
    s.results = res; s.correct = q.a; s.explain = q.x || ''; s.phase = 'reveal'; s.deadline = 0;
    this.ev('simulEnd', { n: n });
    this.push();
  };
})(window.Samra = window.Samra || {});

