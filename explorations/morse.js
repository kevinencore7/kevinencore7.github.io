// morse.js (site copy): explore/morse/morse.js followed by the script of explore/morse/morse.html,
// without the saved level (this site stores nothing in your browser).
// The code table, timing and game rules for morse.html.
// No DOM here, so node can test it (test_morse.js). Table and timing are from
// ITU-R M.1677-1 (2009), Annex 1 Part I; see source/SOURCES.md.

// 1.1.1 letters, 1.1.2 figures, 1.1.3 the punctuation that has a key to type.
// Accented e, the procedural signs (understood, error, wait, ...) and the
// multiplication sign (sent as x, 3.2.1) are left out: nothing to type for them.
const MORSE = {
  a: ".-", b: "-...", c: "-.-.", d: "-..", e: ".", f: "..-.", g: "--.",
  h: "....", i: "..", j: ".---", k: "-.-", l: ".-..", m: "--", n: "-.",
  o: "---", p: ".--.", q: "--.-", r: ".-.", s: "...", t: "-", u: "..-",
  v: "...-", w: ".--", x: "-..-", y: "-.--", z: "--..",
  1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....",
  6: "-....", 7: "--...", 8: "---..", 9: "----.", 0: "-----",
  ".": ".-.-.-", ",": "--..--", ":": "---...", "?": "..--..", "'": ".----.",
  "-": "-....-", "/": "-..-.", "(": "-.--.", ")": "-.--.-", '"': ".-..-.",
  "=": "-...-", "+": ".-.-.", "@": ".--.-.",
};

// Part I, 2.1-2.4, in dot units.
const DOT = 1, DASH = 3, GAP_SIGNAL = 1, GAP_LETTER = 3, GAP_WORD = 7;

// Text -> [[on, units], ...], alternating key-down and key-up, starting
// key-down and ending key-down. Unknown characters throw rather than vanish.
function timeline(text) {
  const words = text.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const out = [];
  words.forEach((word, wi) => {
    if (wi > 0) out.push([false, GAP_WORD]);
    [...word].forEach((ch, ci) => {
      const code = MORSE[ch];
      if (code === undefined) throw new Error("no Morse signal for " + JSON.stringify(ch));
      if (ci > 0) out.push([false, GAP_LETTER]);
      [...code].forEach((el, ei) => {
        if (ei > 0) out.push([false, GAP_SIGNAL]);
        out.push([true, el === "." ? DOT : DASH]);
      });
    });
  });
  return out;
}

function units(tl) { return tl.reduce((s, [, u]) => s + u, 0); }

// The order new characters join the game. My own choice, not from any source:
// start with two signals that sound nothing alike (long and short), then add
// characters roughly from short to long, mixing in figures and punctuation late.
const ORDER = "tenamisokdrugwhfvlpjbxczyq" + "1234567890" + ".,?/=+-'():\"@";

// A seeded PRNG (mulberry32) so a game can be replayed in tests.
function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Game rules. You hear one character from the current set and type it.
// A level is the size of the set; you go up when the last WINDOW answers at
// this level have at least PASS right. A miss shows the answer and its signal.
const START = 2, WINDOW = 20, PASS = 18;

class Game {
  constructor(seed = Date.now()) {
    this.rand = rng(seed);
    this.size = START;
    this.recent = [];   // true/false for answers at the current level
    this.total = 0; this.right = 0;
    this.current = null;
    this.next();
  }
  get set() { return ORDER.slice(0, this.size); }
  // Pick the next character. The newest character comes up a third of the
  // time so a new sound gets practised; never the same character 3 times running.
  next() {
    const set = this.set;
    let ch;
    do {
      ch = this.rand() < 1 / 3 ? set[set.length - 1] : set[Math.floor(this.rand() * set.length)];
    } while (this.last2 && this.last2[0] === ch && this.last2[1] === ch);
    this.last2 = [this.last2 ? this.last2[1] : null, ch];
    this.current = ch;
    return ch;
  }
  // Returns {correct, answer, code, levelUp, done}.
  answer(typed) {
    const ch = this.current;
    const correct = typed.toLowerCase() === ch;
    this.total++; if (correct) this.right++;
    this.recent.push(correct);
    if (this.recent.length > WINDOW) this.recent.shift();
    let levelUp = false;
    const good = this.recent.filter(Boolean).length;
    if (this.recent.length === WINDOW && good >= PASS && this.size < ORDER.length) {
      this.size++; this.recent = []; levelUp = true;
    }
    const done = this.size === ORDER.length && this.recent.length === WINDOW && good >= PASS;
    this.next();
    return { correct, answer: ch, code: MORSE[ch], levelUp, done };
  }
}

// Schedule a timeline on a Web Audio context starting at time t0 (seconds).
// Each key-down gets a short raised edge so the tone doesn't click.
// Returns the end time. Uses only ctx.currentTime/createOscillator/createGain
// and AudioParam methods, so a fake context can record it in tests.
function play(ctx, tl, dotMs, t0, freq = 600) {
  const u = dotMs / 1000, edge = Math.min(0.005, u / 4);
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.frequency.value = freq;
  osc.connect(gain); gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0, t0);
  let t = t0;
  for (const [on, n] of tl) {
    if (on) {
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.5, t + edge);
      gain.gain.setValueAtTime(0.5, t + n * u - edge);
      gain.gain.linearRampToValueAtTime(0, t + n * u);
    }
    t += n * u;
  }
  osc.start(t0); osc.stop(t + 0.05);
  return t;
}

if (typeof module !== "undefined") {
  module.exports = { MORSE, DOT, DASH, GAP_SIGNAL, GAP_LETTER, GAP_WORD,
    timeline, units, ORDER, rng, Game, START, WINDOW, PASS, play };
}

// ---- the page
const $ = id => document.getElementById(id);
let ctx = null, game = null, playing = false, waiting = false, until = 0, pending = null, saved = 0;   // site copy: nothing stored in the browser

function audio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
const dotMs = () => +$("dot").value, pitch = () => +$("pitch").value;

function sound(text) {
  const c = audio(), t0 = Math.max(c.currentTime + 0.05, until);
  const tl = timeline(text);
  until = play(c, tl, dotMs(), t0, pitch());
  return { tl, t0 };
}

function render() {
  $("level").textContent = game.size - START + 1;
  $("score").textContent = `${game.right} / ${game.total}`;
  const good = game.recent.filter(Boolean).length;
  $("window").textContent = `${good} of last ${game.recent.length} right (need ${PASS} of ${WINDOW})`;
  $("prog").style.width = (100 * good / PASS) + "%";
  const s = game.set;
  $("set").innerHTML = [...s].map((ch, i) => `<span class="${i === s.length - 1 ? "new" : ""}">${ch === "<" ? "&lt;" : ch}</span>`).join("");
}

function ask() { waiting = true; sound(game.current); }
// run f once the scheduled sound has ended, plus a pause of ms
function after(ms, f) { clearTimeout(pending); pending = setTimeout(f, Math.max(0, (until - ctx.currentTime) * 1000) + ms); }

$("start").onclick = () => {
  audio();
  $("ans").focus();   // on a phone this brings up the keyboard
  if (playing) return;
  if (!game) {
    game = new Game();
    if (saved > START && saved <= ORDER.length) { game.size = saved; game.next(); }
  }
  playing = true; $("start").textContent = "Playing"; $("big").textContent = "?"; $("big").className = "";
  $("code").textContent = ""; render(); ask();
};

// One typed character, from the keyboard or the answer box. Returns true if it was used.
function key(k) {
  if (!playing) return false;
  if (k === "Escape") { playing = false; clearTimeout(pending); $("start").textContent = "Resume"; return true; }
  if (k === " ") { if (waiting && until < ctx.currentTime + 0.3) sound(game.current); return true; }
  if (!waiting || k.length !== 1) return false;
  waiting = false;
  const r = game.answer(k);
  $("big").textContent = r.answer;
  $("big").className = r.correct ? "right" : "wrong";
  $("code").textContent = r.code.replace(/\./g, "·").replace(/-/g, "–").split("").join(" ")
    + (r.correct ? "" : `   (you typed ${k})`);
  render();
  if (r.levelUp) $("code").textContent += `   new: ${game.set.slice(-1)}  (${MORSE[game.set.slice(-1)]})`;
  if (r.done) { $("code").textContent = "All " + ORDER.length + " characters. That's the whole table."; playing = false; return true; }
  // after a miss, play the right answer once more, then the next question
  if (!r.correct) sound(r.answer);
  else if (r.levelUp) sound(game.set.slice(-1) + " " + game.set.slice(-1));
  after(r.correct && !r.levelUp ? 450 : 900, () => playing && waiting === false && ask());
  return true;
}
document.addEventListener("keydown", e => {
  if (document.activeElement === $("text") || e.ctrlKey || e.metaKey || e.altKey) return;
  if (document.activeElement === $("ans") && e.key.length === 1 && e.key !== " ") return;   // left to "input"
  if (key(e.key)) e.preventDefault();
});
$("ans").addEventListener("input", e => {
  const v = e.target.value; e.target.value = "";
  if (v) key(v.slice(-1));
});

// Sandbox: play text and draw its key-down strip, with a cursor that follows the sound.
$("send").onclick = () => {
  $("err").textContent = "";
  let r;
  try { r = sound($("text").value); } catch (err) { $("err").textContent = err.message; return; }
  const total = units(r.tl), svg = $("strip");
  svg.setAttribute("viewBox", `0 0 ${total} 10`);
  let x = 0, rects = "";
  for (const [on, n] of r.tl) { if (on) rects += `<rect x="${x}" y="2" width="${n}" height="6" fill="#333"/>`; x += n; }
  svg.innerHTML = rects + `<rect id="cur" x="0" y="0" width="${total / 300}" height="10" fill="#d33"/>`;
  const u = dotMs() / 1000;
  (function step() {
    const k = (ctx.currentTime - r.t0) / u;
    if (k > total) return;
    const cur = $("cur"); if (cur) cur.setAttribute("x", Math.max(0, k));
    requestAnimationFrame(step);
  })();
};

for (const [id, f] of [["dot", dotMs], ["pitch", pitch]]) {
  const show = () => $(id + "v").textContent = f(); $(id).oninput = show; show();
}
$("set").textContent = ORDER.slice(0, Math.max(START, Math.min(saved, ORDER.length)));
