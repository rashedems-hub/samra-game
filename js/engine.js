/* منطق اللعبة: المضيف هو الحَكَم. اللاعبين يرسلون (دخول، جرس، جواب) والمضيف يحدّث الحالة للكل. */
(function (S) {
  var BUZZ_MS = 15000, ANSWER_MS = 8000, MIN_REOPEN_MS = 5000, MAX_PLAYERS = 12;
  var COLORS = ['#F4C452', '#FF8A3D', '#4FD1A5', '#7AA2FF', '#FF6B9A', '#B48CFF', '#5FD3F3', '#FFB4A2', '#C9E265', '#FF6B6B', '#9AD0C2', '#E7B8FF'];
  S.TIMING = { BUZZ_MS: BUZZ_MS, ANSWER_MS: ANSWER_MS };

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function prepare(q) {
    var idx = shuffle([0, 1, 2, 3].slice(0, q.c.length));
    return { text: q.q, choices: idx.map(function (i) { return q.c[i]; }), a: idx.indexOf(q.a) };
  }

  function HostGame(transport, opt) {
    opt = opt || {};
    this.t = transport;
    this.bank = opt.questions || S.QUESTIONS;
    this.total = Math.min(opt.total || 10, this.bank.length);
    this.buzzMs = opt.buzzMs || BUZZ_MS; this.answerMs = opt.answerMs || ANSWER_MS;
    this.timer = null; this.evId = 0; this.q = null; this.remaining = 0;
    this.s = {
      phase: 'lobby', code: transport.code, players: {}, qIndex: -1, total: this.total,
      question: null, buzzedBy: null, locked: [], wrongChoices: [], picked: null, correct: null,
      deadline: 0, window: 0, event: null
    };
    var self = this;
    transport.onIntent(function (i) { self.handle(i); });
    this.push();
  }
  var P = HostGame.prototype;

  P.push = function () {
    this.s.hostNow = Date.now();
    var copy = JSON.parse(JSON.stringify(this.s));
    this.t.setState(copy);
    if (this.onChange) this.onChange(copy);
  };
  P.ev = function (kind, extra) {
    var e = { id: ++this.evId, kind: kind };
    if (extra) for (var k in extra) e[k] = extra[k];
    this.s.event = e;
  };
  P.arm = function (fn, ms) {
    var self = this;
    clearTimeout(this.timer);
    this.s.deadline = Date.now() + ms; this.s.window = ms;
    this.timer = setTimeout(function () { fn.call(self); }, ms);
  };
  P.gate = function (open) { if (this.t.buzzGate) this.t.buzzGate(open, this.s.locked); };

  P.handle = function (i) {
    if (!i || !i.type) return;
    var s = this.s, p = i.pid ? s.players[i.pid] : null;
    if (i.type === 'join') {
      if (!i.pid) return;
      if (p) { p.online = true; this.push(); return; }
      var ids = Object.keys(s.players);
      if (ids.length >= MAX_PLAYERS) return;
      var name = String(i.name || '').trim().slice(0, 14) || 'لاعب';
      var names = ids.map(function (id) { return s.players[id].name; });
      var n = name, k = 2;
      while (names.indexOf(n) >= 0) n = name + ' ' + (k++);
      s.players[i.pid] = {
        name: n, avatar: S.AVATARS.indexOf(i.avatar) >= 0 ? i.avatar : S.AVATARS[ids.length % S.AVATARS.length],
        color: COLORS[ids.length % COLORS.length], score: 0, order: ids.length, online: true
      };
      this.ev('join', { pid: i.pid });
      this.push();
    } else if (i.type === 'buzz') {
      if (s.phase !== 'question' || !p || s.locked.indexOf(i.pid) >= 0) return;
      this.remaining = Math.max(0, s.deadline - Date.now());
      s.buzzedBy = i.pid; s.phase = 'answering';
      this.gate(false);
      this.arm(this.answerTimeout, this.answerMs);
      this.ev('buzz', { pid: i.pid });
      this.push();
    } else if (i.type === 'answer') {
      if (s.phase !== 'answering' || i.pid !== s.buzzedBy) return;
      var ch = parseInt(i.choice, 10);
      if (!(ch >= 0 && ch < this.q.choices.length)) return;
      this.judge(i.pid, ch);
    }
  };

  P.judge = function (pid, choice) {
    var s = this.s, p = s.players[pid], ok = choice === this.q.a;
    clearTimeout(this.timer);
    s.picked = { pid: pid, choice: choice, ok: ok };
    if (ok) {
      p.score += 100;
      this.ev('correct', { pid: pid, delta: 100 });
      this.reveal(true);
      return;
    }
    p.score -= 50;
    s.locked.push(pid);
    if (s.wrongChoices.indexOf(choice) < 0) s.wrongChoices.push(choice);
    this.ev('wrong', { pid: pid, delta: -50 });
    this.afterMiss();
  };
  P.answerTimeout = function () {
    var s = this.s, pid = s.buzzedBy;
    if (s.phase !== 'answering') return;
    s.locked.push(pid);
    this.ev('timeout', { pid: pid });
    this.afterMiss();
  };
  P.afterMiss = function () {
    var s = this.s;
    var left = Object.keys(s.players).filter(function (id) { return s.locked.indexOf(id) < 0; });
    if (left.length && this.remaining > Math.min(1500, this.buzzMs / 4)) {
      s.phase = 'question'; s.buzzedBy = null;
      this.arm(this.questionTimeout, Math.max(this.remaining, Math.min(MIN_REOPEN_MS, this.buzzMs)));
      this.gate(true);
      this.push();
    } else {
      this.reveal(true);
    }
  };
  P.questionTimeout = function () {
    if (this.s.phase !== 'question') return;
    this.ev('nobody');
    this.reveal(true);
  };
  P.reveal = function (push) {
    var s = this.s;
    clearTimeout(this.timer);
    s.phase = 'reveal'; s.correct = this.q.a; s.deadline = 0; s.buzzedBy = s.picked && s.picked.ok ? s.picked.pid : null;
    this.gate(false);
    if (push) this.push();
  };

  P.start = function () {
    if (!Object.keys(this.s.players).length) return;
    this.order = shuffle(this.bank).slice(0, this.total).map(prepare);
    this.s.qIndex = -1;
    this.next();
  };
  P.restart = function () {
    var ps = this.s.players;
    Object.keys(ps).forEach(function (id) { ps[id].score = 0; });
    this.start();
  };
  P.next = function () {
    var s = this.s;
    if (s.phase !== 'lobby' && s.phase !== 'reveal' && s.phase !== 'final') return;
    s.qIndex++;
    s.buzzedBy = null; s.locked = []; s.wrongChoices = []; s.picked = null; s.correct = null;
    if (s.qIndex >= this.total) {
      clearTimeout(this.timer);
      s.phase = 'final'; s.question = null; s.deadline = 0;
      this.ev('final');
      this.push();
      return;
    }
    this.q = this.order[s.qIndex];
    s.question = { text: this.q.text, choices: this.q.choices };
    s.phase = 'question';
    this.arm(this.questionTimeout, this.buzzMs);
    this.gate(true);
    this.ev('question');
    this.push();
  };

  S.HostGame = HostGame;
})(window.Samra = window.Samra || {});
