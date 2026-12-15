// traffic: the Nagel–Schreckenberg ring road (J. Phys. I France 2 (1992) 2221).
// One lane of L sites in a circle; each site is empty or holds one car with an integer
// speed 0..vmax. One time step applies the paper's four rules to every car in parallel.
'use strict';

// Small seeded generator (mulberry32), so a run can be repeated exactly.
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// N cars placed at random on L sites, all at speed 0 (the paper's starting state).
// pos is kept in ring order; on a ring cars never pass, so the order never changes.
function makeRoad(L, N, seed) {
  const rand = rng(seed), cells = [];
  for (let i = 0; i < L; i++) cells.push(i);
  for (let i = 0; i < N; i++) {           // partial Fisher–Yates: first N cells are a random sample
    const j = i + Math.floor(rand() * (L - i));
    const t = cells[i]; cells[i] = cells[j]; cells[j] = t;
  }
  const pos = Int32Array.from(cells.slice(0, N).sort((a, b) => a - b));
  return { L, N, pos, vel: new Int32Array(N), rand, t: 0, moved: 0 };
}

// One parallel update. Returns the number of site-steps moved (sum of speeds), which,
// divided by L, is the flow per site for this step.
function step(road, vmax, p) {
  const { L, N, pos, vel, rand } = road;
  if (N === 0) { road.t++; return 0; }
  for (let i = 0; i < N; i++) {
    const ahead = i + 1 < N ? pos[i + 1] : pos[0] + L;
    const j = N === 1 ? L : ahead - pos[i];   // distance to the next car: it sits at site i + j
    let v = vel[i];
    if (v < vmax && j > v + 1) v++;           // 1) acceleration
    if (j <= v) v = j - 1;                    // 2) slowing down (due to other cars)
    if (v > 0 && rand() < p) v--;             // 3) randomization
    vel[i] = v;
  }
  let sum = 0;
  for (let i = 0; i < N; i++) { pos[i] += vel[i]; sum += vel[i]; }   // 4) car motion
  // Wrap: if the last car passes the end, rotate it to the front so pos stays sorted.
  while (N > 0 && pos[N - 1] >= L) {
    const p0 = pos[N - 1] - L, v0 = vel[N - 1];
    pos.copyWithin(1, 0, N - 1); vel.copyWithin(1, 0, N - 1);
    pos[0] = p0; vel[0] = v0;
  }
  road.t++; road.moved += sum;
  return sum;
}

// Mean flow q (cars per time step past a point) at density rho, after a warm-up.
function flowAt(L, rho, vmax, p, warm, steps, seed) {
  const road = makeRoad(L, Math.round(rho * L), seed);
  for (let t = 0; t < warm; t++) step(road, vmax, p);
  let s = 0;
  for (let t = 0; t < steps; t++) s += step(road, vmax, p);
  return s / (steps * L);
}

if (typeof module !== 'undefined') module.exports = { rng, makeRoad, step, flowAt };

// ---------------------------------------------------------------- page
if (typeof document !== 'undefined') (function () {
  const $ = id => document.getElementById(id);
  const ring = $('ring'), rc = ring.getContext('2d');
  const st = $('spacetime'), sc = st.getContext('2d');
  const fd = $('fd'), fc = fd.getContext('2d');
  const L = 300, ROWS = st.height;
  // Stopped cars darkest, fast cars palest, so jams stand out. (No red: the site keeps red for corrections.)
  const speedColour = ['#1d2733', '#6e4a8e', '#b07d1c', '#7da343', '#3e9a86', '#7fb6d9'];

  let road, vmax, p, running = true, seed = 1, row = 0, frame = 0;
  let live = [], sweep = [];                // fundamental-diagram points: [rho, q]
  let winSum = 0, winSteps = 0, liveFrom = 1000;   // live points only after liveFrom

  function settings() {
    vmax = +$('vmax').value; p = +$('p').value;
    $('pv').textContent = p.toFixed(2); $('vv').textContent = vmax; $('sv').textContent = $('speed').value;
    $('rv').textContent = (+$('rho').value).toFixed(2);
  }
  function reset(newSeed) {
    settings();
    if (newSeed) seed = (seed * 1103515245 + 12345) >>> 0;
    road = makeRoad(L, Math.round(+$('rho').value * L), seed);
    sc.fillStyle = '#fff'; sc.fillRect(0, 0, st.width, ROWS); row = 0;
    winSum = 0; winSteps = 0; liveFrom = 1000;
    drawRing(); drawFd();
  }
  // p or top speed changed: old points belong to other settings, so clear them, and let the
  // road settle another 1000 steps before plotting live points again.
  function newRules() {
    settings();
    live = []; liveFrom = road.t + 1000; winSum = 0; winSteps = 0;
    if (!sweeping) { sweep = []; $('sweepnote').textContent = ''; }
    drawFd();
  }
  window.trafficState = () => ({ road, vmax, p, live, sweep, seed, running });

  function drawRing() {
    const W = ring.width, cx = W / 2, cy = W / 2, R = W * 0.4;
    rc.clearRect(0, 0, W, W);
    rc.lineWidth = W * 0.07; rc.strokeStyle = '#d9d5cb';
    rc.beginPath(); rc.arc(cx, cy, R, 0, 2 * Math.PI); rc.stroke();
    const da = 2 * Math.PI / L;
    for (let i = 0; i < road.N; i++) {
      const a = road.pos[i] * da - Math.PI / 2;
      rc.save(); rc.translate(cx + R * Math.cos(a), cy + R * Math.sin(a)); rc.rotate(a + Math.PI / 2);
      rc.fillStyle = speedColour[Math.min(road.vel[i], 5)];
      rc.fillRect(-R * da * 0.42, -W * 0.025, R * da * 0.84, W * 0.05);
      rc.restore();
    }
    rc.fillStyle = '#444'; rc.font = (W * 0.045) + 'px system-ui, sans-serif'; rc.textAlign = 'center';
    rc.fillText(road.N + ' cars, ' + L + ' sites', cx, cy - W * 0.02);
    const mean = road.N ? road.vel.reduce((a, b) => a + b, 0) / road.N : 0;
    rc.fillText('mean speed ' + mean.toFixed(2), cx, cy + W * 0.05);
  }

  function drawRow() {                        // time runs down; cars drive to the right
    if (row >= ROWS) { sc.drawImage(st, 0, -1); row = ROWS - 1; }
    sc.fillStyle = '#fff'; sc.fillRect(0, row, st.width, 1);
    const k = st.width / L;
    for (let i = 0; i < road.N; i++) {
      sc.fillStyle = speedColour[Math.min(road.vel[i], 5)];
      sc.fillRect(Math.floor(road.pos[i] * k), row, Math.max(1, Math.ceil(k)), 1);
    }
    row++;
  }

  function drawFd() {
    // On a narrow screen the canvas is drawn smaller than its pixels, so scale text and marks up.
    const z = Math.max(1, fd.width / (fd.clientWidth || fd.width));
    const W = fd.width, H = fd.height, m = 34 * z, ml = 52 * z, mr = 16, qmax = 0.9;
    fc.clearRect(0, 0, W, H);
    fc.strokeStyle = '#999'; fc.lineWidth = 1;
    fc.beginPath(); fc.moveTo(ml, 6); fc.lineTo(ml, H - m); fc.lineTo(W - mr, H - m); fc.stroke();
    const x = r => ml + r * (W - ml - mr), y = q => H - m - (q / qmax) * (H - m - 6);
    fc.fillStyle = '#555'; fc.font = Math.round(12 * z) + 'px system-ui, sans-serif'; fc.textAlign = 'center';
    for (const r of [0, 0.2, 0.4, 0.6, 0.8, 1]) fc.fillText(r.toFixed(1), x(r), H - m + 15 * z);
    fc.fillText('density (cars per site)', (ml + W) / 2, H - 4);
    fc.textAlign = 'right';
    for (const q of [0, 0.2, 0.4, 0.6, 0.8]) { fc.fillText(q.toFixed(1), ml - 4, y(q) + 4 * z); }
    fc.save(); fc.translate(13 * z, (H - m) / 2); fc.rotate(-Math.PI / 2); fc.textAlign = 'center';
    fc.fillText('flow (cars per step)', 0, 0); fc.restore();
    fc.fillStyle = '#2e6b5e';
    for (const [r, q] of sweep) { fc.beginPath(); fc.arc(x(r), y(q), 3 * z, 0, 2 * Math.PI); fc.fill(); }
    fc.fillStyle = 'rgba(29,39,51,0.6)';
    for (const [r, q] of live) fc.fillRect(x(r) - 2 * z, y(q) - 2 * z, 4 * z, 4 * z);
  }

  function tick() {
    if (running) {
      const per = +$('speed').value;
      for (let k = 0; k < per; k++) {
        winSum += step(road, vmax, p); winSteps++;
        drawRow();
        if (winSteps === 100) {               // after a warm-up, plot one live point per 100 steps
          if (road.t > liveFrom) { live.push([road.N / L, winSum / (100 * L)]); drawFd(); }
          winSum = 0; winSteps = 0;
        }
      }
      drawRing();
      $('t').textContent = road.t;
    }
    frame = requestAnimationFrame(tick);
  }

  // The sweep: a fresh 1000-site ring at each density, measured in slices so the page stays live.
  let sweeping = false;
  function runSweep() {
    if (sweeping) return;
    sweeping = true; sweep = []; $('sweep').disabled = true;
    const vm = vmax, pp = p;                  // the settings when the sweep began
    const rhos = []; for (let r = 0.02; r < 0.96; r += 0.02) rhos.push(+r.toFixed(2));
    let i = 0;
    (function next() {
      if (i >= rhos.length) { sweeping = false; $('sweep').disabled = false; $('sweepnote').textContent = sweepNote(vm, pp); return; }
      sweep.push([rhos[i], flowAt(1000, rhos[i], vm, pp, 2000, 2000, 7 + i)]);
      $('sweepnote').textContent = 'measuring density ' + rhos[i].toFixed(2) + ' …';
      i++; drawFd(); setTimeout(next, 0);
    })();
  }
  function sweepNote(vm, pp) {
    let best = sweep[0];
    for (const s of sweep) if (s[1] > best[1]) best = s;
    return 'Highest flow ' + best[1].toFixed(3) + ' cars per step, at density ' + best[0].toFixed(2) +
      ' (top speed ' + vm + ', p ' + pp.toFixed(2) + ').';
  }

  $('rho').addEventListener('input', () => reset(false));
  $('p').addEventListener('input', newRules);
  $('vmax').addEventListener('input', newRules);
  window.addEventListener('resize', drawFd);
  $('speed').addEventListener('input', () => { settings(); });
  $('again').addEventListener('click', () => reset(true));
  $('pause').addEventListener('click', () => { running = !running; $('pause').textContent = running ? 'Pause' : 'Run'; });
  $('sweep').addEventListener('click', runSweep);
  $('clear').addEventListener('click', () => { live = []; sweep = []; $('sweepnote').textContent = ''; drawFd(); });
  reset(false);
  frame = requestAnimationFrame(tick);
})();
