/* مؤثرات اللعبة تتولّد بالمتصفح، والخلفية آهات بصوت بشري بدون آلات */
(function (S) {
  var ctx = null, master = null, sfx = null, mus = null;
  var store = window.localStorage || { getItem: function () { return null; }, setItem: function () {} };
  var muted = store.getItem('samra_mute') === '1';
  var musicOn = store.getItem('samra_music') !== '0';
  var noiseBuf = null;

  function c() {
    if (!ctx) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      ctx = new A();
      master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
      sfx = ctx.createGain(); sfx.gain.value = muted ? 0 : 1; sfx.connect(master);
      mus = ctx.createGain(); mus.gain.value = 0; mus.connect(master);
    }
    if (ctx.state !== 'running' && !away) { try { var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
    return ctx;
  }
  /* الآيفون: زر الصامت يكتم صوت المتصفح، فنحوّل الجلسة لوضع التشغيل،
     ونشغّل مقطع صامت صغير بعنصر audio (هذا اللي يخلّي الصوت يطلع حتى والجوال على صامت) */
  var keep = null, primed = false;
  function silentWav() {
    var n = 800, b = new ArrayBuffer(44 + n), v = new DataView(b);
    function w(o, t) { for (var i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    w(36, 'data'); v.setUint32(40, n, true);
    for (var i = 0; i < n; i++) v.setUint8(44 + i, 128);
    var bin = '', u = new Uint8Array(b); for (var j = 0; j < u.length; j++) bin += String.fromCharCode(u[j]);
    return 'data:audio/wav;base64,' + btoa(bin);
  }
  function unlockAll() {
    if (typeof away !== 'undefined' && away) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    var a = c(); if (!a) return;
    try { var src = a.createBufferSource(); src.buffer = a.createBuffer(1, 1, 22050); src.connect(a.destination); src.start(0); } catch (e) {}
    try {
      if (!keep) {
        keep = document.createElement('audio');
        keep.setAttribute('playsinline', ''); keep.setAttribute('x-webkit-airplay', 'deny');
        keep.loop = true; keep.preload = 'auto'; keep.src = silentWav();
      }
      if (keep.paused) { var kp = keep.play(); if (kp && kp.catch) kp.catch(function () {}); }
    } catch (e) {}
    if (!primed && S.Speak && S.Speak.prime) { primed = true; S.Speak.prime(); }
  }
  /* نعيد المحاولة مع كل لمسة لين يشتغل الصوت فعلاً، ونرجّعه بعد قفل الشاشة أو المكالمة */
  ['touchend', 'click', 'pointerup', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, function () {
      if (!ctx || ctx.state !== 'running' || !keep || keep.paused || !primed) unlockAll();
    }, true);
  });
  /* لما تطلع من اللعبة: نوقف كل الأصوات ونفك جلسة الصوت، عشان ما تبقى علامة السماعة
     ولا ينكتم صوت التطبيقات الثانية. ونرجعها أول ما ترجع للعبة */
  var away = false;
  function goAway() {
    if (away) return; away = true;
    try { if (keep) keep.pause(); } catch (e) {}
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    try { if (ctx && ctx.state === 'running') ctx.suspend(); } catch (e) {}
    try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) {}
  }
  function comeBack() {
    if (!away) return; away = false;
    if (ctx) unlockAll();
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) goAway(); else comeBack(); });
  window.addEventListener('pagehide', goAway);
  window.addEventListener('pageshow', function () { if (!document.hidden) comeBack(); });
  function noise() {
    if (noiseBuf) return noiseBuf;
    var a = c(), n = a.sampleRate;
    noiseBuf = a.createBuffer(1, n, n);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }
  /* نغمة: تردد، مدة، نوع، قوة، تأخير، انزلاق، وجهة */
  function tone(f, d, type, v, when, slide, dest) {
    var a = c(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = (dest && dest.at) || a.currentTime;
    t += (when || 0);
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v || 0.15, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect((dest && dest.node) || sfx);
    o.start(t); o.stop(t + d + 0.05);
  }
  /* ضجيج مفلتر: للنقرات والدفوف والهواء */
  function hiss(d, v, freq, q, when, type, dest, sweepTo) {
    var a = c(); if (!a) return;
    var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = (dest && dest.at) || a.currentTime;
    t += (when || 0);
    s.buffer = noise();
    f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq || 1000, t); f.Q.value = q || 1;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + d);
    g.gain.setValueAtTime(v || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect((dest && dest.node) || sfx);
    s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05);
  }
  /* ضربات الدف */
  function dum(t, v, dest) { tone(95, 0.32, 'sine', v, 0, 48, { at: t, node: dest }); hiss(0.06, v * 0.35, 300, 0.8, 0, 'lowpass', { at: t, node: dest }); }
  function tak(t, v, dest) { hiss(0.09, v, 2200, 1.4, 0, 'bandpass', { at: t, node: dest }); tone(420, 0.05, 'triangle', v * 0.25, 0, 0, { at: t, node: dest }); }
  function tik(t, v, dest) { hiss(0.035, v, 5200, 2, 0, 'highpass', { at: t, node: dest }); }
  function zil(t, v, dest) { hiss(0.22, v, 7500, 3, 0, 'bandpass', { at: t, node: dest }); }

  /* خلفية: آهات بصوت بشري بدون آلات (ملف audio/ahat.m4a مولّد بالكامل، ما فيه تسجيلات لأحد) */
  var level = 0.5, musBuf = null, musLoading = null, musSrc = null, musWant = false;
  var D4 = 293.66, plucks = {}, rev = null, drone = null;
  /* وتر منقور (Karplus-Strong): يطلع صوت قريب من العود والقانون */
  function pluckBuf(f, bright) {
    var k = Math.round(f) + (bright ? 'q' : 'o');
    if (plucks[k]) return plucks[k];
    var a = c(), sr = a.sampleRate, N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * (bright ? 2.2 : 1.6));
    var b = a.createBuffer(1, len, sr), d = b.getChannelData(0), decay = bright ? 0.9985 : 0.9965, prev = 0;
    for (var i = 0; i < N; i++) { var r = Math.random() * 2 - 1; prev = bright ? r : prev * 0.55 + r * 0.45; d[i] = prev; }
    for (i = N; i < len; i++) d[i] = decay * 0.5 * (d[i - N] + d[i - N - 1 < 0 ? 0 : i - N - 1]);
    var peak = 0; for (i = 0; i < len; i++) if (Math.abs(d[i]) > peak) peak = Math.abs(d[i]);
    for (i = 0; i < len; i++) d[i] /= peak || 1;
    plucks[k] = { buf: b, rate: f / (sr / N) };
    return plucks[k];
  }
  function reverb() {
    if (rev) return rev;
    var a = c(), sr = a.sampleRate, len = Math.floor(sr * 2.4), ir = a.createBuffer(2, len, sr);
    for (var ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    var cv = a.createConvolver(); cv.buffer = ir;
    var g = a.createGain(); g.gain.value = 0.32;
    cv.connect(g); g.connect(mus);
    rev = cv; return rev;
  }
  function pluck(t, semi, v, bright, dest) {
    var a = c(); if (!a) return;
    var f = D4 * Math.pow(2, semi / 12), p = pluckBuf(f, bright);
    var s = a.createBufferSource(), g = a.createGain(), lp = a.createBiquadFilter();
    s.buffer = p.buf; s.playbackRate.value = p.rate;
    lp.type = 'lowpass'; lp.frequency.value = bright ? 5200 : 2600;
    g.gain.setValueAtTime(v, t);
    s.connect(lp); lp.connect(g);
    if (dest) g.connect(dest); else { g.connect(mus); g.connect(reverb()); }
    s.start(t); s.stop(t + (bright ? 2.2 : 1.6));
  }
  function loadMusic() {
    if (musBuf) return Promise.resolve(musBuf);
    if (musLoading) return musLoading;
    var a = c(); if (!a || !window.fetch) return Promise.reject();
    musLoading = fetch('audio/ahat.m4a').then(function (r) { return r.arrayBuffer(); }).then(function (ab) {
      return new Promise(function (ok, no) { a.decodeAudioData(ab, ok, no); });
    }).then(function (b) { musBuf = b; return b; });
    musLoading.catch(function () { musLoading = null; });
    return musLoading;
  }
  /* نتجاهل أي سكون في أول وآخر الملف عشان الحلقة تدور بدون فراغ */
  function edges(b) {
    var d = b.getChannelData(0), n = d.length, i = 0, j = n - 1;
    while (i < n && Math.abs(d[i]) < 0.004) i++;
    while (j > i && Math.abs(d[j]) < 0.004) j--;
    return [i / b.sampleRate, (j + 1) / b.sampleRate];
  }
  function startMusic() {
    musWant = true;
    var a = c(); if (!a || musSrc) return;
    loadMusic().then(function (b) {
      if (!musWant || musSrc || !ctx) return;
      var e = edges(b), s = ctx.createBufferSource();
      s.buffer = b; s.loop = true; s.loopStart = e[0]; s.loopEnd = e[1];
      s.connect(mus); s.start(0, e[0]);
      musSrc = s;
      mus.gain.cancelScheduledValues(ctx.currentTime);
      mus.gain.setValueAtTime(0, ctx.currentTime);
      mus.gain.setTargetAtTime(level, ctx.currentTime, 1.2);
    }).catch(function () {});
  }
  function stopMusic() {
    musWant = false;
    if (!ctx || !musSrc) return;
    var s = musSrc; musSrc = null;
    mus.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    setTimeout(function () { try { s.stop(); } catch (e) {} }, 1200);
  }

  S.Sound = {
    unlock: function () { unlockAll(); },
    isMuted: function () { return muted; },
    toggle: function () {
      muted = !muted; store.setItem('samra_mute', muted ? '1' : '0');
      if (sfx) sfx.gain.value = muted ? 0 : 1;
      return muted;
    },
    /* الخلفية: تشتغل بعد أول ضغطة، وتنخفض وقت السؤال */
    musicOn: function () { return musicOn; },
    toggleMusic: function () {
      musicOn = !musicOn; store.setItem('samra_music', musicOn ? '1' : '0');
      if (musicOn) startMusic(); else stopMusic();
      return musicOn;
    },
    startMusic: function () { if (musicOn) startMusic(); },
    stopMusic: function () { stopMusic(); },
    /* نوع الخلفية: صار آهات بس (بدون آلات) */
    style: function () { return 'ahat'; },
    setStyle: function () { return 'ahat'; },
    /* نغمة هادية لتنبيه الفطور والأذان */
    chime: function () {
      var a = c(); if (!a) return;
      var t = a.currentTime + 0.05;
      [0, 4, 7, 12].forEach(function (s, i) { pluck(t + i * 0.32, s + 12, 0.32, true, sfx); });
      pluck(t + 1.4, 0, 0.3, false, sfx); pluck(t + 1.4, 7, 0.22, false, sfx);
    },
    mood: function (phase) {
      level = phase === 'question' || phase === 'answering' || phase === 'drawing' || phase === 'all' ? 0.22 : phase === 'final' ? 0.6 : 0.5;
      if (ctx && musSrc) mus.gain.setTargetAtTime(level, ctx.currentTime, 0.4);
    },
    /* جرس المسابقة */
    buzz: function () {
      tone(1320, 0.5, 'sine', 0.2); tone(1980, 0.35, 'sine', 0.08, 0.005); tone(990, 0.6, 'triangle', 0.1, 0.01);
      tone(1320, 0.4, 'sine', 0.12, 0.14); hiss(0.08, 0.1, 6000, 1, 0, 'highpass');
    },
    /* صح: صعود مع لمعة */
    ok: function () {
      [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.35, 'triangle', 0.16, i * 0.07); });
      [2093, 2637, 3136].forEach(function (f, i) { tone(f, 0.25, 'sine', 0.05, 0.36 + i * 0.05); });
      dum(c() ? ctx.currentTime : 0, 0.35, sfx);
    },
    /* غلط: نغمتين نازلة */
    bad: function () { tone(330, 0.28, 'sawtooth', 0.11, 0, 300); tone(233, 0.5, 'sawtooth', 0.12, 0.26, 150); hiss(0.2, 0.06, 400, 1, 0, 'lowpass'); },
    /* انتهى الوقت */
    timeup: function () { tone(440, 0.18, 'square', 0.07); tone(440, 0.18, 'square', 0.07, 0.22); tone(220, 0.6, 'square', 0.08, 0.44, 110); },
    /* العد التنازلي: يحدّ آخر ثلاث ثواني */
    tick: function (sec) {
      var hot = sec <= 3;
      hiss(0.04, hot ? 0.2 : 0.12, hot ? 3200 : 2200, 4, 0, 'bandpass');
      tone(hot ? 1560 : 1180, 0.06, 'square', hot ? 0.06 : 0.035);
    },
    /* سؤال جديد: هبّة هوا ورنّة */
    question: function () { hiss(0.5, 0.12, 400, 0.8, 0, 'bandpass', null, 5000); tone(880, 0.4, 'sine', 0.08, 0.35); tone(1320, 0.5, 'sine', 0.06, 0.42); },
    /* كشف الجواب */
    reveal: function () { tone(784, 0.3, 'sine', 0.08); tone(1175, 0.45, 'sine', 0.07, 0.1); },
    join: function () { tone(700, 0.12, 'sine', 0.14); tone(1050, 0.16, 'sine', 0.11, 0.08); hiss(0.04, 0.08, 3000, 2); },
    /* المنصة: دحرجة دف ثم لحن فوز */
    fanfare: function () {
      var a = c(); if (!a) return;
      var t = a.currentTime;
      for (var i = 0; i < 12; i++) tak(t + i * 0.06, 0.08 + i * 0.015, sfx);
      dum(t + 0.75, 0.6, sfx);
      [392, 523, 659, 784, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.36, 'triangle', 0.16, 0.78 + i * 0.13); });
      tone(1047, 1.1, 'sine', 0.1, 0.78 + 6 * 0.13);
      zil(t + 1.6, 0.12, sfx);
    }
  };
})(window.Samra = window.Samra || {});

