// The engine: rounds, tracing with a finger or a mouse, sound, recorded speech, Kotten's moods, the
// figure that comes alive, reward and progress kept on the device. Built on Skolappar's "grund"
// starter (store, report, tone, speech, rounds, rising difficulty); extended with a tracing board.
// The content is in tasks.js.
import { APP, SAY, ACTIVITIES, makeRound, cleanName } from './tasks.js';

const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const screens = ['start', 'task', 'done'];
const show = (name) => {
  screens.forEach((s) => { $(s).hidden = s !== name; });
  $('home').hidden = name !== 'task';
  $('progress').hidden = name !== 'task';
  $('speak').hidden = name === 'done';
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- progress, on this device only (no account, nothing leaves the device) ----
const store = {
  read() {
    try { return JSON.parse(localStorage.getItem(APP.storageKey)) || {}; } catch { return {}; }
  },
  write(patch) {
    try { localStorage.setItem(APP.storageKey, JSON.stringify({ ...this.read(), ...patch })); } catch { /* private mode: play without saving */ }
  },
};
const todayKey = () => new Date().toISOString().slice(0, 10);
function today() {
  const t = store.read().today;
  return t && t.date === todayKey() ? t : { date: todayKey(), rounds: {}, figures: 0 };
}

// ---- what the maker learns: anonymous counts through skolappar's snippet (kotten.js), if it is loaded ----
const report = (name, value) => window.skolappar?.event(name, value);

// ---- the revision: from skolappar:version and skolappar:updated in <head>, shown on the start screen ----
(() => {
  const meta = (name) => document.querySelector(`meta[name="skolappar:${name}"]`)?.content?.trim();
  const at = $('version');
  if (at && meta('version')) at.textContent = `Version ${meta('version')}${meta('updated') ? ` · uppdaterad ${meta('updated')}` : ''}`;
})();

// ---- sound effects: made in the browser, so there are no files to load or license ----
let soundOn = store.read().sound !== false;
let audio;
function tone(notes, volume = 0.12) {
  if (!soundOn) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    let at = audio.currentTime;
    for (const [hz, seconds] of notes) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'triangle';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + seconds);
      at += seconds * 0.8;
    }
  } catch { /* no sound on this device: the app works without it */ }
}
const sounds = {
  step: (f) => tone([[400 + f * 500, 0.06]], 0.05), // rises while the stroke is drawn
  stroke: () => tone([[660, 0.1], [990, 0.14]]),
  right: () => tone([[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.22]]),
  wrong: () => tone([[260, 0.18]]),
  pop: () => tone([[700, 0.07], [1000, 0.09]], 0.08),
  done: () => tone([[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.12], [1319, 0.3]]),
};
function paintSound() {
  $('sound').textContent = soundOn ? '🔊' : '🔇';
  $('sound').setAttribute('aria-pressed', String(soundOn));
  $('sound').setAttribute('aria-label', soundOn ? 'Ljud på' : 'Ljud av');
}

// ---- speech: recorded lines (ljud/<id>.mp3), the same voice on every device and offline too. No browser
// speech, not even as a fallback: without the file the line is simply not heard – Kotten's bubble shows it. ----
let playing = null;
let stopPlaying = null;
let current = 'hej';
function speak(id) {
  if (stopPlaying) stopPlaying();
  return new Promise((resolve) => {
    if (!soundOn || !id) { resolve(); return; }
    const line = new Audio(`ljud/${id}.mp3`);
    playing = line;
    const end = () => {
      if (playing === line) { playing = null; stopPlaying = null; }
      resolve();
    };
    stopPlaying = () => { line.pause(); end(); };
    line.addEventListener('ended', end);
    line.addEventListener('error', end);
    line.play().catch(end);
  });
}
// Kotten says a line: the bubble shows it (for the adult), the recording plays (for the child)
function say(id, mood, bubble = 'prompt') {
  current = id;
  $(bubble).textContent = SAY[id] || '';
  if (mood) setMood(mood);
  return speak(id);
}
// wait for a line, but never longer than `ms` (a line that cannot play must not stop the game)
const sayAndWait = (id, mood, ms = 6000) => Promise.race([say(id, mood), wait(soundOn ? ms : Math.min(ms, 1400))]);
function setMood(mood) { $('kotten').src = `kotten/${mood}.svg`; }

// ---- levels, one per activity ----
const levels = { ...(store.read().levels || {}) };
const levelOf = (activity) => Math.min(levels[activity] || 1, APP.maxLevel);
const levelCode = (activity) => ACTIVITIES.findIndex((a) => a.id === activity) * APP.maxLevel + levelOf(activity);

// ---- geometry: a path of M/L/C as points one unit apart ----
function sample(d, step = 1) {
  const tokens = d.match(/[MLC]|-?\d*\.?\d+/g);
  const fine = [];
  let cmd = 'M';
  let i = 0;
  let at = [0, 0];
  const num = () => +tokens[i++];
  while (i < tokens.length) {
    if (/[MLC]/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === 'M') { at = [num(), num()]; fine.push(at); cmd = 'L'; }
    else if (cmd === 'L') { at = [num(), num()]; fine.push(at); }
    else {
      const c1 = [num(), num()]; const c2 = [num(), num()]; const to = [num(), num()];
      for (let s = 1; s <= 40; s++) {
        const t = s / 40; const u = 1 - t;
        fine.push([u * u * u * at[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * to[0],
          u * u * u * at[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * to[1]]);
      }
      at = to;
    }
  }
  const pts = [fine[0]];
  let carry = 0;
  for (let j = 1; j < fine.length; j++) {
    const [x0, y0] = fine[j - 1]; const [x1, y1] = fine[j];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    let pos = step - carry;
    while (pos <= seg) { pts.push([x0 + (x1 - x0) * (pos / seg), y0 + (y1 - y0) * (pos / seg)]); pos += step; }
    carry = seg - (pos - step);
  }
  const last = fine[fine.length - 1];
  if (Math.hypot(last[0] - pts[pts.length - 1][0], last[1] - pts[pts.length - 1][1]) > 0.3) pts.push(last);
  return pts;
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.append(e);
  return e;
};

// ---- a round ----
const INKS = [['#e5533d', '#3f8fd8', '#2e9e5b', '#f08c1a', '#9b59b6'], ['#3f8fd8', '#e86aa6', '#2e9e5b', '#f08c1a', '#e5533d'], ['#9b59b6', '#f08c1a', '#3f8fd8', '#e5533d', '#2e9e5b']];
let round; // { activity, figures, index, firstTry, shown, inks }
let fig; // the figure on the board: { ...figure, strokes: [{pts, dot}], si, prog, tries, shown, tol }
let busy = false;

function paintProgress() {
  const bar = $('progress');
  bar.replaceChildren();
  round.figures.forEach((f, i) => {
    const pip = document.createElement('span');
    pip.className = i < round.index ? 'pip done' : i === round.index ? 'pip now' : 'pip';
    if (round.activity === 'namn' || round.activity === 'bokstaver' || round.activity === 'siffror') pip.textContent = i < round.index ? f.label : '';
    bar.append(pip);
  });
  bar.setAttribute('aria-valuenow', String(round.index));
  bar.setAttribute('aria-valuemax', String(round.figures.length));
}

function start(activity) {
  const name = store.read().name || '';
  if (activity === 'namn' && !name) {
    say('namn-saknas', null, 'hello-text');
    const adult = $('adult');
    adult.open = true;
    adult.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    $('name-input').classList.add('wanted');
    return;
  }
  round = {
    activity, figures: makeRound(activity, levelOf(activity), name), index: 0, firstTry: 0, shown: 0,
    inks: INKS[Math.floor(Math.random() * INKS.length)],
  };
  show('task');
  report('round_start');
  report('level', levelCode(activity));
  nextFigure();
}

function nextFigure() {
  busy = false;
  const f = round.figures[round.index];
  fig = {
    ...f, si: 0, prog: 0, tries: 0, shown: false, tol: 13, lastMiss: -Infinity,
    strokes: f.strokes.map((s) => (s.dot ? { dot: s.dot, pts: [s.dot] } : { d: s.d, pts: sample(s.d) })),
  };
  paintProgress();
  drawBoard();
  setMood('vantar');
  $('stage').classList.remove('counting', 'with-pic');
  $('count').replaceChildren();
  $('pic').hidden = true;
  // lines have their own line each; numbers and letters say "how" at the start of a round only
  const first = round.index === 0;
  if (round.activity === 'namn') {
    if (first) say('namn-start', 'vantar'); else $('prompt').textContent = SAY.spara;
  } else if (fig.kind === 'line' || first) say(fig.intro, 'vantar');
  else { current = fig.intro; $('prompt').textContent = SAY[fig.intro]; }
}

// ---- the board ----
function drawBoard() {
  const board = $('board');
  board.replaceChildren();
  const [x, y, w, h] = fig.box;
  board.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
  board.setAttribute('aria-label', fig.kind === 'line' ? 'Spåra linjen med fingret' : `Spåra ${fig.label} med fingret`);
  fig.layer = {};
  for (const name of ['scenery', 'road', 'ink', 'alive', 'guides', 'demo']) fig.layer[name] = el('g', { class: name }, board);
  if (fig.scenery) fig.layer.scenery.innerHTML = fig.scenery;
  fig.strokes.forEach((s, i) => {
    if (s.dot) {
      el('circle', { cx: s.dot[0], cy: s.dot[1], r: 7, class: 'road-dot', 'data-i': i }, fig.layer.road);
      s.inkEl = el('circle', { cx: s.dot[0], cy: s.dot[1], r: 5.5, fill: round.inks[i % 5], class: 'ink-dot', opacity: 0 }, fig.layer.ink);
      return;
    }
    el('path', { d: s.d, class: 'road', 'data-i': i }, fig.layer.road);
    el('path', { d: s.d, class: 'lane' }, fig.layer.road);
    s.inkEl = el('path', { d: s.d, class: 'ink', stroke: round.inks[i % 5], pathLength: 1000, 'stroke-dasharray': '1000 2000', 'stroke-dashoffset': 1000 }, fig.layer.ink);
  });
  paintStroke();
}

// the ink of the stroke being drawn, and the guides: the green dot, arrows ahead, a star at the end
function paintStroke() {
  const s = fig.strokes[fig.si];
  if (!s) return;
  for (const [i, r] of [...fig.layer.road.querySelectorAll('[data-i]')].entries()) r.classList.toggle('now', i === fig.si);
  if (!s.dot) {
    const f = s.pts.length > 1 ? fig.prog / (s.pts.length - 1) : 1;
    s.inkEl.setAttribute('stroke-dashoffset', String(1000 * (1 - f)));
  }
  const g = fig.layer.guides;
  g.replaceChildren();
  const p = s.pts[fig.prog];
  if (!s.dot) {
    const last = s.pts.length - 1;
    for (let j = fig.prog + 13; j < last - 7; j += 20) {
      const a = s.pts[Math.max(0, j - 2)]; const b = s.pts[Math.min(last, j + 2)];
      const angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      el('path', { d: 'M-2.8 -3.6 L2.2 0 L-2.8 3.6', class: 'arrow', transform: `translate(${s.pts[j][0]} ${s.pts[j][1]}) rotate(${angle})` }, g);
    }
    const end = s.pts[last];
    el('path', { d: star(end[0], end[1], 6, 2.8), class: 'goal' }, g);
  }
  el('circle', { cx: p[0], cy: p[1], r: 11, class: 'pulse' }, g);
  fig.dotEl = el('circle', { cx: p[0], cy: p[1], r: 8, class: 'start' }, g);
}
function star(cx, cy, r, ri) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? ri : r;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z`;
}

function toBoard(e) {
  const board = $('board');
  const pt = board.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(board.getScreenCTM().inverse());
  return [q.x, q.y];
}

let pen = null; // { id, last, off }
let lastStep = 0;
function down(e) {
  if (busy || !fig || $('task').hidden) return;
  e.preventDefault();
  const s = fig.strokes[fig.si];
  const p = toBoard(e);
  if (s.dot) {
    if (dist(p, s.dot) <= fig.tol * 1.4) strokeDone(); else miss('hint-start');
    return;
  }
  if (dist(p, s.pts[fig.prog]) <= fig.tol * 1.3) {
    pen = { id: e.pointerId, last: p };
    try { $('board').setPointerCapture(e.pointerId); } catch { /* the pointer is gone already */ }
    fig.dotEl?.classList.add('held');
  } else miss('hint-start');
}
function move(e) {
  if (!pen || pen.id !== e.pointerId || busy) return;
  e.preventDefault();
  const events = e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e];
  for (const ev of events) {
    const p = toBoard(ev);
    // walk from the last point to this one in small steps, so a quick finger is followed too
    const n = Math.max(1, Math.ceil(dist(pen.last, p) / 1.5));
    for (let i = 1; i <= n && pen; i++) follow([pen.last[0] + ((p[0] - pen.last[0]) * i) / n, pen.last[1] + ((p[1] - pen.last[1]) * i) / n]);
    if (pen) pen.last = p;
  }
}
function up(e) {
  if (!pen || pen.id !== e.pointerId) return;
  pen = null;
  fig.dotEl?.classList.remove('held');
}
// one point of the finger: move the ink on when it is near the path just ahead
function follow(q) {
  const s = fig.strokes[fig.si];
  const last = s.pts.length - 1;
  let best = -1; let bestD = Infinity;
  for (let j = fig.prog; j <= Math.min(last, fig.prog + 14); j++) {
    const d = dist(q, s.pts[j]);
    if (d < bestD) { bestD = d; best = j; }
  }
  if (bestD <= fig.tol) {
    if (best > fig.prog) {
      fig.prog = best;
      const now = performance.now();
      if (now - lastStep > 90) { sounds.step(fig.prog / last); lastStep = now; }
      paintStroke();
      if (fig.dotEl) fig.dotEl.classList.add('held');
    }
    if (fig.prog >= last - 2) { fig.prog = last; pen = null; strokeDone(); }
  } else if (bestD > fig.tol * 1.7) {
    // off the road: the pen is lifted, and the child goes on from the green dot
    pen = null;
    miss('hint-vag');
  }
}

function strokeDone() {
  const s = fig.strokes[fig.si];
  if (s.dot) s.inkEl.setAttribute('opacity', 1);
  else s.inkEl.setAttribute('stroke-dashoffset', '0');
  fig.si += 1;
  fig.prog = 0;
  if (fig.si >= fig.strokes.length) { figureDone(); return; }
  sounds.stroke();
  paintStroke();
}

// a wrong try: a gentle sound, the dot wiggles, Kotten looks encouraging and says how; after two, Kotten shows
function miss(hint) {
  const now = performance.now();
  if (now - fig.lastMiss < 1200) return; // one miss at a time
  fig.lastMiss = now;
  fig.tries += 1;
  report('hint');
  sounds.wrong();
  const g = fig.layer.guides;
  g.classList.remove('wiggle');
  void g.getBoundingClientRect();
  g.classList.add('wiggle');
  if (fig.shown && fig.tries >= 4) { finishForChild(); return; }
  if (fig.tries >= 2 && !fig.shown) { demo(); return; }
  say(hint, 'forsok');
}

// Kotten shows the way: a dot travels the rest of the stroke and leaves a dotted trail
async function demo() {
  busy = true;
  fig.shown = true;
  fig.tol *= 1.4; // and the road gets wider
  const s = fig.strokes[fig.si];
  const voice = sayAndWait('visa', 'granskar', 4000);
  const g = fig.layer.demo;
  g.replaceChildren();
  if (s.dot) {
    el('circle', { cx: s.dot[0], cy: s.dot[1], r: 11, class: 'demo-ring' }, g);
  } else {
    const pts = s.pts.slice(fig.prog);
    const trail = el('path', { d: `M${pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L')}`, class: 'demo-trail', pathLength: 1000, 'stroke-dasharray': '0 1000' }, g);
    const hand = el('circle', { r: 6, class: 'demo-dot', cx: pts[0][0], cy: pts[0][1] }, g);
    const ms = Math.min(3000, Math.max(1200, pts.length * 22));
    if (!reduced()) {
      const t0 = performance.now();
      await new Promise((resolve) => {
        const tick = (t) => {
          const f = Math.min(1, (t - t0) / ms);
          const p = pts[Math.round(f * (pts.length - 1))];
          hand.setAttribute('cx', p[0]); hand.setAttribute('cy', p[1]);
          trail.setAttribute('stroke-dasharray', `${f * 1000} 1000`);
          if (f < 1) requestAnimationFrame(tick); else resolve();
        };
        requestAnimationFrame(tick);
      });
    } else trail.setAttribute('stroke-dasharray', '1000 0');
    hand.remove();
  }
  await voice;
  setTimeout(() => g.replaceChildren(), 1800);
  setMood('vantar');
  $('prompt').textContent = SAY['hint-start'];
  busy = false;
}

// after Kotten has shown and it is still hard: Kotten draws the rest, and the game goes on
async function finishForChild() {
  busy = true;
  fig.layer.demo.replaceChildren();
  while (fig.si < fig.strokes.length) {
    const s = fig.strokes[fig.si];
    if (!s.dot) {
      const last = s.pts.length - 1;
      while (fig.prog < last) { fig.prog = Math.min(last, fig.prog + 3); paintStroke(); await wait(reduced() ? 0 : 16); }
    }
    if (fig.si === fig.strokes.length - 1) { strokeDone(); return; }
    strokeDone();
  }
}

// ---- the figure is finished: it comes alive, is spoken, and (numbers) counted ----
let praise = 0;
async function figureDone() {
  busy = true;
  pen = null;
  fig.layer.guides.replaceChildren();
  const firstTry = fig.tries === 0 && !fig.shown;
  if (firstTry) round.firstTry += 1;
  if (fig.shown) round.shown += 1;
  round.index += 1;
  paintProgress();
  const t = today(); t.figures += 1; store.write({ today: t });
  sounds.right();
  const board = $('board');
  board.classList.remove('hop'); void board.getBoundingClientRect(); board.classList.add('hop');
  if (fig.alive) fig.layer.alive.innerHTML = fig.alive;
  if (fig.rider) ride(fig.layer.alive.querySelector(`.${fig.rider}`), fig.strokes[0].pts);
  setMood('jublar');
  $('prompt').textContent = '✓';
  if (fig.kind === 'digit') {
    await Promise.all([sayAndWait(fig.line, 'jublar', 2500), wait(900)]);
    await countUp(fig.count);
  } else if (fig.kind === 'letter') {
    if (fig.pic) {
      const pic = $('pic');
      pic.src = `bilder/${fig.pic}.svg`;
      pic.alt = '';
      $('stage').classList.add('with-pic');
      pic.hidden = false;
      sounds.pop();
    }
    await Promise.all([sayAndWait(fig.line, 'gillar', 4000), wait(1600)]);
  } else {
    praise = (praise % 4) + 1;
    await Promise.all([sayAndWait(`ratt-${praise}`, praise % 2 ? 'jublar' : 'gillar', 3500), wait(2600)]);
  }
  await wait(700);
  if (round.index >= round.figures.length) finish(); else nextFigure();
}

// a boat or a ball travels the line the child drew
function ride(rider, pts) {
  if (!rider) return;
  const place = (i) => {
    const p = pts[i]; const a = pts[Math.max(0, i - 2)]; const b = pts[Math.min(pts.length - 1, i + 2)];
    const angle = rider.classList.contains('sail') ? (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI * 0.5 : 0;
    rider.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)}) rotate(${angle.toFixed(1)})`);
  };
  if (reduced()) { place(pts.length - 1); return; }
  const t0 = performance.now(); const ms = 2400;
  const tick = (t) => {
    const f = Math.min(1, (t - t0) / ms);
    place(Math.round(f * (pts.length - 1)));
    if (f < 1 && rider.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// count with pictures: one picture and one number word at a time
async function countUp({ n, pic }) {
  const box = $('count');
  box.replaceChildren();
  $('stage').classList.add('counting');
  box.classList.toggle('many', n > 5);
  if (n === 0) {
    const img = document.createElement('img');
    img.src = `bilder/${pic}.svg`; img.alt = 'en tom korg';
    box.append(img);
    await wait(1600);
    return;
  }
  for (let i = 1; i <= n; i++) {
    const img = document.createElement('img');
    img.src = `bilder/${pic}.svg`; img.alt = '';
    const cell = document.createElement('span');
    cell.className = 'cell';
    cell.append(img);
    const num = document.createElement('b');
    num.textContent = String(i);
    cell.append(num);
    box.append(cell);
    sounds.pop();
    await Promise.all([sayAndWait(`tal-${i}`, i % 2 ? 'gillar' : 'godkand', 1300), wait(650)]);
  }
  await wait(900);
}

function starCount(first, all) { return first >= all ? 3 : first >= all * 0.6 ? 2 : 1; }
const starText = (got) => '★'.repeat(got) + '☆'.repeat(3 - got);

function finish() {
  const all = round.figures.length;
  const got = starCount(round.firstTry, all);
  const { activity } = round;
  // difficulty: up after a round almost without help, down when Kotten had to show twice
  if (activity !== 'namn') {
    if (round.firstTry >= all - 1 && levelOf(activity) < APP.maxLevel) { levels[activity] = levelOf(activity) + 1; report('level', levelCode(activity)); }
    else if (round.shown >= 2 && levelOf(activity) > 1) levels[activity] = levelOf(activity) - 1;
  }
  const best = store.read().best || {};
  best[activity] = Math.max(best[activity] || 0, got);
  const t = today(); t.rounds[activity] = (t.rounds[activity] || 0) + 1;
  store.write({ best, levels, today: t });
  report('round_done', Math.round((round.firstTry / all) * 100));
  $('result').innerHTML = `<span class="big-stars" aria-hidden="true">${starText(got)}</span><span class="small">${round.firstTry} av ${all} utan hjälp</span>`;
  // what the child traced in this round: a little collection
  const shelf = $('shelf');
  shelf.replaceChildren();
  shelf.classList.toggle('name', activity === 'namn');
  for (const f of round.figures) {
    const svg = el('svg', { viewBox: f.box.join(' '), 'aria-hidden': 'true' });
    f.strokes.forEach((s, i) => {
      if (s.dot) el('circle', { cx: s.dot[0], cy: s.dot[1], r: 5.5, fill: round.inks[i % 5] }, svg);
      else el('path', { d: s.d, class: 'ink', stroke: round.inks[i % 5] }, svg);
    });
    if (f.alive && f.kind !== 'line') { const g = el('g', { class: 'alive still' }, svg); g.innerHTML = f.alive; }
    shelf.append(svg);
  }
  shelf.setAttribute('aria-label', activity === 'namn' ? `Ditt namn: ${round.figures.map((f) => f.label).join('')}` : 'Det du har spårat');
  const reward = $('reward');
  reward.replaceChildren();
  ['⭐', '🎉', '✨', '🌟', '🎈', '⭐', '✨', '🎉', '🌈', '🎈'].forEach((symbol, i, list) => {
    const span = document.createElement('span');
    const angle = (i / list.length) * Math.PI * 2;
    span.textContent = symbol;
    span.style.setProperty('--dx', `${Math.cos(angle) * 3.4}em`);
    span.style.setProperty('--dy', `${Math.sin(angle) * 3}em`);
    span.style.animationDelay = `${i * 40}ms`;
    reward.append(span);
  });
  show('done');
  sounds.done();
  setTimeout(() => say(activity === 'namn' ? 'namn-klar' : 'klar', null, 'done-text'), 500);
  paintStart();
}

// ---- the start screen: Kotten, four big pictures, and the adults' part ----
function tileArt(id, name) {
  if (id === 'linjer') {
    return `<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M20 22 C12 22, 12 10, 22 11 C24 2, 40 2, 42 10 C48 4, 62 6, 60 14 C70 13, 72 24, 62 24 Z" fill="#fff" stroke="#2b2b33" stroke-width="2.5"/>
      <path d="M28 30 L28 44 M41 30 L41 44 M54 30 L54 44" stroke="#3f8fd8" stroke-width="5" stroke-linecap="round"/>
      <path d="M8 62 C16 50, 24 50, 32 62 C40 74, 48 74, 56 62 C64 50, 72 50, 80 62 C86 70, 90 70, 94 64" fill="none" stroke="#2e9e5b" stroke-width="6" stroke-linecap="round"/></svg>`;
  }
  const text = id === 'siffror' ? '123' : id === 'bokstaver' ? 'ABC' : name;
  if (id === 'namn' && !name) {
    return `<svg viewBox="0 0 100 80" aria-hidden="true"><circle cx="50" cy="26" r="14" fill="#f4c9a0" stroke="#2b2b33" stroke-width="2.5"/>
      <path d="M43 26 a2 2 0 1 0 0.1 0 M57 26 a2 2 0 1 0 0.1 0" stroke="#2b2b33" stroke-width="3"/><path d="M44 32 C48 36, 52 36, 56 32" fill="none" stroke="#2b2b33" stroke-width="2"/>
      <path d="M28 76 C28 52, 72 52, 72 76 Z" fill="#e86aa6" stroke="#2b2b33" stroke-width="2.5"/></svg>`;
  }
  const size = text.length > 6 ? 30 : text.length > 4 ? 36 : 46;
  const colors = ['#e5533d', '#3f8fd8', '#2e9e5b', '#f08c1a', '#9b59b6'];
  const spans = [...text].map((c, i) => `<tspan fill="${colors[i % 5]}">${c}</tspan>`).join('');
  return `<svg viewBox="0 0 100 80" aria-hidden="true"><text x="50" y="${40 + size * 0.36}" text-anchor="middle" font-size="${size}" font-weight="800" font-family="system-ui, sans-serif" letter-spacing="1">${spans}</text></svg>`;
}
function paintStart() {
  const saved = store.read();
  const name = saved.name || '';
  const best = saved.best || {};
  const menu = $('menu');
  menu.replaceChildren();
  for (const a of ACTIVITIES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tile ${a.id}`;
    b.dataset.activity = a.id;
    b.setAttribute('aria-label', a.id === 'namn' && name ? `Mitt namn: ${name}` : a.label);
    b.innerHTML = `${tileArt(a.id, name)}<span class="tile-label">${a.label}</span><span class="tile-stars" aria-hidden="true">${best[a.id] ? starText(best[a.id]) : ''}</span>`;
    b.addEventListener('click', () => start(a.id));
    menu.append(b);
  }
  // the adults' "today", from this device only
  const t = today();
  const names = { linjer: 'linjer', siffror: 'siffror', bokstaver: 'bokstäver', namn: 'namnet' };
  const done = Object.entries(t.rounds);
  const rounds = done.reduce((n, [, v]) => n + v, 0);
  $('today').textContent = rounds
    ? `${rounds} ${rounds === 1 ? 'omgång' : 'omgångar'} (${done.map(([k, v]) => `${names[k]} ${v}`).join(', ')}) och ${t.figures} figurer spårade.`
    : t.figures ? `${t.figures} figurer spårade, ingen hel omgång än.` : 'Ingen omgång än i dag på den här enheten.';
  $('name-input').value = name;
}

// ---- wiring ----
paintSound();
paintStart();
show('start');
const board = $('board');
board.addEventListener('pointerdown', down);
board.addEventListener('pointermove', move);
board.addEventListener('pointerup', up);
board.addEventListener('pointercancel', up);
board.addEventListener('lostpointercapture', up);
$('again').addEventListener('click', () => start(round.activity));
const home = () => {
  if (stopPlaying) stopPlaying();
  busy = false; pen = null;
  show('start');
  paintStart();
};
$('home').addEventListener('click', home);
$('back').addEventListener('click', home);
$('hello').addEventListener('click', () => say('hej', null, 'hello-text'));
$('speak').addEventListener('click', () => {
  if (!$('start').hidden) say('hej', null, 'hello-text');
  else speak(current);
});
$('sound').addEventListener('click', () => {
  soundOn = !soundOn;
  store.write({ sound: soundOn });
  if (!soundOn && stopPlaying) stopPlaying();
  if (!soundOn) report('sound_off');
  paintSound();
});
$('name-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = cleanName($('name-input').value);
  store.write({ name });
  $('name-input').classList.remove('wanted');
  $('name-saved').textContent = name ? `Sparat: ${name}. Tryck på "Mitt namn" ovanför.` : 'Namnet är borttaget.';
  paintStart();
});
$('name-clear').addEventListener('click', () => {
  store.write({ name: '' });
  $('name-saved').textContent = 'Namnet är borttaget.';
  paintStart();
});
