import './style.css';
import { ROOT_KEYS, OCTAVE_UP_KEY, buildChord, transposeChord, pianoVoicing, guitarVoicing } from './chords.js';
import { PIANO_MODES, GUITAR_MODES } from './modes.js';
import { Player, INSTRUMENTS } from './player.js';
import { ChordInput } from './input.js';

const MODES_BY = { piano: PIANO_MODES, guitar: GUITAR_MODES };
const VOICING_BY = { piano: pianoVoicing, guitar: guitarVoicing };

// ---------- Trạng thái ----------
const saved = JSON.parse(localStorage.getItem('chordtap') || '{}');
const state = {
  inst: INSTRUMENTS[saved.inst] ? saved.inst : 'piano',
  modeIds: { piano: saved.modeIds?.piano ?? saved.mode, guitar: saved.modeIds?.guitar },
  bpm: saved.bpm ?? 80,
  transpose: saved.transpose ?? 0,
  volume: saved.volume ?? 6,
  pedal: saved.pedal ?? false,
  bass: saved.bass === 'deep' ? 'deep' : 'near',
  // Quãng tay phải theo nhạc cụ: 0 thấp, 1 giữa, 2 cao. Mặc định = cách chơi cũ
  levels: { piano: 1, guitar: 0, ...saved.levels },
  activeRoot: null,
  rootsDown: new Set(),
  playingModeIdx: null,
  prevVoicing: null,
};
const modes = () => MODES_BY[state.inst];
const modeIdx = () => Math.max(0, modes().findIndex((m) => m.id === state.modeIds[state.inst]));
const persist = () =>
  localStorage.setItem(
    'chordtap',
    JSON.stringify({
      inst: state.inst,
      modeIds: state.modeIds,
      bpm: state.bpm,
      transpose: state.transpose,
      volume: state.volume,
      pedal: state.pedal,
      bass: state.bass,
      levels: state.levels,
    }),
  );

const $ = (s) => document.querySelector(s);

// ---------- Bàn phím piano minh hoạ ----------
const KB_LOW = 21, KB_HIGH = 108; // đủ 88 phím A0–C8
const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);
const keyEls = {};
{
  const kb = $('#keyboard');
  let whiteIdx = 0;
  const whites = [];
  for (let m = KB_LOW; m <= KB_HIGH; m++) if (!isBlack(m)) whites.push(m);
  kb.style.setProperty('--whites', whites.length);
  for (let m = KB_LOW; m <= KB_HIGH; m++) {
    const el = document.createElement('div');
    if (isBlack(m)) {
      el.className = 'key black';
      el.style.left = `calc(${whiteIdx} * var(--w) - var(--w) * 0.3)`;
    } else {
      el.className = 'key white';
      el.style.left = `calc(${whiteIdx} * var(--w))`;
      if (m % 12 === 0) el.dataset.label = `C${m / 12 - 1}`;
      whiteIdx++;
    }
    kb.appendChild(el);
    keyEls[m] = el;
  }
}

// ---------- Cần đàn guitar minh hoạ ----------
const FRETS = 15;
$('#fretboard').style.setProperty('--frets', FRETS);
const stringEls = []; // index 0 = dây 6
const cellEls = []; // [string][fret]
{
  const fb = $('#fretboard');
  for (let row = 0; row < 6; row++) {
    const s = 5 - row; // hàng trên cùng là dây 1
    const rowEl = document.createElement('div');
    rowEl.className = 'gstring';
    rowEl.style.setProperty('--thick', `${1 + s * 0.45}px`);
    const cells = [];
    for (let f = 0; f <= FRETS; f++) {
      const c = document.createElement('div');
      c.className = f === 0 ? 'fret nut' : 'fret';
      rowEl.appendChild(c);
      cells.push(c);
    }
    fb.appendChild(rowEl);
    stringEls[s] = rowEl;
    cellEls[s] = cells;
  }
  const marks = document.createElement('div');
  marks.className = 'fretnums';
  for (let f = 0; f <= FRETS; f++) {
    const d = document.createElement('div');
    d.textContent = [3, 5, 7, 9, 12, 15].includes(f) ? f : '';
    marks.appendChild(d);
  }
  fb.appendChild(marks);
}

function drawShape(g) {
  for (let s = 0; s < 6; s++) {
    cellEls[s].forEach((c) => (c.className = c.classList.contains('nut') ? 'fret nut' : 'fret'));
    const f = g?.frets[s];
    if (!g) continue;
    if (f === null) cellEls[s][0].classList.add('mute');
    else if (f === 0) cellEls[s][0].classList.add('open');
    else if (f <= FRETS) cellEls[s][f].classList.add('dot');
  }
}

// ---------- Sáng nốt / dây khi phát ----------
const litTimers = {};
function flash(el, key) {
  el.classList.add('on');
  clearTimeout(litTimers[key]);
  litTimers[key] = setTimeout(() => el.classList.remove('on'), 220);
}
function lightNotes(events) {
  if (!events.length) {
    document.querySelectorAll('.key.on, .gstring.on').forEach((el) => el.classList.remove('on'));
    return;
  }
  for (const e of events) {
    if (e.string !== undefined) {
      setTimeout(() => flash(stringEls[e.string], 's' + e.string), (e.delay || 0) * 1000);
    } else if (keyEls[e.note]) flash(keyEls[e.note], e.note);
  }
}

// ---------- Âm thanh ----------
const player = new Player({ onNotes: lightNotes, getPedal: () => state.pedal });
player.bpm = state.bpm;

async function setInstrument(id) {
  stopAll();
  state.inst = id;
  state.prevVoicing = null;
  persist();
  document.body.dataset.inst = id;
  document.querySelectorAll('#inst button').forEach((b) => b.classList.toggle('active', b.dataset.inst === id));
  $('#pedal-label').textContent = id === 'guitar' ? 'Để vang' : 'Giữ vang (pedal)';
  drawShape(null);
  renderModes();
  setLevel(state.levels[id]);
  const st = $('#status');
  if (!player.banks[id].buffers.size) {
    st.textContent = `Đang tải ${INSTRUMENTS[id].name.toLowerCase()}…`;
    st.className = '';
  }
  await player.setInstrument(id);
  if (state.inst === id) {
    st.textContent = 'Sẵn sàng';
    st.className = 'ok';
  }
}
document.querySelectorAll('#inst button').forEach((b) => (b.onclick = () => setInstrument(b.dataset.inst)));

// ---------- Giao diện ----------
function renderModes() {
  const box = $('#modes');
  box.innerHTML = '';
  modes().forEach((m, i) => {
    const b = document.createElement('button');
    b.className = 'mode' + (i === modeIdx() ? ' active' : '') + (i === state.playingModeIdx ? ' playing' : '');
    b.textContent = m.name;
    b.title = m.desc;
    b.tabIndex = -1;
    b.onclick = () => setMode(i);
    box.appendChild(b);
  });
}

function setMode(i) {
  const list = modes();
  state.modeIds[state.inst] = list[(i + list.length) % list.length].id;
  persist();
  renderModes();
}

const half = (n) => {
  const whole = Math.floor(n / 2);
  const h = n % 2 ? '½' : '';
  return whole ? `${whole}${h}` : h;
};
function setLevel(l) {
  state.levels[state.inst] = Math.max(0, Math.min(2, l));
  document.querySelectorAll('#level button').forEach((x) => x.classList.toggle('active', +x.dataset.level === state.levels[state.inst]));
  persist();
}
document.querySelectorAll('#level button').forEach((x) => (x.onclick = () => setLevel(+x.dataset.level)));

function renderTranspose() {
  const s = state.transpose;
  const el = $('#transpose');
  el.textContent = s === 0 ? 'Tông gốc' : `${s < 0 ? 'Hạ' : 'Nâng'} ${half(Math.abs(s))} tông (${s > 0 ? '+' : ''}${s})`;
  el.classList.toggle('shifted', s !== 0);
}

function setTranspose(s) {
  state.transpose = Math.max(-11, Math.min(11, s));
  persist();
  renderTranspose();
}

function setBpm(v) {
  state.bpm = Math.max(40, Math.min(220, Math.round(v)));
  player.bpm = state.bpm;
  $('#bpm').value = state.bpm;
  $('#bpm-val').textContent = state.bpm;
  persist();
}

function setVolume(v) {
  state.volume = Math.max(-30, Math.min(12, v));
  player.volumeDb = state.volume;
  $('#vol').value = state.volume;
  $('#vol-val').textContent = `${state.volume > 0 ? '+' : ''}${state.volume} dB`;
  persist();
}

let taps = [];
function tapTempo() {
  const now = performance.now();
  taps = taps.filter((t) => now - t < 2500);
  taps.push(now);
  if (taps.length >= 2) {
    const gaps = taps.slice(1).map((t, i) => t - taps[i]);
    setBpm(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length));
  }
  const btn = $('#tap');
  btn.classList.add('flash');
  setTimeout(() => btn.classList.remove('flash'), 100);
}

$('#bpm').oninput = (e) => setBpm(+e.target.value);
$('#vol').oninput = (e) => setVolume(+e.target.value);
$('#tap').onclick = tapTempo;

function setPedal(on) {
  state.pedal = on;
  $('#pedal').classList.toggle('on', on);
  $('#pedal').setAttribute('aria-pressed', on);
  // Nhả pedal khi không giữ phím nào → tắt tiếng như piano thật
  if (!on && !state.rootsDown.has(state.activeRoot)) stopAll();
  persist();
}
$('#pedal').onclick = () => setPedal(!state.pedal);

function setBass(b) {
  state.bass = b;
  document.querySelectorAll('#bass button').forEach((x) => x.classList.toggle('active', x.dataset.bass === b));
  persist();
}
document.querySelectorAll('#bass button').forEach((x) => (x.onclick = () => setBass(x.dataset.bass)));

// ---------- Chơi hợp âm ----------
function playChord(rootCode, held, morph) {
  player.unlock();
  if (!player.loaded) return;
  const typed = buildChord(rootCode, held);
  const chord = transposeChord(typed, state.transpose);
  const voicing = VOICING_BY[state.inst];
  // Quãng đang chọn, giữ U thì riêng hợp âm này lên thêm 1 quãng
  const level = Math.min(state.levels[state.inst] + (held.has(OCTAVE_UP_KEY) ? 1 : 0), state.inst === 'piano' ? 3 : 2);
  let v;
  if (morph) {
    // Phím loại bấm sau nốt gốc: đổi hợp âm đang vang, giữ kiểu chơi đang chạy
    if (state.activeRoot !== rootCode || chord.name + level === state.chordName) return;
    v = voicing(chord, state.prevVoicing, { bass: state.bass, level });
    if (!player.morph(v)) return;
  } else {
    v = voicing(chord, state.prevVoicing, { bass: state.bass, level });
    const mode = modes()[modeIdx()];
    state.playingModeIdx = mode.once ? null : modeIdx();
    player.play(mode, v);
    setTimeout(showLatency, 300);
    state.activeRoot = rootCode;
  }
  state.prevVoicing = v;
  state.chordName = chord.name + level;
  if (state.inst === 'guitar') drawShape(v);

  $('#chord').textContent = chord.name;
  $('#typed').textContent = state.transpose ? `bấm ${typed.typedName}` : '';
  const el = $('#chord');
  el.classList.remove('hit');
  void el.offsetWidth;
  el.classList.add('hit');
  renderModes();
}

let latencyShown = false;
function showLatency() {
  if (latencyShown) return;
  const ms = player.deviceLatencyMs;
  if (!ms) return;
  latencyShown = true;
  $('#status').textContent = `Độ trễ loa ${ms} ms`;
  $('#status').className = ms > 60 ? 'warn' : 'ok';
}

function stopAll() {
  player.stop();
  state.activeRoot = null;
  state.playingModeIdx = null;
  renderModes();
}

const input = new ChordInput({ onChord: playChord });

window.addEventListener(
  'keydown',
  (e) => {
    const c = e.code;
    if (e.repeat) {
      e.preventDefault();
      return;
    }
    if (c in ROOT_KEYS) state.rootsDown.add(c);
    let handled = input.keydown(c);
    if (!handled) {
      handled = true;
      if (c === 'ArrowUp') setTranspose(state.transpose + 1);
      else if (c === 'ArrowDown') setTranspose(state.transpose - 1);
      else if (c === 'Digit0') setTranspose(0);
      else if (c === 'ArrowRight') setMode(modeIdx() + 1);
      else if (c === 'ArrowLeft') setMode(modeIdx() - 1);
      else if (c === 'Tab') setInstrument(state.inst === 'piano' ? 'guitar' : 'piano');
      else if (c === 'Space' || c === 'Escape') stopAll();
      else if (c === 'KeyT') tapTempo();
      else if (c === 'KeyP') setPedal(!state.pedal);
      else if (c === 'KeyI') setLevel(state.levels[state.inst] + 1);
      else if (c === 'KeyK') setLevel(state.levels[state.inst] - 1);
      else if (c === 'F1' || c === 'F2' || c === 'F3') setLevel(+c[1] - 1);
      else if (c === 'KeyL' && state.inst === 'piano') setBass(state.bass === 'deep' ? 'near' : 'deep');
      else if (c === 'BracketLeft') setBpm(state.bpm - 5);
      else if (c === 'BracketRight') setBpm(state.bpm + 5);
      else if (c === 'Minus') setVolume(state.volume - 2);
      else if (c === 'Equal') setVolume(state.volume + 2);
      else handled = false;
    }
    if (handled || e.ctrlKey) e.preventDefault();
  },
  { capture: true },
);
window.addEventListener(
  'keyup',
  (e) => {
    const c = e.code;
    input.keyup(c);
    state.rootsDown.delete(c);
    // Nhả phím gốc đang vang → ngắt (trừ khi bật pedal)
    if (c === state.activeRoot && !state.pedal) stopAll();
  },
  { capture: true },
);
window.addEventListener('blur', () => {
  input.reset();
  state.rootsDown.clear();
  if (!state.pedal) stopAll();
});

// ---------- Khởi tạo ----------
renderTranspose();
setBpm(state.bpm);
setVolume(state.volume);
setPedal(state.pedal);
setBass(state.bass);
setLevel(state.levels[state.inst]);
setInstrument(state.inst).then(() => {
  // Tải sẵn nhạc cụ còn lại để chuyển là chơi được ngay
  for (const id of Object.keys(INSTRUMENTS)) player.banks[id].load();
});
