// Riffle shuffles of a 52-card deck: a deck to riffle one Gilbert-Shannon-Reeds shuffle at a
// time, and the exact distance from uniform after k shuffles, computed here with BigInt.
// Plain JS, no dependencies, no network. Kevin Encore, MIT licence.
'use strict';
(function (root) {

  var N = 52, KMAX = 12;

  // ---- exact arithmetic ----

  // Eulerian numbers by rising sequences: E[r] = number of arrangements of n cards with
  // r rising sequences (r = 1..n). Recurrence on n: E(n,r) = r E(n-1,r) + (n-r+1) E(n-1,r-1).
  function eulerian(n) {
    var e = [0n, 1n], m, r, next;
    for (m = 2; m <= n; m++) {
      next = [0n];
      for (r = 1; r <= m; r++) {
        next[r] = BigInt(r) * (e[r] || 0n) + BigInt(m - r + 1) * (e[r - 1] || 0n);
      }
      e = next;
    }
    return e;
  }

  function binom(a, b) {          // C(a, b) for BigInt a >= 0, small integer b
    if (a < BigInt(b)) return 0n;
    var c = 1n, i;
    for (i = 0; i < b; i++) c = c * (a - BigInt(i)) / BigInt(i + 1);
    return c;
  }

  function factorial(n) { var f = 1n, i; for (i = 2; i <= n; i++) f *= BigInt(i); return f; }

  var EUL = eulerian(N), FACT = factorial(N);

  // After k shuffles an arrangement with r rising sequences has probability
  // C(2^k + n - r, n) / 2^(kn). Returns the numerators W[r] over the common denominator 2^(kn).
  function weights(k) {
    var a = 1n << BigInt(k), w = [0n], r;
    for (r = 1; r <= N; r++) w[r] = binom(a + BigInt(N - r), N);
    return w;
  }

  // Everything for one k as exact fractions {num, den}.
  //   tv  = 1/2 sum_r A(n,r) |W_r/2^(kn) - 1/n!|
  //   sep = 1 - n! min W / 2^(kn)   (the minimum is at r = n)
  //   meanR = sum_r r A(n,r) W_r / 2^(kn)
  // Also checks sum A = n! and sum A W = 2^(kn) (Worpitzky).
  function exact(k) {
    var D = 1n << BigInt(k * N), w = weights(k), r, d, tvn = 0n, tot = 0n, cnt = 0n, mr = 0n;
    for (r = 1; r <= N; r++) {
      cnt += EUL[r];
      tot += EUL[r] * w[r];
      mr += BigInt(r) * EUL[r] * w[r];
      d = w[r] * FACT - D;
      tvn += EUL[r] * (d < 0n ? -d : d);
    }
    if (cnt !== FACT || tot !== D) throw new Error('identity check failed at k = ' + k);
    return {
      k: k,
      tv: { num: tvn, den: 2n * D * FACT },
      oneMinusTv: { num: 2n * D * FACT - tvn, den: 2n * D * FACT },
      sep: { num: D - FACT * w[N], den: D },
      meanR: { num: mr, den: D }
    };
  }

  // num/den (positive) to s significant digits, rounded half up: {digits, e} meaning
  // d1.d2d3... x 10^e, with digits a string of length s.
  function sig(num, den, s) {
    if (num === 0n) return { digits: '0'.repeat(s), e: 0, zero: true };
    var e = num.toString().length - den.toString().length, q, lo, hi;
    // fix e so that 10^e <= num/den < 10^(e+1)
    for (;;) {
      lo = e >= 0 ? num >= den * 10n ** BigInt(e) : num * 10n ** BigInt(-e) >= den;
      hi = e + 1 >= 0 ? num < den * 10n ** BigInt(e + 1) : num * 10n ** BigInt(-e - 1) < den;
      if (!lo) e--; else if (!hi) e++; else break;
    }
    var p = s - 1 - e;    // scale so that the integer part has s digits
    var n2 = p >= 0 ? num * 10n ** BigInt(p) : num, d2 = p >= 0 ? den : den * 10n ** BigInt(-p);
    q = (2n * n2 + d2) / (2n * d2);
    if (q.toString().length > s) { q = q / 10n; e++; }
    return { digits: q.toString(), e: e };
  }

  // Fixed notation with s significant digits (value below 10).
  function fixed(f, s) {
    var g = sig(f.num, f.den, s);
    if (g.zero) return '0';
    if (g.e >= 0) return g.digits.slice(0, g.e + 1) + (s > g.e + 1 ? '.' + g.digits.slice(g.e + 1) : '');
    return '0.' + '0'.repeat(-g.e - 1) + g.digits;
  }
  // Like fixed, but trailing zeros dropped and an exact 1 written "1".
  function short(f, s) {
    if (f.num === f.den) return '1';
    var t = fixed(f, s);
    return t.indexOf('.') < 0 ? t : t.replace(/0+$/, '').replace(/\.$/, '');
  }
  // m.mmmme-X with s significant digits, as in my notes' output.
  function sci(f, s) {
    var g = sig(f.num, f.den, s);
    return g.digits[0] + '.' + g.digits.slice(1) + 'e' + (g.e < 0 ? '-' : '+') + Math.abs(g.e);
  }
  // Rounded to d decimal places.
  function places(f, d) {
    var q = (2n * f.num * 10n ** BigInt(d) + f.den) / (2n * f.den), t = q.toString();
    while (t.length <= d) t = '0' + t;
    return d ? t.slice(0, t.length - d) + '.' + t.slice(t.length - d) : t;
  }

  // How many times as likely as under a uniform shuffle is one arrangement with r rising
  // sequences after k shuffles: n! W_r / 2^(kn).
  function ratio(k, r) {
    return { num: FACT * weights(k)[r], den: 1n << BigInt(k * N) };
  }

  function table() {
    var rows = [], k;
    for (k = 1; k <= KMAX; k++) rows.push(exact(k));
    return rows;
  }

  // ---- the deck ----

  // A deck is an array of card values 0..51, deck[0] the top card. New-deck order is 0..51.
  function newDeck() { var d = [], i; for (i = 0; i < N; i++) d.push(i); return d; }

  // One GSR riffle. Cut: each of the 52 cards is a fair coin flip, the count of heads is the
  // number of cards cut off the top (binomial). Drop: cards fall one at a time from the bottoms
  // of the two packets, from a packet of A cards (the other has B) with chance A/(A+B).
  function riffle(deck, rnd) {
    var n = deck.length, c = 0, i;
    for (i = 0; i < n; i++) if (rnd() < 0.5) c++;
    var top = deck.slice(0, c), bot = deck.slice(c), out = new Array(n), a = top.length, b = bot.length;
    for (i = n - 1; i >= 0; i--) {               // the first card dropped ends at the bottom
      if (rnd() * (a + b) < a) out[i] = top[--a]; else out[i] = bot[--b];
    }
    return { deck: out, cut: c };
  }

  // Rising sequences: r = 1 + #{x : card x+1 lies above card x}. Also each card's sequence
  // number (1..r, in order of card values), for drawing.
  function rising(deck) {
    var n = deck.length, pos = new Array(n), seq = new Array(n), i, r = 1;
    for (i = 0; i < n; i++) pos[deck[i]] = i;
    seq[0] = 1;
    for (i = 1; i < n; i++) { if (pos[i] < pos[i - 1]) r++; seq[i] = r; }
    return { r: r, seq: seq };
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  var core = { N: N, KMAX: KMAX, eulerian: eulerian, weights: weights, exact: exact, table: table, ratio: ratio,
    fixed: fixed, short: short, sci: sci, places: places, newDeck: newDeck, riffle: riffle,
    rising: rising, mulberry32: mulberry32 };

  if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }
  if (typeof document === 'undefined') return;

  // ---- the page ----

  var $ = function (id) { return document.getElementById(id); };
  var SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  function name(v) { return RANKS[v % 13] + SUITS[Math.floor(v / 13)]; }
  var SEQCOL = ['#1d2733', '#2e6b5e', '#8a7f6c'];

  var rnd = Math.random, deck = newDeck(), k = 0, history = [], rows = null;

  function sciPretty(f) {             // 1.80 x 10^52, for the likelihood ratio
    var t = sci(f, 3), m = t.split('e'), e = +m[1];
    if (e >= -2 && e <= 3) return short(f, 3);
    return m[0] + ' × 10' + String(e).replace('-', '−').split('').map(function (ch) {
      return '⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(ch)] || '⁻';
    }).join('');
  }

  function drawDeck() {
    var cv = $('deck'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height, rs = rising(deck);
    var bw = W / N, i, v, h;
    ctx.fillStyle = '#f4efe4'; ctx.fillRect(0, 0, W, H);
    for (i = 0; i < N; i++) {
      v = deck[i]; h = (v + 1) / N * (H - 8);
      ctx.fillStyle = SEQCOL[(rs.seq[v] - 1) % 3];
      ctx.fillRect(i * bw + 1, H - h, Math.max(1, bw - 2), h);
    }
    cv.dataset.r = rs.r;
    var cards = $('cards'); cards.textContent = '';
    for (i = 0; i < N; i++) {
      var s = document.createElement('span');
      s.textContent = name(deck[i]);
      s.style.color = SEQCOL[(rs.seq[deck[i]] - 1) % 3];
      cards.appendChild(s);
      cards.appendChild(document.createTextNode(' '));
    }
    return rs.r;
  }

  function status(r, cut) {
    var t;
    if (k === 0) t = 'A new deck, in order: one rising sequence. Press “Riffle once”.';
    else {
      t = 'After ' + k + ' riffle' + (k > 1 ? 's' : '') + ': ' + r + ' rising sequence' + (r > 1 ? 's' : '') +
        ' (at most ' + Math.min(N, Math.pow(2, k)) + ' possible). The last cut put ' + cut + ' card' + (cut === 1 ? '' : 's') + ' on top. ';
      t += 'This exact order now has ' + sciPretty(ratio(k, r)) + ' times the chance it would have in a perfectly uniform shuffle.';
    }
    $('status').textContent = t;
  }

  function addHistory(cut, r) {
    var tr = document.createElement('tr'), cells = [k, cut + ' / ' + (N - cut), r, sciPretty(ratio(k, r))];
    cells.forEach(function (c) { var td = document.createElement('td'); td.textContent = c; tr.appendChild(td); });
    $('hist').appendChild(tr);
    history.push({ k: k, cut: cut, r: r });
  }

  function doRiffle() {
    var res = riffle(deck, rnd);
    deck = res.deck; k++;
    var r = drawDeck();
    addHistory(res.cut, r);
    status(r, res.cut);
    markK();
  }

  function reset() {
    deck = newDeck(); k = 0; history = []; $('hist').textContent = '';
    status(drawDeck(), 0); markK();
  }

  // ---- the curves ----

  var SVGNS = null;   // taken from the page's own svg element in drawCurves
  function el(tag, attrs, text) {
    var e = document.createElementNS(SVGNS, tag), a;
    for (a in attrs) e.setAttribute(a, attrs[a]);
    if (text != null) e.textContent = text;
    return e;
  }
  var PX = { l: 44, r: 12, t: 12, b: 38, w: 560, h: 280 };
  function xk(kk) { return PX.l + (kk - 1) / (KMAX - 1) * (PX.w - PX.l - PX.r); }
  function yv(v) { return PX.t + (1 - v) * (PX.h - PX.t - PX.b); }

  function drawCurves() {
    var svg = $('curves'), i, v, pts;
    SVGNS = svg.namespaceURI;
    svg.textContent = '';
    svg.appendChild(el('title', {}, 'Distance from uniform after k riffle shuffles of 52 cards'));
    svg.appendChild(el('desc', {}, 'Two curves for k = 1 to 12, computed exactly in this page. Total variation distance stays at 1 to four shuffles, then falls to 0.924, 0.614, 0.334 at seven, and halves with each further shuffle. Separation distance stays near 1 through eight shuffles and is still 0.28 at twelve.'));
    for (v = 0; v <= 1.0001; v += 0.25) {
      svg.appendChild(el('line', { x1: PX.l, x2: PX.w - PX.r, y1: yv(v), y2: yv(v), stroke: '#c9bfae', 'stroke-width': v === 0.5 ? 1 : 0.6, 'stroke-dasharray': v === 0.5 ? '4 3' : '' }));
      svg.appendChild(el('text', { x: PX.l - 6, y: yv(v) + 4, 'text-anchor': 'end', 'font-size': 12, fill: '#5d6672' }, v.toFixed(2)));
    }
    for (i = 1; i <= KMAX; i++) svg.appendChild(el('text', { x: xk(i), y: PX.h - PX.b + 16, 'text-anchor': 'middle', 'font-size': 12, fill: '#5d6672' }, String(i)));
    svg.appendChild(el('text', { x: (PX.l + PX.w - PX.r) / 2, y: PX.h - 4, 'text-anchor': 'middle', 'font-size': 12, fill: '#5d6672' }, 'riffle shuffles, k'));
    svg.appendChild(el('line', { id: 'kmark', x1: 0, x2: 0, y1: PX.t, y2: PX.h - PX.b, stroke: '#1d2733', 'stroke-width': 1, 'stroke-dasharray': '2 3', visibility: 'hidden' }));
    function curve(key, colour, dash) {
      pts = rows.map(function (row) { return xk(row.k) + ',' + yv(Number(fixed(row[key], 17))).toFixed(2); }).join(' ');
      svg.appendChild(el('polyline', { points: pts, fill: 'none', stroke: colour, 'stroke-width': 1.6, 'stroke-dasharray': dash }));
      rows.forEach(function (row) {
        svg.appendChild(el('circle', { cx: xk(row.k), cy: yv(Number(fixed(row[key], 17))), r: 2.6, fill: colour }));
      });
    }
    curve('sep', '#1d2733', '5 3');
    curve('tv', '#2e6b5e', '');
    svg.appendChild(el('text', { x: xk(9.15), y: yv(0.93) - 8, 'font-size': 12, fill: '#1d2733' }, 'separation'));
    svg.appendChild(el('text', { x: xk(4.6), y: yv(0.334) + 4, 'font-size': 12, fill: '#2e6b5e' }, 'total variation'));
  }

  function markK() {
    var m = $('kmark'); if (!m) return;
    if (k >= 1 && k <= KMAX) { m.setAttribute('x1', xk(k)); m.setAttribute('x2', xk(k)); m.setAttribute('visibility', 'visible'); }
    else m.setAttribute('visibility', 'hidden');
    var trs = $('tvrows').children, i;
    for (i = 0; i < trs.length; i++) trs[i].classList.toggle('here', i + 1 === k);
  }

  function fillTable() {
    var tb = $('tvrows'), digits = $('digits');
    tb.textContent = ''; digits.textContent = '';
    rows.forEach(function (row) {
      var tr = document.createElement('tr');
      tr.dataset.k = row.k;
      tr.dataset.tv20 = fixed(row.tv, 20);
      tr.dataset.sep15 = short(row.sep, 15);
      tr.dataset.omt = sci(row.oneMinusTv, 5);
      tr.dataset.meanr = places(row.meanR, 4);
      [row.k, places(row.tv, 3), places(row.sep, 6), places(row.meanR, 4)].forEach(function (c) {
        var td = document.createElement('td'); td.textContent = c; tr.appendChild(td);
      });
      tb.appendChild(tr);
      var li = document.createElement('li');
      li.textContent = 'k = ' + row.k + ': ' + fixed(row.tv, 20);
      digits.appendChild(li);
    });
  }

  function start() {
    var t0 = performance.now();
    rows = table();
    var ms = performance.now() - t0;
    fillTable(); drawCurves();
    var big = rows.reduce(function (m, row) { return Math.max(m, row.tv.den.toString().length); }, 0);
    $('timing').textContent = 'Computed in your browser just now, as exact fractions (denominators of up to ' +
      big + ' digits), in ' + ms.toFixed(0) + ' ms.';
    reset();
    $('riffle').addEventListener('click', doRiffle);
    $('reset').addEventListener('click', reset);
    $('riffle').disabled = false; $('reset').disabled = false;
  }

  root.shuffleState = function () { return { deck: deck.slice(), k: k, history: history.slice() }; };
  root.shuffleSeed = function (s) { rnd = mulberry32(s); };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
