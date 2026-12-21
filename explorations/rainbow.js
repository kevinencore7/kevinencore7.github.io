// Descartes' rainbow: rays through a water sphere, with the refractive index on a slider.
// Plain script, no dependencies, nothing loaded from elsewhere. MIT licence.
// A ray entering at height h (of radius 10000) has sin i = h/10000 and sin r = sin i / n.
// Measured from the antisolar point, the primary bow is 4r - 2i and the secondary 180 + 2i - 6r.
// Each is stationary where cos^2 i = (n^2 - 1) / (k^2 + 2k), k internal reflections.
'use strict';
(function (root) {
  var D2R = Math.PI / 180;

  function angles(n, h) {
    var i = Math.asin(h / 10000), r = Math.asin(Math.sin(i) / n);
    return { i: i / D2R, r: r / D2R, th1: (4 * r - 2 * i) / D2R, th2: 180 + (2 * i - 6 * r) / D2R };
  }
  function bow(n, k) {
    var c2 = (n * n - 1) / (k * k + 2 * k);
    if (c2 >= 1 || c2 <= 0) return null;
    var h = 10000 * Math.sqrt(1 - c2), a = angles(n, h);
    return { h: h, theta: k === 1 ? a.th1 : a.th2 };
  }
  function dm(x) {   // degrees to "41°30.9′"
    var d = Math.floor(x + 1e-12), m = (x - d) * 60;
    if (m >= 59.95) { d += 1; m = 0; }
    return d + '°' + (m < 9.95 ? '0' : '') + m.toFixed(1) + '′';
  }

  // His two tables (1637), HF and the printed ONP and SQR, as degrees and minutes; and his
  // printed arcs FG, FK, from which ONP = 180 + FG - 2 FK and SQR = FK - ONP.
  var TABLE = [
    [1000, '168,30', '171,25', '5,40', '165,45'], [2000, '156,55', '162,48', '11,19', '151,29'],
    [3000, '145,4', '154,4', '17,56', '136,8'], [4000, '132,50', '145,10', '22,30', '122,4'],
    [5000, '120,0', '136,4', '27,52', '108,12'], [6000, '106,16', '126,40', '32,56', '93,44'],
    [7000, '91,8', '116,51', '37,26', '79,25'], [8000, '73,44', '106,30', '40,44', '65,46'],
    [8100, '71,48', '105,25', '40,58', '64,37'], [8200, '69,50', '104,20', '41,10', '63,10'],
    [8300, '67,48', '103,14', '41,20', '62,54'], [8400, '65,44', '102,9', '41,26', '61,43'],
    [8500, '63,34', '101,2', '41,30', '60,32'], [8600, '61,22', '99,56', '41,30', '58,26'],
    [8700, '59,4', '98,48', '41,28', '57,20'], [8800, '56,42', '97,40', '41,22', '56,18'],
    [8900, '54,16', '96,32', '41,12', '55,20'], [9000, '51,41', '95,22', '40,57', '54,25'],
    [9100, '49,0', '94,12', '40,36', '53,36'], [9200, '46,8', '93,2', '40,4', '52,58'],
    [9300, '43,8', '91,51', '39,26', '52,25'], [9400, '39,54', '90,38', '38,38', '52,0'],
    [9500, '36,24', '89,26', '37,32', '51,54'], [9600, '32,30', '88,12', '36,6', '52,6'],
    [9700, '28,8', '86,58', '34,12', '52,46'], [9800, '22,57', '85,43', '31,31', '54,12'],
    [10000, '0,0', '83,10', '13,40', '69,30']
  ];
  function mins(s) { var p = s.split(','); return 60 * +p[0] + +p[1]; }
  // Each row: printed values, what his own arcs give (in minutes), and which columns differ.
  function rows() {
    return TABLE.map(function (t) {
      var fg = mins(t[1]), fk = mins(t[2]), onp = mins(t[3]), sqr = mins(t[4]);
      var onpArcs = 180 * 60 + fg - 2 * fk, sqrArcs = fk - onp;
      return { hf: t[0], onp: onp / 60, sqr: sqr / 60, onpArcs: onpArcs / 60, sqrArcs: sqrArcs / 60,
        slipOnp: onp !== onpArcs, slipSqr: sqr !== sqrArcs };
    });
  }

  var core = { angles: angles, bow: bow, dm: dm, rows: rows };
  if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }

  // ---- the page ----
  var $ = function (id) { return document.getElementById(id); };
  var DESCARTES = 250 / 187, ROWS = rows();

  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  function setup(cv) {
    var dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g: g, w: w, h: h };
  }

  // Draw both curves for n over h in [h0, h1], angles [y0, y1].
  function plot(cv, n, h0, h1, y0, y1, ticksX, ticksY) {
    var s = setup(cv), g = s.g, L = 40, R = 10, T = 10, B = 26;
    var ink = css('--ink') || '#1d2733', quiet = css('--quiet') || '#5d6672',
      rule = css('--rule') || '#c9bfae', verd = css('--verdigris') || '#2e6b5e';
    var X = function (h) { return L + (h - h0) / (h1 - h0) * (s.w - L - R); };
    var Y = function (a) { return T + (y1 - a) / (y1 - y0) * (s.h - T - B); };
    g.clearRect(0, 0, s.w, s.h);
    g.font = '11px serif'; g.lineWidth = 1;
    g.strokeStyle = rule; g.fillStyle = quiet;
    ticksY.forEach(function (a) {
      g.beginPath(); g.moveTo(L, Y(a) + 0.5); g.lineTo(s.w - R, Y(a) + 0.5); g.stroke();
      g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(a + '°', L - 4, Y(a));
    });
    ticksX.forEach(function (h, j) {
      g.textAlign = j === ticksX.length - 1 ? 'right' : 'center'; g.textBaseline = 'top'; g.fillText(String(h), X(h), s.h - B + 6);
    });
    g.save(); g.beginPath(); g.rect(L, T, s.w - L - R, s.h - T - B); g.clip();
    [['th1', ink, []], ['th2', ink, [5, 3]]].forEach(function (c) {
      g.strokeStyle = c[1]; g.setLineDash(c[2]); g.lineWidth = 1.5; g.beginPath();
      for (var k = 0; k <= 600; k++) {
        var hh = h0 + (h1 - h0) * k / 600, a = angles(n, Math.min(hh, 10000))[c[0]];
        if (k) g.lineTo(X(hh), Y(a)); else g.moveTo(X(hh), Y(a));
      }
      g.stroke();
    });
    g.setLineDash([]);
    // his printed values: filled where his own arcs agree, hollow where they don't
    ROWS.forEach(function (r) {
      if (r.hf < h0 || r.hf > h1) return;
      [[r.onp, r.slipOnp], [r.sqr, r.slipSqr]].forEach(function (p) {
        g.beginPath(); g.arc(X(r.hf), Y(p[0]), p[1] ? 4 : 2.5, 0, 2 * Math.PI);
        if (p[1]) { g.strokeStyle = ink; g.lineWidth = 1.2; g.stroke(); }
        else { g.fillStyle = quiet; g.fill(); }
      });
    });
    // the two extrema for this n
    [1, 2].forEach(function (k) {
      var b = bow(n, k); if (!b) return;
      g.strokeStyle = verd; g.lineWidth = 1; g.setLineDash([2, 3]);
      g.beginPath(); g.moveTo(X(b.h), Y(b.theta)); g.lineTo(X(b.h), s.h - B); g.stroke();
      g.setLineDash([]); g.fillStyle = verd;
      g.beginPath(); g.arc(X(b.h), Y(b.theta), 3.5, 0, 2 * Math.PI); g.fill();
    });
    g.restore();
  }

  function update() {
    var n = +$('n').value;
    $('nval').textContent = 'n = ' + n.toFixed(5) + (Math.abs(n - DESCARTES) < 5e-6 ? ' (250/187, Descartes)' : '');
    var b1 = bow(n, 1), b2 = bow(n, 2);
    $('b1').textContent = 'Primary bow (one reflection): at most ' + dm(b1.theta) + ' from the antisolar point, for the ray at h = ' + Math.round(b1.h) + '.';
    $('b2').textContent = 'Secondary bow (two reflections): at least ' + dm(b2.theta) + ', for the ray at h = ' + Math.round(b2.h) + '.';
    $('b3').textContent = 'Dark band between them: ' + (b2.theta - b1.theta).toFixed(2) + '° wide.';
    plot($('full'), n, 0, 10000, 0, 180, [0, 2000, 4000, 6000, 8000, 10000], [0, 30, 60, 90, 120, 150, 180]);
    plot($('zoom'), n, 8000, 10000, 35, 70, [8000, 8400, 8800, 9200, 9600, 10000], [35, 40, 45, 50, 55, 60, 65, 70]);
  }

  function start() {
    $('n').addEventListener('input', update);
    Array.prototype.forEach.call(document.querySelectorAll('[data-n]'), function (btn) {
      btn.addEventListener('click', function () { $('n').value = btn.getAttribute('data-n'); update(); });
    });
    window.addEventListener('resize', update);
    update();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
