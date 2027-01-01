// Gregorian Easter four ways: Gauss's rule as printed in 1800 (with his two exceptions), the same
// rule with his 1816 lunar term, the Meeus/Butcher integer algorithm, and a Clavian epact table.
// Plain script, nothing loaded from elsewhere. Code MIT licence.
// A date is [month, day]; a "March day" counts on past 31, so 32 is 1 April.
'use strict';
(function (root) {
  var LO = 1583, HI = 4099, MAX = 9999;

  function md(marchDay) { return marchDay <= 31 ? [3, marchDay] : [4, marchDay - 31]; }

  // Gauss, Monatliche Correspondenz 2 (1800) 121-130. p1816: the Berichtigung of 1816.
  // exceptions false gives the rule with both exceptions taken out (not what Gauss printed).
  function gauss(y, p1816, exceptions) {
    var a = y % 19, b = y % 4, c = y % 7, k = Math.floor(y / 100);
    var p = p1816 ? Math.floor((13 + 8 * k) / 25) : Math.floor(k / 3), q = Math.floor(k / 4);
    var M = (15 + k - p - q) % 30, N = (4 + k - q) % 7;
    var d = (19 * a + M) % 30, e = (2 * b + 4 * c + 6 * d + N) % 7;
    var raw = 22 + d + e, day = raw, exc = 0;
    if (exceptions !== false) {
      if (d === 29 && e === 6) { day = raw - 7; exc = 1; }
      else if (d === 28 && e === 6 && (11 * M + 11) % 30 < 19) { day = raw - 7; exc = 2; }
    }
    return { date: md(day), raw: md(raw), exc: exc, a: a, b: b, c: c, k: k, p: p, q: q, M: M, N: N, d: d, e: e };
  }

  // Meeus, Astronomical Algorithms, ch. 8 (the Butcher algorithm).
  function meeus(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    var n = h + l - 7 * m + 114;
    return { date: [Math.floor(n / 31), n % 31 + 1], a: a, b: b, c: c, d: d, e: e, f: f, g: g, h: h, i: i, k: k, l: l, m: m };
  }

  // Clavian table. Epact = 11(G - 1) + 1 - S + L (mod 30): S counts the century years after 1582
  // that are not leap years (solar equation), L the lunar-equation years (1800, then +300 seven
  // times, then +400, repeating: 8 in each 2500 years). Epact 24, and 25 with G > 11, move up one.
  // The Paschal full moon is March day 44 - epact (74 - epact if that is before March 21); Easter is
  // the next Sunday after it. Weekday from a day count (Julian Day Number).
  function lunarCount(y) {
    var n = 0, t = 1800, i = 0;
    while (t <= y) { n++; i++; t += (i % 8 === 0) ? 400 : 300; }
    return n;
  }
  function solarCount(y) {
    var n = 0;
    for (var t = 1700; t <= y; t += 100) if (t % 400 !== 0) n++;
    return n;
  }
  function jdn(y, m, d) {
    var a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  function clavian(y) {
    var G = y % 19 + 1, S = solarCount(y), L = lunarCount(y);
    var epact = (((11 * (G - 1) + 1 - S + L) % 30) + 30) % 30, used = epact;
    if (epact === 24 || (epact === 25 && G > 11)) used = epact + 1;
    var pfm = 44 - used; if (pfm < 21) pfm += 30;
    var f = md(pfm), wd = (jdn(y, f[0], f[1]) + 1) % 7;   // 0 = Sunday
    return { date: md(pfm + 7 - wd), G: G, S: S, L: L, epact: epact, used: used, pfm: f, pfmWeekday: wd };
  }

  function same(x, y) { return x[0] === y[0] && x[1] === y[1]; }

  // Years in [lo, hi] where the rule without its exceptions differs from Meeus.
  function stripped(lo, hi) {
    var out = [];
    for (var y = lo; y <= hi; y++) {
      var g = gauss(y, false, false), m = meeus(y).date;
      if (!same(g.date, m)) out.push({ year: y, g: g, m: m, kind: (g.d === 29 ? 1 : (g.d === 28 && (11 * g.M + 11) % 30 < 19) ? 2 : 0) });
    }
    return out;
  }

  var core = { LO: LO, HI: HI, MAX: MAX, gauss: gauss, meeus: meeus, clavian: clavian, stripped: stripped, same: same };
  if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }

  // ---- the page ----
  var MONTH = { 3: 'March', 4: 'April' }, WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function $(id) { return root.document.getElementById(id); }
  function fd(x) { return x[1] + ' ' + MONTH[x[0]]; }
  function el(tag, text, cls) { var e = root.document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }
  function row(tb, cells, head) {
    var tr = el('tr');
    cells.forEach(function (c, i) { tr.appendChild(el(i === 0 && head ? 'th' : 'td', c)); if (i === 0 && head) tr.firstChild.scope = 'row'; });
    tb.appendChild(tr);
  }

  function show() {
    var y = parseInt($('year').value, 10), out = $('result'), steps = $('steps');
    steps.textContent = '';
    if (!(y >= LO && y <= MAX)) { out.textContent = 'Give a year from ' + LO + ' to ' + MAX + '.'; return; }
    var g0 = gauss(y, false), g1 = gauss(y, true), m = meeus(y), c = clavian(y);
    var all = [g0.date, g1.date, m.date, c.date], agree = all.every(function (x) { return same(x, m.date); });
    out.textContent = 'Easter ' + y + ': ' + (agree ? fd(m.date) + ', by all four.' :
      'Gauss 1800 ' + fd(g0.date) + ', Gauss 1816 ' + fd(g1.date) + ', Meeus ' + fd(m.date) + ', Clavian table ' + fd(c.date) + '. The 1800 lunar term is wrong here: see the 1816 correction below.');
    var tb = el('tbody');
    function excText(g) { return g.exc === 1 ? 'exception I: 26 April becomes 19 April' : g.exc === 2 ? 'exception II: 25 April becomes 18 April' : 'no exception applies'; }
    row(tb, ['Gauss 1800', 'a = ' + g0.a + ', b = ' + g0.b + ', c = ' + g0.c + ', k = ' + g0.k + ', p = ⌊k/3⌋ = ' + g0.p + ', q = ' + g0.q +
      ', M = ' + g0.M + ', N = ' + g0.N + ', d = ' + g0.d + ', e = ' + g0.e + '; 22 + d + e gives ' + fd(g0.raw) + '; ' + excText(g0), fd(g0.date)], true);
    row(tb, ['Gauss 1816', 'p = ⌊(13 + 8k)/25⌋ = ' + g1.p + ', M = ' + g1.M + ', d = ' + g1.d + ', e = ' + g1.e + '; 22 + d + e gives ' + fd(g1.raw) + '; ' + excText(g1), fd(g1.date)], true);
    row(tb, ['Meeus', 'a = ' + m.a + ', b = ' + m.b + ', c = ' + m.c + ', d = ' + m.d + ', e = ' + m.e + ', f = ' + m.f + ', g = ' + m.g + ', h = ' + m.h +
      ', i = ' + m.i + ', k = ' + m.k + ', l = ' + m.l + ', m = ' + m.m, fd(m.date)], true);
    row(tb, ['Clavian table', 'golden number ' + c.G + ', solar equations ' + c.S + ', lunar equations ' + c.L + ', epact ' + c.epact +
      (c.used !== c.epact ? ' (read as ' + c.used + ')' : '') + '; Paschal full moon ' + fd(c.pfm) + ', a ' + WD[c.pfmWeekday], fd(c.date)], true);
    steps.appendChild(tb);
  }

  function table() {
    var rows = stripped(LO, HI), tb = $('t23'), n = [0, 0, 0];
    rows.forEach(function (r) {
      n[r.kind]++;
      row(tb, [String(r.year), String(r.g.a), String(r.g.M), String(r.g.d), String(r.g.e), fd(r.g.date), fd(r.m), r.kind === 1 ? 'I' : r.kind === 2 ? 'II' : '?'], true);
    });
    $('t23note').textContent = 'Computed here just now: ' + rows.length + ' years, ' + n[1] + ' under exception I and ' + n[2] + ' under exception II' +
      (n[0] ? ', and ' + n[0] + ' under neither.' : '; none under neither.');
  }

  function start() {
    $('year').addEventListener('input', show);
    $('form').addEventListener('submit', function (ev) { ev.preventDefault(); show(); });
    Array.prototype.forEach.call(root.document.querySelectorAll('button[data-year]'), function (b) {
      b.addEventListener('click', function () { $('year').value = b.getAttribute('data-year'); show(); });
    });
    show(); table();
  }
  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
