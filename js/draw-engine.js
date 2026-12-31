/* ارسمها وخمّنها: واحد يرسم بجواله، الرسمة تطلع على شاشة المضيف، والباقين يكتبون تخمينهم */
(function (S) {
  var DRAW_MS = 80000, P = S.HostGame.prototype;
  var CLUE_MS = { draw: DRAW_MS, pic: 45000, emoji: 60000 };
  S.TIMING.DRAW_MS = DRAW_MS;

  P.clearDraw = function () { clearTimeout(this.hintTimer); this.strokes = []; };

  P.startDraw = function () {
    var s = this.s, ids = Object.keys(s.players).sort(function (a, b) { return s.players[a].order - s.players[b].order; });
    var rounds, n = ids.length;
    this.drawers = []; this.items = null;
    if (s.mode === 'draw') {
      if (n < 2) return;
      rounds = n <= 4 ? n * 2 : Math.min(n, 12);
      for (var i = 0; i < rounds; i++) this.drawers.push(ids[i % n]);
      this.words = S.drawFresh(S.DRAW_WORDS.map(function (w) { return { q: w }; }), rounds).map(function (o) { return o.q; });
    } else {
      if (!n) return;
      rounds = 10;
      var bank = s.mode === 'pic' ? S.PIC_BANK : S.EMOJI_BANK;
      this.items = S.drawFresh(bank.map(function (o) { return { q: o.e, o: o }; }), rounds).map(function (x) { return x.o; });
      this.words = this.items.map(function (o) { return o.a; });
    }
    this.usedWords = [];
    this.total = s.total = rounds;
    s.qIndex = -1; s.phase = 'menu';
    this.nextDraw();
  };

  P.hintText = function () {
    var rev = this.revealed || [];
    return Array.from(this.word.split('|')[0]).map(function (ch, i) { return ch === ' ' ? ' ' : rev.indexOf(i) >= 0 ? ch : '_'; }).join('');
  };
  P.revealLetter = function () {
    var s = this.s, w = Array.from(this.word.split('|')[0]), free = [];
    if (s.phase !== 'drawing') return;
    w.forEach(function (ch, i) { if (ch !== ' ' && this.revealed.indexOf(i) < 0) free.push(i); }, this);
    if (free.length < 2) return;
    this.revealed.push(free[Math.floor(Math.random() * free.length)]);
    s.hint = this.hintText();
    this.push();
  };

  P.nextDraw = function () {
    var s = this.s, self = this;
    if (['lobby', 'menu', 'reveal', 'final'].indexOf(s.phase) < 0) return;
    clearTimeout(this.timer); clearTimeout(this.hintTimer);
    s.qIndex++;
    s.solved = []; s.feed = []; s.word = null; s.clue = null; s.picked = null; s.correct = null; s.locked = []; s.wrongChoices = []; s.buzzedBy = null;
    if (s.qIndex >= this.total) {
      s.phase = 'final'; s.secret = null; s.drawer = null; s.hint = ''; s.deadline = 0;
      this.ev('final'); this.push();
      return;
    }
    var ms = CLUE_MS[s.mode] || DRAW_MS, pid = this.drawers[s.qIndex] || null, word;
    if (this.items) {
      var it = this.items[s.qIndex];
      word = it.a;
      s.clue = { e: it.e, cat: it.cat || '', fx: Math.round(Math.random() * 60 - 30), fy: Math.round(Math.random() * 60 - 30) };
      s.secret = null;
    } else {
      word = (this.pickWord && this.pickWord(pid, this.usedWords)) || this.words[s.qIndex];
      s.secret = { pid: pid, word: word.split('|')[0] };
    }
    this.usedWords.push(word);
    this.word = word; this.strokes = []; this.revealed = [];
    s.drawer = pid;
    s.hint = this.hintText(); s.phase = 'drawing'; s.question = null;
    this.arm(this.drawTimeout, ms);
    this.hintTimer = setTimeout(function () {
      self.revealLetter();
      if (self.items) self.hintTimer = setTimeout(function () { self.revealLetter(); }, ms * 0.25);
    }, ms * 0.55);
    this.ev('draw', { pid: pid });
    if (this.onDraw) this.onDraw('reset');
    this.push();
  };
  P.drawTimeout = function () { if (this.s.phase === 'drawing') this.endDraw(); };
  P.endDraw = function (extra) {
    var s = this.s, e = { n: (s.solved || []).length };
    if (extra) for (var k in extra) e[k] = extra[k];
    clearTimeout(this.timer); clearTimeout(this.hintTimer);
    s.phase = 'reveal'; s.word = this.word.split('|')[0]; s.hint = s.word; s.deadline = 0;
    this.ev('drawEnd', e);
    this.push();
  };

  function okColor(c) { return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c); }
  P.handleDraw = function (i, p) {
    var s = this.s, t = i.type;
    if (t === 'stroke' || t === 'undo' || t === 'clear') {
      if (s.mode !== 'draw' || s.phase !== 'drawing' || i.pid !== s.drawer) return true;
      if (t === 'stroke') {
        var pts = Array.isArray(i.p) ? i.p.slice(0, 400) : [];
        if (pts.length < 2 || pts.length % 2) return true;
        for (var k = 0; k < pts.length; k++) { var v = Math.round(+pts[k]); if (!(v >= -50 && v <= 1050)) return true; pts[k] = v; }
        var c = okColor(i.c) ? i.c : '#1B2160', w = Math.max(2, Math.min(60, +i.w || 9)), sid = String(i.sid || '').slice(0, 24);
        var last = this.strokes[this.strokes.length - 1], cont = !!(last && last.sid === sid);
        if (cont) last.p = last.p.concat(pts);
        else { if (this.strokes.length > 800) return true; this.strokes.push({ sid: sid, c: c, w: w, p: pts }); }
        if (this.onDraw) this.onDraw('stroke', { sid: sid, c: c, w: w, p: pts, cont: cont });
      } else {
        if (t === 'undo') this.strokes.pop(); else this.strokes = [];
        if (this.onDraw) this.onDraw('redraw');
      }
      return true;
    }
    if (t === 'guess') {
      if (!S.TYPED[s.mode] || s.phase !== 'drawing' || !p || i.pid === s.drawer || s.solved.indexOf(i.pid) >= 0) return true;
      var text = String(i.text || '').trim().slice(0, 30);
      if (!text) return true;
      var solvedNow = null;
      if (S.guessOk(text, this.word)) {
        var left = Math.max(0, s.deadline - Date.now()), pts2 = 40 + Math.round(60 * left / (s.window || 1));
        p.score += pts2;
        if (s.drawer && s.players[s.drawer]) s.players[s.drawer].score += 30;
        s.solved.push(i.pid);
        s.feed.push({ pid: i.pid, ok: true });
        this.ev('solved', { pid: i.pid, delta: pts2 });
        solvedNow = { pid: i.pid, delta: pts2 };
      } else {
        s.feed.push({ pid: i.pid, text: text });
        this.ev('miss', { pid: i.pid });
      }
      if (s.feed.length > 7) s.feed = s.feed.slice(-7);
      var guessers = Object.keys(s.players).filter(function (id) { return id !== s.drawer; });
      if (guessers.every(function (id) { return s.solved.indexOf(id) >= 0; })) { this.endDraw(solvedNow); return true; }
      this.push();
      return true;
    }
    return false;
  };
})(window.Samra = window.Samra || {});
