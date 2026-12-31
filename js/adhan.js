/* وقت أذان المغرب (غروب الشمس) بالحساب الفلكي، وتذكير قبل الفطور بالأدعية الثابتة */
(function (S) {
  var store = window.localStorage || { getItem: function () { return null; }, setItem: function () {} };
  var CITIES = [
    ['taif', 'الطائف', 21.2703, 40.4158], ['riyadh', 'الرياض', 24.7136, 46.6753], ['makkah', 'مكة المكرمة', 21.4225, 39.8262],
    ['madinah', 'المدينة المنورة', 24.4672, 39.6111], ['jeddah', 'جدة', 21.5433, 39.1728], ['dammam', 'الدمام', 26.4207, 50.0888],
    ['buraydah', 'بريدة', 26.3260, 43.9750], ['abha', 'أبها', 18.2164, 42.5053], ['tabuk', 'تبوك', 28.3835, 36.5662],
    ['hail', 'حائل', 27.5114, 41.7208], ['jazan', 'جازان', 16.8892, 42.5511], ['najran', 'نجران', 17.4924, 44.1277],
    ['ahsa', 'الأحساء', 25.3833, 49.5833], ['sakaka', 'سكاكا', 29.9697, 40.2064], ['arar', 'عرعر', 30.9753, 41.0381],
    ['baha', 'الباحة', 20.0129, 41.4677], ['hafr', 'حفر الباطن', 28.4342, 45.9636]
  ];
  function city() {
    var id = store.getItem('samra_city') || 'taif';
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i][0] === id) return CITIES[i];
    return CITIES[0];
  }
  var rad = Math.PI / 180;
  /* غروب الشمس بمعادلة الشروق والغروب (NOAA)، الناتج: وقت بالميلي ثانية */
  function sunset(date, lat, lng) {
    var noonUtc = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12);
    var n = Math.round(noonUtc / 86400000 + 2440587.5 - 2451545 + 0.0008);
    var Js = n - lng / 360;
    var M = (357.5291 + 0.98560028 * Js) % 360;
    var C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
    var lam = (M + C + 180 + 102.9372) % 360;
    var Jt = 2451545 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * lam * rad);
    var dec = Math.asin(Math.sin(lam * rad) * Math.sin(23.4397 * rad));
    var cw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
    var w = Math.acos(Math.max(-1, Math.min(1, cw))) / rad;
    return (Jt + w / 360 - 2440587.5) * 86400000;
  }
  /* اليوم بتوقيت السعودية (UTC+3) */
  function ksaDay(ms) { return new Date(ms + 3 * 3600000); }
  function maghrib(ms) {
    var c = city(), d = ksaDay(ms == null ? Date.now() : ms);
    /* نقرّب للدقيقة اللي بعدها، مثل تقويم أم القرى */
    return Math.ceil(sunset(d, c[2], c[3]) / 60000) * 60000;
  }
  function fmt(ms) {
    var d = ksaDay(ms), h = d.getUTCHours(), m = d.getUTCMinutes();
    return ((h % 12) || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' ص' : ' م');
  }
  function inRamadan() {
    try {
      var p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', timeZone: 'Asia/Riyadh' }).formatToParts(new Date());
      for (var i = 0; i < p.length; i++) if (p[i].type === 'month') return parseInt(p[i].value, 10) === 9;
    } catch (e) {}
    return false;
  }
  /* التذكير: في رمضان بس (الأصل)، أو كل يوم، أو طافي */
  function mode() { return store.getItem('samra_remind') || 'ramadan'; }
  function active() { var m = mode(); return m === 'always' || (m === 'ramadan' && inRamadan()); }

  var NOTES = {
    before: {
      kind: 'before', title: '🌙 باقي ١٠ دقايق على أذان المغرب',
      lines: ['قال ﷺ: «ثلاثة لا تُرد دعوتهم: الإمام العادل، والصائم حين يفطر، ودعوة المظلوم»', 'وقت الإجابة قرّب، ادعوا لكم ولأهلكم:', '«ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار»'],
      src: 'رواه الترمذي (2525) وأحمد، وقال الترمذي: حديث حسن'
    },
    adhan: {
      kind: 'adhan', title: '🕌 حان أذان المغرب، تقبّل الله صيامكم',
      lines: ['سمّوا الله وأفطروا: «بسم الله»', 'وبعد الفطر قولوا:', '«ذهب الظمأ، وابتلّت العروق، وثبت الأجر إن شاء الله»'],
      src: 'كان النبي ﷺ يقولها إذا أفطر، رواه أبو داود (2357) وحسّنه الألباني'
    }
  };

  S.Adhan = {
    CITIES: CITIES, city: city, maghrib: maghrib, fmt: fmt, sunset: sunset, inRamadan: inRamadan, mode: mode, active: active, NOTES: NOTES,
    setCity: function (id) { store.setItem('samra_city', id); },
    setMode: function (m) { store.setItem('samra_remind', m); },
    /* كم باقي: نص قصير */
    left: function (ms) {
      var min = Math.ceil(ms / 60000);
      if (min <= 0) return 'الحين';
      var h = Math.floor(min / 60), m = min % 60;
      return 'باقي ' + (h ? h + ' س ' : '') + (m ? m + ' د' : '');
    }
  };
})(window.Samra = window.Samra || {});
