/* حساب اللاعب: تسجيل بالإيميل، وبأبل وجوجل لما تكون إضافة الجوال جاهزة.
   الحساب اختياري: اللي ما يبي حساب يلعب كضيف (دخول مجهول مثل قبل). */
(function (S) {
  var NAME_KEY = 'samra_acct_name', SEEN_KEY = 'samra_acct_seen';
  var started = null;

  function cap() { return window.Capacitor || null; }
  function native() { var c = cap(); return !!(c && c.isNativePlatform && c.isNativePlatform()); }
  function platform() { var c = cap(); return c && c.getPlatform ? c.getPlatform() : 'web'; }
  function plugin() {
    var c = cap();
    if (!c || !c.isPluginAvailable || !c.isPluginAvailable('FirebaseAuthentication')) return null;
    return (c.Plugins && c.Plugins.FirebaseAuthentication) || null;
  }

  var MSG = {
    'auth/email-already-in-use': 'هالإيميل له حساب من قبل، سجّل دخول بدال ما تسوي حساب جديد',
    'auth/credential-already-in-use': 'هالحساب مربوط بلاعب ثاني، سجّل دخول فيه',
    'auth/invalid-email': 'الإيميل مكتوب غلط',
    'auth/missing-email': 'اكتب إيميلك',
    'auth/weak-password': 'كلمة المرور قصيرة، خلها ٦ حروف أو أكثر',
    'auth/missing-password': 'اكتب كلمة المرور',
    'auth/wrong-password': 'الإيميل أو كلمة المرور غلط',
    'auth/invalid-credential': 'الإيميل أو كلمة المرور غلط',
    'auth/invalid-login-credentials': 'الإيميل أو كلمة المرور غلط',
    'auth/user-not-found': 'ما لقينا حساب بهالإيميل',
    'auth/too-many-requests': 'محاولات كثير، انتظر شوي وجرّب',
    'auth/network-request-failed': 'ما فيه نت، تأكد من الاتصال',
    'auth/operation-not-allowed': 'هالطريقة للتسجيل لسه ما انفتحت',
    'auth/requires-recent-login': 'لأمانك، اطلع وسجّل دخول مرة ثانية وبعدها جرّب',
    'auth/user-mismatch': 'كلمة المرور الحالية غلط',
    'auth/user-token-expired': 'انتهت جلستك، سجّل دخول مرة ثانية',
    'samra/no-name': 'اكتب اسمك',
    'samra/name-mail': 'اكتب اسم، مو إيميل',
    'samra/same-email': 'هذا نفس إيميلك الحالي',
    'samra/same-password': 'كلمة المرور الجديدة نفس القديمة',
    'auth/popup-closed-by-user': '',
    'auth/cancelled-popup-request': ''
  };
  function nice(e) {
    var code = e && (e.code || '');
    if (code in MSG) return MSG[code];
    var m = String(e && e.message || '');
    if (/cancel|canceled|cancelled|1001/i.test(m)) return '';
    return 'ما ضبط، جرّب مرة ثانية';
  }

  S.Account = {
    ok: function () {
      return !!(window.firebase && firebase.auth && S.Firebase && S.Firebase.configured()) &&
        !S.offline && !new URLSearchParams(location.search).has('local');
    },
    /* يجهّز Firebase ويرجّع المستخدم الحالي (أو null) بعد ما تتضح حالة الدخول */
    start: function () {
      if (started) return started;
      if (!this.ok()) return (started = Promise.resolve(null));
      if (!firebase.apps.length) firebase.initializeApp(S.FIREBASE_CONFIG);
      started = new Promise(function (res) {
        var off = firebase.auth().onAuthStateChanged(function (u) { off(); res(u || null); });
      });
      return started;
    },
    user: function () {
      var u = this.ok() && firebase.apps.length ? firebase.auth().currentUser : null;
      return u && !u.isAnonymous ? u : null;
    },
    /* الاسم المستعار اللي يطلع للناس. الإيميل ما يطلع أبد بداله */
    nick: function (u) {
      u = u || this.user();
      var n = u && u.displayName ? String(u.displayName).trim() : '';
      return n && n.indexOf('@') < 0 ? n.slice(0, 14) : '';
    },
    name: function () {
      var u = this.user();
      return this.nick(u) || (u ? localStorage.getItem(NAME_KEY) || '' : '');
    },
    label: function (u) {
      u = u || this.user();
      if (!u) return '';
      return this.nick(u) || 'لاعب سمرة';
    },
    hasPassword: function (u) {
      u = u || this.user();
      return !!(u && (u.providerData || []).some(function (p) { return p && p.providerId === 'password'; }));
    },
    /* اسم الجهة اللي مربوط فيها الإيميل (أبل أو جوجل) */
    provider: function (u) {
      u = u || this.user();
      var ids = ((u && u.providerData) || []).map(function (p) { return p && p.providerId; });
      if (ids.indexOf('apple.com') >= 0) return 'أبل';
      if (ids.indexOf('google.com') >= 0) return 'جوجل';
      return '';
    },
    setName: function (name) {
      var self = this, u = this.user();
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14);
      if (!u) return Promise.reject(new Error('no-user'));
      if (!name) return Promise.reject({ code: 'samra/no-name' });
      if (name.indexOf('@') >= 0) return Promise.reject({ code: 'samra/name-mail' });
      return u.updateProfile({ displayName: name }).then(function () {
        localStorage.setItem(NAME_KEY, name);
        if (S.Admin && S.Admin.saveUser) S.Admin.saveUser(u);
        return u;
      });
    },
    _reauth: function (pw) {
      var u = this.user();
      if (!u || !u.email) return Promise.reject(new Error('no-user'));
      return u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, pw)).then(function () { return u; }, function (e) {
        var c = e && e.code;
        if (c === 'auth/wrong-password' || c === 'auth/invalid-credential' || c === 'auth/invalid-login-credentials') throw { code: 'auth/user-mismatch' };
        throw e;
      });
    },
    /* تغيير الإيميل: نتأكد من كلمة المرور، ونرسل رابط تأكيد للإيميل الجديد، وما يتغير إلا لما يضغطه */
    changeEmail: function (pw, email) {
      email = String(email || '').trim();
      if (!email) return Promise.reject({ code: 'auth/missing-email' });
      if (!pw) return Promise.reject({ code: 'auth/missing-password' });
      var u0 = this.user();
      if (u0 && u0.email && u0.email.toLowerCase() === email.toLowerCase()) return Promise.reject({ code: 'samra/same-email' });
      return this._reauth(pw).then(function (u) {
        firebase.auth().languageCode = 'ar';
        return u.verifyBeforeUpdateEmail(email);
      });
    },
    changePassword: function (pw, npw) {
      if (!pw) return Promise.reject({ code: 'auth/missing-password' });
      if (!npw || npw.length < 6) return Promise.reject({ code: 'auth/weak-password' });
      if (npw === pw) return Promise.reject({ code: 'samra/same-password' });
      return this._reauth(pw).then(function (u) { return u.updatePassword(npw); });
    },
    seen: function () { return !!localStorage.getItem(SEEN_KEY); },
    /* نطلب الاسم مرة وحدة لكل حساب على هالجوال */
    needsName: function (u) { u = u || this.user(); return !!(u && !this.nick(u) && !localStorage.getItem('samra_askname_' + u.uid)); },
    askedName: function (u) { if (u) localStorage.setItem('samra_askname_' + u.uid, '1'); },
    markSeen: function () { localStorage.setItem(SEEN_KEY, '1'); },
    /* أبل في الآيفون بس، وجوجل في الجوالين لما تكون الإضافة موجودة، وفي المتصفح بنافذة جوجل */
    canApple: function () { return !!plugin() && platform() === 'ios'; },
    canGoogle: function () { return native() ? !!plugin() : this.ok(); },

    signUp: function (name, email, pw) {
      var self = this, auth = firebase.auth(), cur = auth.currentUser;
      var cred = firebase.auth.EmailAuthProvider.credential(email, pw);
      var p = cur && cur.isAnonymous ? cur.linkWithCredential(cred) : auth.createUserWithEmailAndPassword(email, pw);
      return p.then(function (r) {
        var u = r.user || auth.currentUser;
        name = String(name || '').trim().slice(0, 14);
        return (name ? u.updateProfile({ displayName: name }) : Promise.resolve()).then(function () {
          self._saved(u, name);
          if (S.Admin && S.Admin.saveUser) S.Admin.saveUser(u);
          return u;
        });
      });
    },
    signIn: function (email, pw) {
      var self = this;
      return firebase.auth().signInWithEmailAndPassword(email, pw).then(function (r) { self._saved(r.user); return r.user; });
    },
    reset: function (email) {
      firebase.auth().languageCode = 'ar';
      return firebase.auth().sendPasswordResetEmail(email);
    },
    google: function () {
      var self = this, P = plugin();
      if (P) {
        return P.signInWithGoogle({ skipNativeAuth: true }).then(function (r) {
          var c = r && r.credential;
          if (!c || !c.idToken) throw new Error('cancelled');
          return self._withCred(firebase.auth.GoogleAuthProvider.credential(c.idToken, c.accessToken || null));
        });
      }
      return firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()).then(function (r) { self._saved(r.user); return r.user; });
    },
    apple: function () {
      var self = this, P = plugin();
      if (!P) return Promise.reject({ code: 'auth/operation-not-allowed' });
      return P.signInWithApple({ skipNativeAuth: true, scopes: ['name', 'email'] }).then(function (r) {
        var c = r && r.credential;
        if (!c || !c.idToken) throw new Error('cancelled');
        var prov = new firebase.auth.OAuthProvider('apple.com');
        var name = r.user && r.user.displayName;
        return self._withCred(prov.credential({ idToken: c.idToken, rawNonce: c.nonce }), name);
      });
    },
    _withCred: function (cred, name) {
      var self = this, auth = firebase.auth(), cur = auth.currentUser;
      var p = cur && cur.isAnonymous ?
        cur.linkWithCredential(cred).catch(function (e) {
          /* الحساب موجود من قبل: ندخل فيه بدال الربط */
          if (e && (e.code === 'auth/credential-already-in-use' || e.code === 'auth/email-already-in-use')) return auth.signInWithCredential(e.credential || cred);
          throw e;
        }) : auth.signInWithCredential(cred);
      return p.then(function (r) {
        var u = r.user || auth.currentUser;
        var fix = name && !u.displayName ? u.updateProfile({ displayName: name }) : Promise.resolve();
        return fix.then(function () { self._saved(u, name); return u; });
      });
    },
    _saved: function (u, name) {
      var n = name || this.nick(u) || '';
      if (n) localStorage.setItem(NAME_KEY, n.slice(0, 14));
      this.markSeen();
    },
    signOut: function () {
      localStorage.removeItem(NAME_KEY);
      var P = plugin();
      if (P && P.signOut) P.signOut().catch(function () {});
      return firebase.auth().signOut();
    },
    remove: function () {
      var u = firebase.auth().currentUser;
      if (!u) return Promise.resolve();
      var uid = u.uid, db = S.Firebase && S.Firebase.db;
      /* نمسح بيانات اللاعب من قاعدة البيانات أول، وبعدها الحساب نفسه */
      var wipe = (db && !u.isAnonymous) ? db.ref('users/' + uid).remove().catch(function () {}) : Promise.resolve();
      return wipe.then(function () { return u.delete(); }).then(function () {
        localStorage.removeItem(NAME_KEY);
        try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('samra_user_' + uid) === 0 || k.indexOf('samra_askname_' + uid) === 0) localStorage.removeItem(k); }); } catch (e) {}
      }, function (err) {
        /* الحذف ما تم (مثلاً يبي دخول من جديد): نرجّع سجله عشان ما يضيع */
        try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('samra_user_' + uid) === 0) localStorage.removeItem(k); }); } catch (e) {}
        if (S.Admin && S.Admin.saveUser) S.Admin.saveUser(u);
        throw err;
      });
    },
    nice: nice
  };

  /* ---------- الواجهة: نافذة التسجيل فوق صفحة البداية ---------- */
  var esc = function (s) { return S.esc ? S.esc(s) : String(s == null ? '' : s); };
  var G_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  var A_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.37 12.6c-.02-2.33 1.9-3.45 1.99-3.5-1.08-1.59-2.77-1.8-3.37-1.83-1.43-.15-2.8.84-3.53.84-.73 0-1.85-.82-3.04-.8-1.56.02-3 .91-3.81 2.31-1.62 2.82-.41 6.99 1.17 9.28.77 1.12 1.69 2.38 2.89 2.33 1.16-.05 1.6-.75 3-.75s1.8.75 3.03.73c1.25-.02 2.04-1.14 2.81-2.27.88-1.3 1.25-2.56 1.27-2.62-.03-.01-2.43-.93-2.45-3.72zM14.06 5.75c.64-.78 1.07-1.85.95-2.93-.92.04-2.04.62-2.7 1.39-.59.69-1.11 1.79-.97 2.85 1.03.08 2.07-.52 2.72-1.31z"/></svg>';

  S.AccountUI = function (root, onChange) {
    var A = S.Account, mode = 'pick', busy = false, msg = '', ok = '', welcome = false;
    var wrap = document.createElement('div');
    wrap.className = 'acct-wrap';
    root.appendChild(wrap);

    function close() { wrap.innerHTML = ''; wrap.classList.remove('on'); A.markSeen(); }
    function open(m, w) { mode = m || (A.user() ? 'me' : 'pick'); welcome = !!w; msg = ''; ok = ''; wrap.classList.add('on'); draw(); }
    /* بعد الدخول: إذا ما له اسم نطلبه منه، وإلا نقفل */
    function afterIn() {
      var u = A.user();
      if (u && !A.nick(u)) { A.askedName(u); mode = 'name'; welcome = true; msg = ''; ok = ''; return; }
      close();
    }

    function socialBtns() {
      var h = '';
      if (A.canApple()) h += '<button class="acct-btn apple" data-a="apple">' + A_SVG + '<span>الدخول بحساب أبل</span></button>';
      if (A.canGoogle()) h += '<button class="acct-btn google" data-a="google">' + G_SVG + '<span>الدخول بحساب جوجل</span></button>';
      return h;
    }
    function draw() {
      if (!wrap.classList.contains('on')) return;
      var u = A.user(), body = '';
      if (mode === 'me' && u) {
        var nk = A.nick(u), prov = A.provider(u), pwd = A.hasPassword(u);
        body = '<h2>بروفايلك</h2>' +
          '<div class="acct-prof"><span class="acct-dot big">' + esc(nk ? nk.charAt(0) : '👤') + '</span>' +
          '<div class="acct-pname"><b>' + (nk ? esc(nk) : '<i>ما حطيت اسم</i>') + '</b><button class="acct-link" data-a="name">' + (nk ? '✏️ غيّر الاسم' : '✏️ حط اسمك') + '</button></div></div>' +
          '<div class="acct-rows">' +
          '<div class="acct-row"><span>الإيميل</span><b dir="ltr">' + esc(u.email || '—') + '</b>' +
          (pwd ? '<button class="acct-link" data-a="email">تغيير</button>' : '') + '</div>' +
          (pwd ? '<div class="acct-row"><span>كلمة المرور</span><b dir="ltr">••••••</b><button class="acct-link" data-a="pass">تغيير</button></div>' :
            (prov ? '<p class="acct-hint">دخلت بحساب ' + prov + '، فالإيميل وكلمة المرور تتغير من إعدادات ' + prov + ' نفسها.</p>' : '')) +
          '<p class="acct-hint">إيميلك ما يشوفه أحد، واللي يطلع للناس في الغرف والنتايج اسمك بس.</p></div>' +
          (S.Admin && S.Admin.role ? '<button class="btn gold adm-open" data-a="admin">🛠️ لوحة التحكم</button>' : '') +
          '<div class="acct-col"><button class="btn gold" data-a="close">تمام</button><button class="btn ghost" data-a="fb">💬 أرسل اقتراح</button><button class="btn ghost" data-a="out">تسجيل خروج</button>' +
          '<button class="acct-link acct-uid" data-a="uid">معرّفك: <span dir="ltr">' + esc(u.uid) + '</span> (اضغط للنسخ)</button>' +
          '<button class="acct-link danger" data-a="del-ask">حذف الحساب</button></div>';
      } else if (mode === 'name' && u) {
        body = '<h2>' + (welcome ? 'هلا والله! 👋' : 'اسمك في سمرة') + '</h2><p class="acct-note">' +
          (welcome ? 'وش تبي نسميك؟ هذا الاسم يطلع لربعك في الغرف والنتايج بدل إيميلك.' : 'هذا الاسم يطلع لربعك في الغرف والنتايج.') + '</p>' +
          '<form class="acct-form" data-f="name" novalidate><label>اسمك أو لقبك<input name="nm" maxlength="14" autocomplete="nickname" placeholder="مثلاً: أبو سلطان" value="' + esc(A.nick(u)) + '"></label>' +
          '<button class="btn gold" type="submit">احفظ</button></form>' +
          '<div class="acct-col"><button class="acct-link" data-a="' + (welcome ? 'close' : 'me') + '">' + (welcome ? 'بعدين' : 'رجوع') + '</button></div>';
      } else if (mode === 'email' && u) {
        body = '<h2>غيّر إيميلك</h2><p class="acct-note">نرسل رابط تأكيد للإيميل الجديد، وما يتغير إلا لما تضغطه. بعدها سجّل دخول بالإيميل الجديد.</p>' +
          '<form class="acct-form" data-f="email" novalidate><label>الإيميل الجديد<input name="em" type="email" inputmode="email" autocomplete="email" dir="ltr" placeholder="name@mail.com"></label>' +
          '<label>كلمة المرور الحالية<input name="pw" type="password" autocomplete="current-password" dir="ltr"></label>' +
          '<button class="btn gold" type="submit">أرسل رابط التأكيد</button></form>' +
          '<div class="acct-col"><button class="acct-link" data-a="me">رجوع</button></div>';
      } else if (mode === 'pass' && u) {
        body = '<h2>غيّر كلمة المرور</h2>' +
          '<form class="acct-form" data-f="pass" novalidate><label>كلمة المرور الحالية<input name="pw" type="password" autocomplete="current-password" dir="ltr"></label>' +
          '<label>كلمة المرور الجديدة<input name="npw" type="password" autocomplete="new-password" dir="ltr" placeholder="٦ حروف أو أكثر"></label>' +
          '<button class="btn gold" type="submit">احفظ</button></form>' +
          '<div class="acct-col"><button class="acct-link" data-a="forgot-me">نسيت كلمة المرور الحالية</button><button class="acct-link" data-a="me">رجوع</button></div>';
      } else if (mode === 'del') {
        body = '<h2>تبي تحذف حسابك؟</h2><p class="acct-note">ينحذف حسابك واسمك من سمرة نهائياً، وتقدر تلعب كضيف بعدها.</p>' +
          '<div class="acct-col"><button class="btn danger-btn" data-a="del">احذف حسابي</button><button class="btn ghost" data-a="me">لا، خلّه</button></div>';
      } else if (mode === 'signup' || mode === 'signin') {
        var up = mode === 'signup';
        body = '<h2>' + (up ? 'حساب جديد' : 'تسجيل الدخول') + '</h2><form class="acct-form" novalidate>' +
          (up ? '<label>اسمك<input name="nm" maxlength="14" autocomplete="nickname" placeholder="مثلاً: سلطان"></label>' : '') +
          '<label>الإيميل<input name="em" type="email" inputmode="email" autocomplete="email" dir="ltr" placeholder="name@mail.com"></label>' +
          '<label>كلمة المرور<input name="pw" type="password" autocomplete="' + (up ? 'new-password' : 'current-password') + '" dir="ltr" placeholder="٦ حروف أو أكثر"></label>' +
          '<button class="btn gold" type="submit">' + (up ? 'سوّ الحساب' : 'ادخل') + '</button></form>' +
          '<div class="acct-col">' + (up ? '<button class="acct-link" data-a="signin">عندي حساب، أبي أسجّل دخول</button>' :
            '<button class="acct-link" data-a="forgot">نسيت كلمة المرور</button><button class="acct-link" data-a="signup">ما عندي حساب، أبي حساب جديد</button>') +
          '<button class="acct-link" data-a="pick">رجوع</button></div>';
      } else {
        body = '<h2>سجّل دخولك</h2><p class="acct-note">احفظ اسمك على حسابك، وادخل فيه من أي جوال.</p>' +
          '<div class="acct-col">' + socialBtns() + '<button class="acct-btn mail" data-a="signup"><span class="acct-ic">✉️</span><span>التسجيل بالإيميل</span></button>' +
          '<button class="acct-link" data-a="signin">عندي حساب بالإيميل، أبي أسجّل دخول</button>' +
          '<button class="acct-link skip" data-a="close">العب بدون حساب</button>' +
          (S.Admin ? '<button class="acct-link" data-a="fb">💬 عندك اقتراح؟</button>' : '') + '</div>';
      }
      wrap.innerHTML = '<div class="acct-card" role="dialog" aria-modal="true">' + body +
        (msg ? '<p class="acct-err">' + esc(msg) + '</p>' : '') + (ok ? '<p class="acct-ok">' + esc(ok) + '</p>' : '') +
        (busy ? '<div class="acct-busy"><i></i></div>' : '') + '</div>';
    }
    function run(p, after) {
      busy = true; msg = ''; ok = ''; draw();
      return p.then(function (r) { busy = false; if (after) after(r); draw(); if (onChange) onChange(A.user()); })
        .catch(function (e) { busy = false; msg = A.nice(e); draw(); });
    }
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) return close();
      var b = e.target.closest('[data-a]');
      if (!b || busy) return;
      var a = b.getAttribute('data-a');
      if (a === 'close') return close();
      if (a === 'admin') { close(); return S.Admin.open(); }
      if (a === 'fb') { close(); return S.Admin.feedbackUI(); }
      if (a === 'uid') {
        var id = A.user() ? A.user().uid : '';
        var done = function () { ok = 'انسخ المعرّف. أرسله للمدير إذا بيعطيك صلاحية إضافة أسئلة.'; draw(); };
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(id).then(done, function () { ok = id; draw(); });
        ok = id; return draw();
      }
      if (a === 'pick' || a === 'signup' || a === 'signin' || a === 'me' || a === 'name' || a === 'email' || a === 'pass') { mode = a; welcome = false; msg = ''; ok = ''; return draw(); }
      if (a === 'forgot-me') {
        var me = A.user();
        if (!me || !me.email) return;
        return run(A.reset(me.email), function () { ok = 'أرسلنا رابط تغيير كلمة المرور على ' + me.email; });
      }
      if (a === 'del-ask') { mode = 'del'; msg = ''; return draw(); }
      if (a === 'google') return run(A.google(), afterIn);
      if (a === 'apple') return run(A.apple(), afterIn);
      if (a === 'out') return run(A.signOut(), function () { close(); });
      if (a === 'del') return run(A.remove(), function () { close(); });
      if (a === 'forgot') {
        var em = (wrap.querySelector('[name=em]') || {}).value || '';
        if (!em.trim()) { msg = 'اكتب إيميلك فوق، وبعدها اضغط «نسيت كلمة المرور»'; return draw(); }
        return run(A.reset(em.trim()), function () { ok = 'أرسلنا لك رابط تغيير كلمة المرور على إيميلك'; });
      }
    });
    wrap.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var f = e.target, v = function (n) { var i = f.querySelector('[name=' + n + ']'); return i ? i.value.trim() : ''; };
      var pwv = function (n) { var i = f.querySelector('[name=' + n + ']'); return i ? i.value : ''; };
      var fm = f.getAttribute('data-f');
      if (fm === 'name') return run(A.setName(v('nm')), function () { if (welcome) close(); else { mode = 'me'; ok = 'انحفظ اسمك'; } });
      if (fm === 'email') {
        var ne = v('em');
        return run(A.changeEmail(pwv('pw'), ne), function () { mode = 'me'; ok = 'أرسلنا رابط تأكيد على ' + ne + '. اضغطه، وبعدها سجّل دخول بالإيميل الجديد.'; });
      }
      if (fm === 'pass') return run(A.changePassword(pwv('pw'), pwv('npw')), function () { mode = 'me'; ok = 'تغيّرت كلمة المرور'; });
      var em = v('em'), pw = pwv('pw');
      if (mode === 'signup') {
        if (!v('nm')) { msg = 'اكتب اسمك'; return draw(); }
        return run(A.signUp(v('nm'), em, pw), function () { close(); });
      }
      return run(A.signIn(em, pw), afterIn);
    });
    if (S.Admin) { var oRole = S.Admin.onRole; S.Admin.onRole = function (r) { if (oRole) oRole(r); draw(); }; }
    return { open: open, close: close };
  };
})(window.Samra = window.Samra || {});
