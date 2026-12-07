// Nhạc lý: nốt gốc, loại hợp âm, thế bấm piano.

export const ROOT_KEYS = { KeyC: 0, KeyD: 2, KeyE: 4, KeyF: 5, KeyG: 7, KeyA: 9, KeyB: 11 };
export const ROOT_LETTER = { KeyC: 'C', KeyD: 'D', KeyE: 'E', KeyF: 'F', KeyG: 'G', KeyA: 'A', KeyB: 'B' };

// Phím loại hợp âm
export const QUALITY_KEYS = {
  KeyM: 'minor',
  Digit7: 'seven',
  KeyJ: 'maj7',
  Digit4: 'sus4',
  KeyS: 'sus4',
  Digit2: 'sus2',
};

// Phím thăng / giáng
export const SHARP_KEYS = new Set(['ShiftLeft', 'ShiftRight', 'Period']);
export const FLAT_KEYS = new Set(['ControlLeft', 'ControlRight', 'Comma']);

// Giữ U khi bấm hợp âm: riêng hợp âm đó lên 1 quãng tám
export const OCTAVE_UP_KEY = 'KeyU';

export function isModifierKey(code) {
  return code in QUALITY_KEYS || SHARP_KEYS.has(code) || FLAT_KEYS.has(code) || code === OCTAVE_UP_KEY;
}

// Quãng tay phải: 0 thấp, 1 giữa, 2 cao (3 = cao + giữ U)
export const LEVEL_NAMES = ['Thấp', 'Giữa', 'Cao', 'Cao nữa'];

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const COMMON_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

export function pcName(pc, spelling = 'common') {
  const t = spelling === 'sharp' ? SHARP_NAMES : spelling === 'flat' ? FLAT_NAMES : COMMON_NAMES;
  return t[((pc % 12) + 12) % 12];
}

/**
 * Dựng hợp âm từ phím gốc + tập phím đang giữ.
 * Hỗ trợ: trưởng, m, 7, m7, maj7, sus2, sus4, 7sus4.
 */
export function buildChord(rootCode, heldCodes) {
  const q = new Set();
  let acc = 0;
  for (const c of heldCodes) {
    if (c in QUALITY_KEYS) q.add(QUALITY_KEYS[c]);
    if (SHARP_KEYS.has(c)) acc = 1;
    if (FLAT_KEYS.has(c)) acc = -1;
  }
  const rootPc = (ROOT_KEYS[rootCode] + acc + 12) % 12;
  const letter = ROOT_LETTER[rootCode] + (acc === 1 ? '#' : acc === -1 ? 'b' : '');

  const sus = q.has('sus4') ? 'sus4' : q.has('sus2') ? 'sus2' : null;
  const minor = q.has('minor') && !sus;
  const third = sus === 'sus4' ? 5 : sus === 'sus2' ? 2 : minor ? 3 : 4;
  const seventh = q.has('maj7') ? 11 : q.has('seven') ? 10 : null;

  const intervals = [0, third, 7];
  if (seventh !== null) intervals.push(seventh);

  let suffix = '';
  if (minor) suffix += 'm';
  if (seventh === 11) suffix += 'maj7';
  else if (seventh === 10) suffix += '7';
  if (sus) suffix += sus;

  return {
    rootPc,
    intervals,
    suffix,
    spelling: acc === 1 ? 'sharp' : acc === -1 ? 'flat' : 'common',
    typedName: letter + suffix,
  };
}

/** Áp dụng dịch tông (nửa cung) và đặt tên lại. */
export function transposeChord(chord, semis) {
  const rootPc = (chord.rootPc + semis + 120) % 12;
  const spelling = semis === 0 ? chord.spelling : 'common';
  return { ...chord, rootPc, name: pcName(rootPc, spelling) + chord.suffix };
}

// ---------- Thế bấm piano ----------

// Bass tay trái: gần = E2–D#3 (sát tay phải), trầm = E1–D#2 (xuống hẳn 1 quãng tám)
const BASS_LOW = { near: 40, deep: 28 };
// Quãng giữa: nốt thấp nhất tay phải trong F3–F#4, tâm quanh E4. Mỗi quãng lệch 12 nửa cung.
const RH_LOW = 53;
const RH_HIGH_START = 66;
const RH_CENTER = 64;

function candidates(pcs, low, highStart) {
  const out = [];
  for (let inv = 0; inv < pcs.length; inv++) {
    const order = [...pcs.slice(inv), ...pcs.slice(0, inv)];
    for (let start = low; start <= highStart; start++) {
      if (start % 12 !== order[0]) continue;
      const notes = [start];
      for (let i = 1; i < order.length; i++) {
        let n = notes[i - 1] + 1;
        while (n % 12 !== order[i]) n++;
        notes.push(n);
      }
      out.push(notes);
    }
  }
  return out;
}

function distance(a, b) {
  // Tổng khoảng cách từ mỗi nốt mới đến nốt cũ gần nhất (và ngược lại)
  let d = 0;
  for (const n of a) d += Math.min(...b.map((m) => Math.abs(n - m)));
  for (const m of b) d += Math.min(...a.map((n) => Math.abs(n - m)));
  return d;
}

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;

/** Trả về { bass, rh, notes } — số MIDI. Tay phải chọn đảo phím gần hợp âm trước nhất. */
export function pianoVoicing(chord, prev, opts = {}) {
  const shift = ((opts.level ?? 1) - 1) * 12;
  const center = RH_CENTER + shift;
  let prevRh = prev?.rh;
  // Vừa đổi quãng: bỏ qua hợp âm trước, không thì bị kéo về quãng cũ
  if (prevRh?.length && Math.abs(mean(prevRh) - center) > 7) prevRh = null;
  const pcs = chord.intervals.map((i) => (chord.rootPc + i) % 12);
  let best = null;
  let bestScore = Infinity;
  for (const c of candidates(pcs, RH_LOW + shift, RH_HIGH_START + shift)) {
    const drift = Math.abs(mean(c) - center);
    const score = prevRh?.length ? distance(c, prevRh) + drift * 0.6 : drift;
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  // Bass đi theo quãng tay phải (lên/xuống cùng số quãng tám)
  let bass = BASS_LOW[opts.bass ?? 'near'] + shift;
  while (bass % 12 !== chord.rootPc) bass++;
  if (bass > best[0] - 3) bass -= 12; // sát tay phải quá thì xuống thêm cho khỏi đè nhau
  if (bass < 21) bass += 12; // không thấp hơn A0, phím thấp nhất của piano
  // Tay trái rải 3 nốt hợp âm thế mở: gốc – năm – ba (lên 1 quãng tám), ví dụ C: C2 G2 E3
  // Nốt cao chạm tay phải thì rải gần: gốc – ba – năm
  let lh = [bass, bass + chord.intervals[2], bass + chord.intervals[1] + 12];
  if (lh[2] >= best[0]) lh = [bass, bass + chord.intervals[1], bass + chord.intervals[2]];
  return { bass, rh: best, lh, notes: [bass, ...best] };
}

// ---------- Thế bấm guitar ----------

// Dây 6 → 1 (E2 A2 D3 G3 B3 E4)
export const TUNING = [40, 45, 50, 55, 59, 64];
const X = null;

// Mẫu chặn: phím tương đối so với ngăn của nốt gốc
const E_FORM = {
  '': [0, 2, 2, 1, 0, 0],
  m: [0, 2, 2, 0, 0, 0],
  7: [0, 2, 0, 1, 0, 0],
  m7: [0, 2, 0, 0, 0, 0],
  maj7: [0, X, 1, 1, 0, X],
  sus4: [0, 2, 2, 2, 0, 0],
  sus2: [0, 2, 4, 4, 0, 0],
  '7sus4': [0, 2, 0, 2, 0, 0],
};
const A_FORM = {
  '': [X, 0, 2, 2, 2, 0],
  m: [X, 0, 2, 2, 1, 0],
  7: [X, 0, 2, 0, 2, 0],
  m7: [X, 0, 2, 0, 1, 0],
  maj7: [X, 0, 2, 1, 2, 0],
  sus4: [X, 0, 2, 2, 3, 0],
  sus2: [X, 0, 2, 2, 0, 0],
  '7sus4': [X, 0, 2, 0, 3, 0],
};
// Dáng D: gốc ở dây 4, chỉ 4 dây cao — tiếng sáng, dùng cho quãng cao
const D_FORM = {
  '': [X, X, 0, 2, 3, 2],
  m: [X, X, 0, 2, 3, 1],
  7: [X, X, 0, 2, 1, 2],
  m7: [X, X, 0, 2, 1, 1],
  maj7: [X, X, 0, 2, 2, 2],
  sus4: [X, X, 0, 2, 3, 3],
  sus2: [X, X, 0, 2, 3, 0],
  '7sus4': [X, X, 0, 2, 1, 3],
};
// Hợp âm mở thông dụng (ưu tiên hơn chặn). Khoá: pc gốc + hậu tố
const OPEN = {
  '0': [X, 3, 2, 0, 1, 0],
  '07': [X, 3, 2, 3, 1, 0],
  '0maj7': [X, 3, 2, 0, 0, 0],
  '0sus4': [X, 3, 3, 0, 1, 1],
  '0sus2': [X, 3, 0, 0, 1, 3],
  '07sus4': [X, 3, 3, 3, 1, 1],
  '2': [X, X, 0, 2, 3, 2],
  '2m': [X, X, 0, 2, 3, 1],
  '27': [X, X, 0, 2, 1, 2],
  '2m7': [X, X, 0, 2, 1, 1],
  '2maj7': [X, X, 0, 2, 2, 2],
  '2sus4': [X, X, 0, 2, 3, 3],
  '2sus2': [X, X, 0, 2, 3, 0],
  '27sus4': [X, X, 0, 2, 1, 3],
  '5maj7': [X, X, 3, 2, 1, 0],
  '7': [3, 2, 0, 0, 0, 3],
  '77': [3, 2, 0, 0, 0, 1],
  '7maj7': [3, 2, 0, 0, 0, 2],
  '7sus4': [3, 3, 0, 0, 1, 3],
  '7sus2': [3, 0, 0, 0, 3, 3],
  '77sus4': [3, 3, 0, 0, 1, 1],
  '117': [X, 2, 1, 2, 0, 2],
};

/** Trả về { frets, strings, notes, root } — frets/strings theo dây 6 → 1, null = không gảy. */
export function guitarVoicing(chord, prev, opts = {}) {
  const pc = chord.rootPc;
  const level = Math.min(opts.level ?? 0, 2);
  const shapeOf = (form, base) => form[chord.suffix].map((f) => (f === X ? X : f + base));
  const avg = (frets) => mean(frets.map((f, i) => (f === X ? null : TUNING[i] + f)).filter((n) => n !== null));

  // Thấp: hợp âm mở, không có thì chặn ngăn thấp nhất (dáng E hoặc A)
  const rE = (pc - 4 + 12) % 12;
  const rA = (pc - 9 + 12) % 12;
  const rD = (pc - 2 + 12) % 12;
  let frets = OPEN[pc + chord.suffix] ?? (rE <= rA ? shapeOf(E_FORM, rE) : shapeOf(A_FORM, rA));

  // Giữa / Cao: chọn thế chặn có cao độ trung bình cao hơn quãng dưới ~6 / ~11 nửa cung
  if (level > 0) {
    const all = [];
    for (const [form, r] of [[E_FORM, rE], [A_FORM, rA], [D_FORM, rD]]) {
      for (const b of [r, r + 12]) if (b <= 14) all.push(shapeOf(form, b));
    }
    let floor = avg(frets);
    for (let l = 1; l <= level; l++) {
      const target = floor + 6;
      const ok = all.filter((f) => avg(f) > floor + 2);
      if (!ok.length) break;
      frets = ok.reduce((a, b) => (Math.abs(avg(b) - target) < Math.abs(avg(a) - target) ? b : a));
      floor = avg(frets);
    }
  }
  const played = frets.filter((f) => f !== X && f > 0);
  const base = played.length ? Math.min(...played) : 0;
  const strings = frets.map((f, i) => (f === X ? X : TUNING[i] + f));
  return { frets, base, strings, notes: strings.filter((n) => n !== X) };
}
