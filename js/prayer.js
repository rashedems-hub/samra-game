/* أوقات الصلوات الخمس بالحساب الفلكي على طريقة أم القرى:
   الفجر 18.5 درجة، العصر بظل المثل، المغرب الغروب، العشاء بعد المغرب بساعة ونص (ساعتين في رمضان) */
(function (S) {
  var rad = Math.PI / 180;
  function sun(jd) {
    var D = jd - 2451545.0;
    var g = (357.529 + 0.98560028 * D) * rad;
    var q = 280.459 + 0.98564736 * D;
    var L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad;
    var e = (23.439 - 0.00000036 * D) * rad;
    var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / rad / 15;
    var eqt = q / 15 - ((ra % 24) + 24) % 24;
    eqt = ((eqt + 12) % 24 + 24) % 24 - 12;
    return { decl: Math.asin(Math.sin(e) * Math.sin(L)), eqt: eqt };
  }
  function hourAngle(alt, lat, decl) {
    var c = (Math.sin(alt * rad) - Math.sin(lat * rad) * Math.sin(decl)) / (Math.cos(lat * rad) * Math.cos(decl));
    return Math.acos(Math.max(-1, Math.min(1, c))) / rad / 15;
  }
  var NAMES = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
  function day(ms) {
    var c = S.Adhan.city(), lat = c[2], lng = c[3];
    var d = new Date(ms + 3 * 3600000), y = d.getUTCFullYear(), m = d.getUTCMonth(), dd = d.getUTCDate();
    var base = Date.UTC(y, m, dd);
    var jd = (base + 12 * 3600000) / 86400000 + 2440587.5 - lng / 360;
    var s = sun(jd), noon = 12 - lng / 15 - s.eqt;
    var asrAlt = Math.atan(1 / (1 + Math.tan(Math.abs(lat * rad - s.decl)))) / rad;
    function at(h) { return Math.ceil((base + h * 3600000) / 60000) * 60000; }
    var mg = S.Adhan.maghrib(base + 12 * 3600000 - 3 * 3600000);
    var ram = S.Adhan.inRamadan();
    var t = [at(noon - hourAngle(-18.5, lat, s.decl)), at(noon) + 60000, at(noon + hourAngle(asrAlt, lat, s.decl)), mg, mg + (ram ? 120 : 90) * 60000];
    return NAMES.map(function (n, i) { return { k: n[0], n: n[1], t: t[i] }; });
  }
  S.Prayer = {
    today: function (ms) { return day(ms == null ? Date.now() : ms); },
    /* الصلاة الجاية: لو خلصت صلوات اليوم نعرض فجر بكرة */
    next: function (ms) {
      ms = ms == null ? Date.now() : ms;
      var l = day(ms);
      for (var i = 0; i < l.length; i++) if (l[i].t > ms) return l[i];
      return day(ms + 86400000)[0];
    }
  };
})(window.Samra = window.Samra || {});
