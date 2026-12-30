// Langton's ant, twice: from a blank grid (the 104-step highway) and from Benjamin Gundersen's
// 741-cell board (a spiral that never settles). Plain script, nothing loaded from elsewhere.
// Code MIT licence. The board below is Gundersen's board.txt (2026), CC BY 4.0, unchanged.
// Rule RL: on a white cell turn right, on a black cell turn left; flip the cell; step forward.
// Coordinates have y up; the ant starts heading north (0, 1).
'use strict';
(function (root) {
  var OFF = 1048576, W = 2097152;   // cell (x, y) is the number (x + OFF) * W + (y + OFF)
  function key(x, y) { return (x + OFF) * W + (y + OFF); }
  function cellX(k) { return Math.floor(k / W) - OFF; }
  function cellY(k) { return k % W - OFF; }

  // Gundersen's board: row i, column j is the cell (j - 38, 46 - i), X is black (as his check.py
  // states). The ant starts at (-8, 40) heading north.
  var BOARD = [
    '................XX..XX........................................................',
    '...........XX..X..XXXXX.......................................................',
    '......XX..X..X..X...XX.X..............................................XX......',
    '.....X..X..X...X...X.X.XX..............................................XX.....',
    '....XXX...X...XX..XX.X.X.X..........................................X.XX.X....',
    '....X.XXXXX..X...X...XX..XX........................................XX.X..X....',
    '................XX..XXX..X.X......XX..XX..XX..XX..XX..XX..XX..XX..X.X.X.X.....',
    '......XXXXXX...X...X..X.X..XX.X.XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX.XX.X.......',
    '.......X.XXXXX....XX..XX...X.X.X..XX..XX..XX..XX..XX..XX..XX..XX...XX.XX.X....',
    '........X........X...X.X..X..XX....................................XX.....X...',
    '.........X..........XX.X.X...XXX...................................X......X...',
    '.........X.........X........X......................................X..........',
    '........XXX...........XXX..X..................................................',
    '........XXX..........X..X.X...............................................X...',
    '.........X..............XX.................................................X..',
    '.........X.............X...................................................X..',
    '........XXX...................................................................',
    '........XXX...................................................................',
    '.........X.................................................................X..',
    '.........X................................................................X.X.',
    '........XXX.................................................................X.',
    '........XXX.............................................................X..X..',
    '.........X...............................................................X....',
    '.........X............................................................X..XX.X.',
    '........XXX............................................................X...X.X',
    '........XXX.........................................................X..XX....X',
    '.........X...........................................................X...X..X.',
    '.........X........................................................X..XX..XX.X.',
    '........XXX........................................................X...X...XXX',
    '........XXX.....................................................X..XX..XXXXXXX',
    '.........X.......................................................X...XXXX...X.',
    '.........X....................................................X..X.XXX...XXX..',
    '........XXX....................................................XXX....X...X...',
    '........XXX....................................................X...X...XXX....',
    '.........X......................................................X...X...X.....',
    '.........X.......................................................X...XXX......',
    '........XXX.......................................................X...X.......',
    '........XXX........................................................XXX........',
    '.........X.........................................................XX.........',
    '.........X.........................................................XX.........',
    '........XXX........................................................XXX........',
    '........XXX........................................................XXX........',
    '.........X..........................................................X.........',
    '.........X..........................................................X.........',
    '........XXX........................................................XXX........',
    '........XXX........................................................XXX........',
    '.........X..........................................................X.........',
    '.........X..........................................................X.........',
    '........XXX........................................................XXX........',
    '........XXX........................................................XXX........',
    '.........X..........................................................X.........',
    '.........X..........................................................X.........',
    '........XXX........................................................XXX........',
    '........XXX........................................................XXX........',
    '.........XX.........................................................X.........',
    '.........XX.........................................................X.........',
    '........XXX........................................................XXX........',
    '.......X...X.......................................................XXX........',
    '......XXX...X.......................................................X.........',
    '.....X...X...X......................................................X.........',
    '....XXX...X...X....................................................XXX........',
    '...X...X....XXX....................................................XXX........',
    '..XXX...XXX.X..X....................................................X.........',
    '.X...XXXX...X.......................................................X.........',
    'XXXXXXX..XX..X.....................................................XXX........',
    'XXX...X...X........................................................XXX........',
    '.X.XX..XX..X........................................................X.........',
    '.X..X...X...........................................................X.........',
    'X....XX..X.........................................................XXX........',
    'X.X...X............................................................XXX........',
    '.X.XX..X..............................................X.............X.........',
    '....X...............................................XX..............X.........',
    '..X..X..X..........................................X.X..X..........XXX........',
    '.X......X.........................................X..XXX...........XXX........',
    '.X.X...XX........................................X........X.........X.........',
    '..X.XX.XX...XX..XX..XX..XX..XX..XX..XX..XX..XXXXX...X.X.XX..........X.........',
    '.....X.XX.XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX..X..X.X...X........X........',
    '...X.X.X.X..XX..XX..XX..XX..XX..XX..XX..XX..XX..X.X...XX..XX....XXXXX.X.......',
    '..X..X.XX........................................XX..X.X..X...X...XXXXXX......',
    '..X.XX.X..........................................X.X..XXX..XX................',
    '...XX..............................................XX..XX...X...X..XXXXX.X....',
    '....XX..............................................X.X.X.XX..XX...X...XXX....',
    '.....................................................XX.X.X...X...X..X..X.....',
    '......................................................X.XX...X..X..X..XX......',
    '.......................................................XXXXX..X..XX...........',
    '........................................................XX..XX................'
  ];

  function Ant(board) {
    this.g = new Set(); this.t = 0;
    this.x = 0; this.y = 0; this.dx = 0; this.dy = 1;
    this.minx = this.maxx = this.miny = this.maxy = 0;
    if (board) {
      for (var i = 0; i < board.length; i++)
        for (var j = 0; j < board[i].length; j++)
          if (board[i][j] === 'X') { this.g.add(key(j - 38, 46 - i)); this.grow(j - 38, 46 - i); }
      this.x = -8; this.y = 40; this.grow(-8, 40);
    }
  }
  Ant.prototype.grow = function (x, y) {
    if (x < this.minx) this.minx = x; if (x > this.maxx) this.maxx = x;
    if (y < this.miny) this.miny = y; if (y > this.maxy) this.maxy = y;
  };
  // One step; returns the colour read (0 white, 1 black).
  Ant.prototype.step = function () {
    var k = key(this.x, this.y), t = this.dx, c = this.g.has(k) ? 1 : 0;
    if (c) { this.dx = -this.dy; this.dy = t; this.g.delete(k); }   // black: left
    else { this.dx = this.dy; this.dy = -t; this.g.add(k); }        // white: right
    this.x += this.dx; this.y += this.dy; this.t++;
    this.grow(this.x, this.y);
    return c;
  };
  Ant.prototype.black = function (x, y) { return this.g.has(key(x, y)) ? 1 : 0; };

  // Run the blank-grid ant for n steps, recording what it reads and where it is after each move.
  function record(n) {
    var a = new Ant(), reads = new Uint8Array(n), xs = new Int32Array(n + 1), ys = new Int32Array(n + 1);
    for (var s = 0; s < n; s++) { reads[s] = a.step(); xs[s + 1] = a.x; ys[s + 1] = a.y; }
    return { reads: reads, xs: xs, ys: ys };
  }
  // Read onset: the smallest period p whose periodic tail covers at least half the run and 20
  // periods, and the first step t with reads[s] == reads[s + p] for every s >= t in the run.
  function readOnset(reads, maxP) {
    var n = reads.length;
    for (var p = 1; p <= maxP; p++) {
      var k = n - 1;
      while (k >= p && reads[k] === reads[k - p]) k--;
      var onset = k + 1 - p;
      if (n - onset >= n / 2 && n - onset >= 20 * p) return { p: p, onset: onset };
    }
    return null;
  }
  // Motion onset: the first t with pos(s + p) - pos(s) the same for every s >= t, pos(s) being
  // where the ant is after s moves. Returns that t and the drift per period.
  function motionOnset(xs, ys, p) {
    var n = xs.length - 1, dx = xs[n] - xs[n - p], dy = ys[n] - ys[n - p], s = n - p;
    while (s > 0 && xs[s - 1 + p] - xs[s - 1] === dx && ys[s - 1 + p] - ys[s - 1] === dy) s--;
    return { onset: s, dx: dx, dy: dy };
  }
  // Window onset: two blank-grid ants, the second p steps ahead. At each step s the square of
  // side 2R+1 around the first (turned to its heading) is compared with the same square around
  // the second, headings too. Returns the steps where they differ, up to horizon H; the onset
  // is one after the last of them.
  function windowTrace(R, H, p) {
    var A = new Ant(), B = new Ant(), bad = new Uint8Array(H), last = -1;
    for (var i = 0; i < p; i++) B.step();
    for (var s = 0; s < H; s++) {
      var diff = A.dx !== B.dx || A.dy !== B.dy;
      for (var a = -R; a <= R && !diff; a++)
        for (var b = -R; b <= R; b++)
          if (A.black(A.x + a * A.dx + b * A.dy, A.y + a * A.dy - b * A.dx) !==
              B.black(B.x + a * B.dx + b * B.dy, B.y + a * B.dy - b * B.dx)) { diff = true; break; }
      if (diff) { bad[s] = 1; last = s; }
      A.step(); B.step();
    }
    return { bad: bad, onset: last + 1 };
  }
  // Gundersen's laps: lap k ends when the ant first reaches (-8 - 2(k+1), 40 + 2(k+1)) heading
  // north after the end of lap k - 1. Returns the length of each of the first n laps.
  function isLapEnd(a, k) { return a.dx === 0 && a.dy === 1 && a.x === -10 - 2 * k && a.y === 42 + 2 * k; }
  function laps(n) {
    var a = new Ant(BOARD), out = [], prev = 0;
    while (out.length < n) { a.step(); if (isLapEnd(a, out.length)) { out.push(a.t - prev); prev = a.t; } }
    return out;
  }

  var core = { Ant: Ant, BOARD: BOARD, record: record, readOnset: readOnset, motionOnset: motionOnset,
               windowTrace: windowTrace, isLapEnd: isLapEnd, laps: laps };
  if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }

  // ---- the page ----
  var $ = function (id) { return document.getElementById(id); };
  var INK = '#1d2733', QUIET = '#5d6672', RULE = '#c9bfae', PAPER = '#f4efe4', VERD = '#2e6b5e';
  var P = 104, HORIZON = 14000, STRIP0 = 9700, STRIP1 = 10900;
  var rec = record(30000), ro = readOnset(rec.reads, 2000), mo = motionOnset(rec.xs, rec.ys, ro.p);
  var left, right, lapNo, lapStart, lapLens, running = false, speed = 10;

  function reset() {
    left = new Ant(); right = new Ant(BOARD); lapNo = 0; lapStart = 0; lapLens = [];
  }
  function advance(n) {
    for (var i = 0; i < n; i++) {
      left.step(); right.step();
      if (isLapEnd(right, lapNo)) { lapLens.push(right.t - lapStart); lapStart = right.t; lapNo++; }
    }
  }
  function fit(cv) {
    var r = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    var g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0);
    return { g: g, w: w, h: h };
  }
  function drawAnt(cv, a) {
    var c = fit(cv), g = c.g;
    g.fillStyle = PAPER; g.fillRect(0, 0, c.w, c.h);
    var bw = a.maxx - a.minx + 5, bh = a.maxy - a.miny + 5, sc = Math.min(c.w / bw, c.h / bh);
    var ox = (c.w - sc * bw) / 2 - (a.minx - 2) * sc, oy = (c.h - sc * bh) / 2 + (a.maxy + 3) * sc;
    var px = Math.max(sc, 0.6);
    g.fillStyle = INK;
    a.g.forEach(function (k) { g.fillRect(ox + cellX(k) * sc, oy - (cellY(k) + 1) * sc, px, px); });
    var m = Math.max(sc, 4);
    g.fillStyle = VERD;
    g.fillRect(ox + (a.x + 0.5) * sc - m / 2, oy - (a.y + 0.5) * sc - m / 2, m, m);
    g.strokeStyle = RULE; g.lineWidth = 1; g.strokeRect(0.5, 0.5, c.w - 1, c.h - 1);
  }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function status() {
    var t = left.t;
    $('lstat').textContent = 'Step ' + fmt(t) + '. ' + (t <= ro.onset
      ? 'Not periodic yet: the highway starts after step ' + fmt(ro.onset) + '.'
      : 'On the highway: every ' + ro.p + ' steps the same moves again, ' + Math.abs(mo.dx) + ' cells left and ' + Math.abs(mo.dy) + ' down.');
    var l = lapLens.length ? ' Lap lengths so far: ' + lapLens.slice(-4).map(fmt).join(', ') + (lapLens.length > 4 ? ' (last four)' : '') + '.' : '';
    $('rstat').textContent = 'Step ' + fmt(right.t) + '. ' + (lapNo ? lapNo + ' lap' + (lapNo > 1 ? 's' : '') + ' done.' : 'First lap under way.') + l;
  }
  function draw() { drawAnt($('blank'), left); drawAnt($('spiral'), right); status(); }
  function frame() {
    if (!running) return;
    advance(speed); draw();
    window.requestAnimationFrame(frame);
  }
  function setRun(on) {
    running = on; $('go').textContent = on ? 'Pause' : 'Run';
    if (on) window.requestAnimationFrame(frame);
  }
  var SPEEDS = [1, 3, 10, 30, 100, 300, 1000, 3000];
  function setSpeed() { speed = SPEEDS[+$('speed').value]; $('sval').textContent = speed + ' step' + (speed > 1 ? 's' : '') + ' a frame'; }

  // The onset strip: for steps 9700 to 10900, a tick wherever step s and step s + 104 differ.
  var traces = [];
  function strip() {
    var c = fit($('strip')), g = c.g, rows = [['moves', function (s) {
      return rec.xs[s + 1 + P] - rec.xs[s + P] !== rec.xs[s + 1] - rec.xs[s] || rec.ys[s + 1 + P] - rec.ys[s + P] !== rec.ys[s + 1] - rec.ys[s];
    }], ['colour read', function (s) { return rec.reads[s] !== rec.reads[s + P]; }]];
    traces.forEach(function (tr) { rows.push(['cells within ' + tr.R, function (s) { return tr.bad[s] === 1; }]); });
    g.fillStyle = PAPER; g.fillRect(0, 0, c.w, c.h);
    g.font = '12px Georgia, serif'; g.textBaseline = 'middle';
    var lw = Math.max.apply(null, rows.map(function (row) { return g.measureText(row[0]).width; })) + 14;
    var x0 = lw, x1 = c.w - 8, rh = 22, top = 8;
    var X = function (s) { return x0 + (s - STRIP0) / (STRIP1 - STRIP0) * (x1 - x0); };
    rows.forEach(function (row, i) {
      var y = top + i * rh;
      g.fillStyle = QUIET; g.textAlign = 'right'; g.fillText(row[0], x0 - 8, y + rh / 2);
      g.strokeStyle = RULE; g.beginPath(); g.moveTo(x0, y + rh - 2.5); g.lineTo(x1, y + rh - 2.5); g.stroke();
      g.fillStyle = INK; var last = -1;
      for (var s = STRIP0; s < STRIP1; s++) if (row[1](s)) { g.fillRect(X(s), y + 4, Math.max(1, X(s + 1) - X(s)), rh - 8); last = s; }
      if (last >= 0) { g.fillStyle = VERD; g.fillRect(X(last + 1), y + 2, 2, rh - 4); }
    });
    var yb = top + rows.length * rh + 4;
    g.fillStyle = QUIET; g.textAlign = 'center'; g.textBaseline = 'top';
    for (var s = 9800; s < STRIP1; s += 200) {
      g.fillRect(X(s), yb - 3, 1, 4); g.fillText(fmt(s), X(s), yb + 3);
    }
  }
  function onsets() {
    var parts = ['moves ' + fmt(mo.onset), 'colour read ' + fmt(ro.onset)];
    traces.forEach(function (tr) { parts.push('cells within ' + tr.R + ': ' + fmt(tr.onset)); });
    $('onsets').textContent = 'Last difference + 1, computed here just now: ' + parts.join(' · ') + (traces.length < 3 ? ' · working…' : '.');
  }
  function nextTrace() {
    var R = [2, 5, 12][traces.length];
    if (R === undefined) return;
    var tr = windowTrace(R, HORIZON, P); tr.R = R; traces.push(tr);
    strip(); onsets();
    window.setTimeout(nextTrace, 30);
  }

  function start() {
    reset(); setSpeed(); draw(); strip(); onsets();
    $('go').addEventListener('click', function () { setRun(!running); });
    $('reset').addEventListener('click', function () { setRun(false); reset(); draw(); });
    $('jump').addEventListener('click', function () { setRun(false); reset(); advance(9900); draw(); });
    $('speed').addEventListener('input', setSpeed);
    window.addEventListener('resize', function () { draw(); strip(); });
    window.setTimeout(nextTrace, 50);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
