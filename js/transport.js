/* طبقة الاتصال. المنطق نفسه يشتغل مع أي طبقة:
   - Memory: كل شي بنفس الصفحة (صفحة التجربة).
   - Local: تبويبات بنفس المتصفح (تجربة بدون نت وبدون Firebase).
   - Firebase: أونلاين برمز الغرفة.
   لاحقاً: طبقة الواي فاي داخل تطبيق المضيف (بدون نت). */
(function (S) {
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------- Memory ---------- */
  S.MemoryHub = function (code) {
    var subs = [], hostCb = null, last = null;
    function later(fn) { setTimeout(fn, 25 + Math.random() * 45); }
    return {
      code: code,
      host: {
        code: code,
        setState: function (s) { last = s; subs.forEach(function (f) { later(function () { f(clone(s)); }); }); },
        onIntent: function (cb) { hostCb = cb; }
      },
      connect: function (pid) {
        return function (c) {
          if (String(c) !== String(code)) return Promise.reject(new Error('no-room'));
          return Promise.resolve({
            pid: pid,
            onState: function (cb) { subs.push(cb); if (last) later(function () { cb(clone(last)); }); },
            send: function (i) { later(function () { if (hostCb) hostCb(i); }); },
            buzz: function () { this.send({ type: 'buzz', pid: pid }); }
          });
        };
      }
    };
  };

  /* ---------- Local (BroadcastChannel) ---------- */
  S.LocalHost = function (code) {
    var bc = new BroadcastChannel('samra-' + code), cb = null, last = null;
    bc.onmessage = function (e) {
      var m = e.data || {};
      if (m.k === 'intent' && cb) cb(m.i);
      if (m.k === 'hello' && last) bc.postMessage({ k: 'state', s: last });
    };
    return {
      code: code,
      setState: function (s) { last = s; bc.postMessage({ k: 'state', s: s }); },
      onIntent: function (f) { cb = f; }
    };
  };
  S.localJoin = function (code) {
    return new Promise(function (resolve, reject) {
      if (!window.BroadcastChannel) return reject(new Error('no-support'));
      var pid = S.localPid(), bc = new BroadcastChannel('samra-' + code), cb = null, first = null, done = false;
      bc.onmessage = function (e) {
        var m = e.data || {};
        if (m.k !== 'state') return;
        if (!done) { done = true; first = m.s; resolve(api); }
        if (cb) cb(m.s);
      };
      var api = {
        pid: pid,
        onState: function (f) { cb = f; if (first) f(first); },
        send: function (i) { bc.postMessage({ k: 'intent', i: i }); },
        buzz: function () { this.send({ type: 'buzz', pid: pid }); }
      };
      bc.postMessage({ k: 'hello' });
      setTimeout(function () { if (!done) { bc.close(); reject(new Error('no-room')); } }, 1800);
    });
  };

  /* ---------- Firebase Realtime Database ---------- */
  S.Firebase = {
    ready: null,
    configured: function () {
      return !!(window.firebase && S.FIREBASE_CONFIG && S.FIREBASE_CONFIG.apiKey && S.FIREBASE_CONFIG.databaseURL);
    },
    init: function () {
      if (this.ready) return this.ready;
      if (!this.configured()) return Promise.reject(new Error('no-config'));
      if (!firebase.apps.length) firebase.initializeApp(S.FIREBASE_CONFIG);
      this.db = firebase.database();
      /* إذا اللاعب داخل بحسابه نستخدمه، وإلا ندخل كضيف (مجهول) */
      var who = S.Account ? S.Account.start() : Promise.resolve(firebase.auth().currentUser);
      this.ready = who.then(function (u) {
        return u ? u.uid : firebase.auth().signInAnonymously().then(function (c) { return c.user.uid; });
      });
      return this.ready;
    },
    createHost: function () {
      var self = this;
      return this.init().then(function (uid) {
        var db = self.db, tries = 0;
        function attempt() {
          var code = S.makeCode();
          return db.ref('rooms/' + code + '/meta').transaction(function (cur) {
            if (cur) return;
            return { host: uid, at: firebase.database.ServerValue.TIMESTAMP };
          }).then(function (r) {
            if (r.committed) return code;
            if (++tries > 8) throw new Error('no-code');
            return attempt();
          });
        }
        return attempt().then(function (code) {
          var room = db.ref('rooms/' + code), cb = null;
          room.onDisconnect().remove();
          room.child('intents').on('child_added', function (snap) {
            var i = snap.val(); snap.ref.remove(); if (cb) cb(i);
          });
          room.child('buzz').on('value', function (snap) {
            var b = snap.val(); if (b && b.pid && cb) cb({ type: 'buzz', pid: b.pid });
          });
          return {
            code: code,
            setState: function (s) { room.child('state').set(s); },
            onIntent: function (f) { cb = f; },
            buzzGate: function (open, locked) {
              var l = {}; (locked || []).forEach(function (p) { l[p] = true; });
              room.child('buzz').set(open ? { open: true, locked: l, n: Date.now() } : { open: false });
            }
          };
        });
      });
    },
    joinPlayer: function (code) {
      var self = this;
      return this.init().then(function (uid) {
        var room = self.db.ref('rooms/' + code);
        return room.child('meta').get().then(function (meta) {
          if (!meta.exists()) throw new Error('no-room');
          var cb = null, last = null;
          room.child('buzz').on('value', function () {}); /* يخلي قيمة الجرس محفوظة عند اللاعب عشان تشتغل المعاملة صح */
          room.child('state').on('value', function (snap) { var v = snap.val(); if (!v) return; last = v; if (cb) cb(v); });
          return {
            pid: uid,
            onState: function (f) { cb = f; if (last) f(last); },
            send: function (i) { room.child('intents').push(i); },
            buzz: function () {
              room.child('buzz').transaction(function (b) {
                if (!b || !b.open || b.pid || (b.locked && b.locked[uid])) return;
                return { open: true, locked: b.locked || {}, n: b.n || 0, pid: uid, at: firebase.database.ServerValue.TIMESTAMP };
              });
            }
          };
        });
      });
    }
  };
})(window.Samra = window.Samra || {});
