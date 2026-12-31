/* لوحة الرسم: تشتغل على جوال الرسّام، وعلى شاشة المضيف في وضع التجربة */
(function (S) {
  S.PAPER = '#FFF8E7';
  S.DRAW_COLORS = ['#1B2160', '#D9443A', '#2E9E6B', '#3A6FD9', '#E0A020', '#8A5A2B'];
  var W = 1200, H = 800, K = W / 1000;

  S.paintStroke = function (ctx, st, from) {
    var p = st.p, i = Math.max(0, from || 0);
    if (i % 2) i--;
    ctx.strokeStyle = st.c; ctx.fillStyle = st.c; ctx.lineWidth = st.w * K; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (p.length === 2 && i === 0) {
      ctx.beginPath(); ctx.arc(p[0] * K, p[1] * K, st.w * K / 2, 0, 2 * Math.PI); ctx.fill();
      return;
    }
    ctx.beginPath(); ctx.moveTo(p[i] * K, p[i + 1] * K);
    for (var j = i + 2; j < p.length; j += 2) ctx.lineTo(p[j] * K, p[j + 1] * K);
    ctx.stroke();
  };
  S.repaint = function (canvas, strokes) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = S.PAPER; ctx.fillRect(0, 0, W, H);
    (strokes || []).forEach(function (st) { S.paintStroke(ctx, st, 0); });
  };
  S.canvasHTML = function (cls) { return '<canvas class="dcanvas ' + (cls || '') + '" width="' + W + '" height="' + H + '"></canvas>'; };

  /* opt.emit(msg) يرسل الرسمة. opt.local=true يعني اللوحة ترسم بنفسها (الجوال) */
  S.DrawPad = function (canvas, opt) {
    opt = opt || {};
    var ctx = canvas.getContext('2d'), strokes = [], cur = null, buf = [], color = S.DRAW_COLORS[0], width = 9, n = 0, flushT = null;
    if (opt.local) S.repaint(canvas, strokes);
    function pt(e) {
      var r = canvas.getBoundingClientRect();
      return [Math.round((e.clientX - r.left) / r.width * 1000), Math.round((e.clientY - r.top) / r.height * 667)];
    }
    function flush() {
      flushT = null;
      if (!cur || !buf.length) return;
      opt.emit({ type: 'stroke', sid: cur.sid, c: cur.c, w: cur.w, p: buf });
      buf = [];
    }
    function add(xy) {
      var p = cur.p, L = p.length;
      if (L && Math.abs(p[L - 2] - xy[0]) + Math.abs(p[L - 1] - xy[1]) < 4) return;
      p.push(xy[0], xy[1]); buf.push(xy[0], xy[1]);
      if (opt.local) S.paintStroke(ctx, cur, Math.max(0, p.length - 4));
      if (buf.length >= 60) flush();
      else if (!flushT) flushT = setTimeout(flush, opt.batchMs || 110);
    }
    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
      flush();
      cur = { sid: (opt.prefix || 's') + Date.now().toString(36) + (n++), c: color, w: width, p: [] };
      strokes.push(cur);
      add(pt(e));
    });
    canvas.addEventListener('pointermove', function (e) { if (cur) { e.preventDefault(); add(pt(e)); } });
    function up() { if (!cur) return; clearTimeout(flushT); flush(); cur = null; }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.style.touchAction = 'none';
    return {
      setColor: function (c) { color = c; width = c === S.PAPER ? 34 : width === 34 ? 9 : width; },
      setWidth: function (w) { width = w; },
      undo: function () { up(); strokes.pop(); if (opt.local) S.repaint(canvas, strokes); opt.emit({ type: 'undo' }); },
      clear: function () { up(); strokes = []; if (opt.local) S.repaint(canvas, strokes); opt.emit({ type: 'clear' }); }
    };
  };

  /* أدوات الرسم: ألوان، ممحاة، تراجع، مسح */
  S.toolsHTML = function () {
    return '<div class="dtools">' + S.DRAW_COLORS.map(function (c, i) {
      return '<button type="button" class="dcol' + (i ? '' : ' on') + '" data-col="' + c + '" style="--c:' + c + '" aria-label="لون"></button>';
    }).join('') + '<button type="button" class="dbtn" data-col="' + S.PAPER + '" aria-label="ممحاة">🧽</button>' +
      '<button type="button" class="dbtn" data-tool="thick" aria-label="سماكة">✏️</button>' +
      '<button type="button" class="dbtn" data-tool="undo" aria-label="تراجع">↩️</button>' +
      '<button type="button" class="dbtn" data-tool="clear" aria-label="امسح">🗑️</button></div>';
  };
  S.bindTools = function (box, pad) {
    var thick = false;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-col],[data-tool]'); if (!b) return;
      if (b.dataset.col) {
        pad.setColor(b.dataset.col);
        box.querySelectorAll('[data-col]').forEach(function (x) { x.classList.toggle('on', x === b); });
        if (b.dataset.col !== S.PAPER) pad.setWidth(thick ? 20 : 9);
      } else if (b.dataset.tool === 'thick') { thick = !thick; pad.setWidth(thick ? 20 : 9); b.classList.toggle('on', thick); }
      else if (b.dataset.tool === 'undo') pad.undo();
      else if (b.dataset.tool === 'clear') pad.clear();
    });
  };

  /* خانات الكلمة: _ فاضية، والحرف المكشوف يبان */
  S.hintHTML = function (hint) {
    return '<div class="dhint" dir="rtl">' + Array.from(hint || '').map(function (ch) {
      return ch === ' ' ? '<i class="gap"></i>' : '<i>' + (ch === '_' ? '' : S.esc(ch)) + '</i>';
    }).join('') + '</div>';
  };
})(window.Samra = window.Samra || {});
