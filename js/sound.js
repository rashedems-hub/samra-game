/* أصوات تتولّد بالمتصفح، بدون ملفات */
(function (S) {
  var ctx = null, muted = false;
  function c() {
    if (!ctx) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      ctx = new A();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(f, d, type, v, when, slide) {
    if (muted) return;
    var a = c(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + (when || 0);
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(v || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + d + 0.03);
  }
  S.Sound = {
    unlock: function () { c(); },
    isMuted: function () { return muted; },
    toggle: function () { muted = !muted; return muted; },
    buzz: function () { tone(880, 0.4, 'sawtooth', 0.16, 0, 220); tone(660, 0.3, 'square', 0.07, 0.04); },
    ok: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.28, 'triangle', 0.18, i * 0.09); }); },
    bad: function () { tone(190, 0.55, 'sawtooth', 0.18, 0, 90); },
    tick: function () { tone(1250, 0.05, 'square', 0.05); },
    join: function () { tone(700, 0.12, 'sine', 0.14); tone(1050, 0.16, 'sine', 0.11, 0.08); },
    fanfare: function () { [392, 523, 659, 784, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.32, 'triangle', 0.17, i * 0.13); }); }
  };
})(window.Samra = window.Samra || {});
