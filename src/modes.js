// Các kiểu chơi theo nhạc cụ. Mỗi kiểu lặp theo ô nhịp cho đến khi đổi hợp âm hoặc dừng.
// build(v) trả về mảng các bước; mỗi bước là mảng { note, vel, dur } (dur tính bằng số bước).
// Event có thể có delay (giây, lệch trong bước — dùng cho quạt) và string (dây guitar 0–5).
// mute: true ở bước = chặn tiếng mọi dây trước khi phát.

const at = (rh, i) => rh[Math.min(i, rh.length - 1)];
const top = (rh) => rh[rh.length - 1];
const chord = (rh, vel, dur) => rh.map((note) => ({ note, vel, dur }));

// Piano: v = { bass, rh } (MIDI). rh xếp từ thấp lên cao.
export const PIANO_MODES = [
  {
    id: 'block',
    name: 'Bấm (block)',
    desc: 'Mỗi lần bấm vang cả hợp âm 1 lần, tự gõ theo nhịp',
    once: true,
    build: (v) => [[{ note: v.bass, vel: 0.75, dur: 16 }, ...chord(v.rh, 0.7, 16)]],
  },
  {
    id: 'basic',
    name: 'Cơ bản 4/4',
    desc: 'Phách 1 bấm 2 tay, phách 2–4 tay phải',
    interval: '4n',
    build: (v) => [
      [{ note: v.bass, vel: 0.85, dur: 4 }, ...chord(v.rh, 0.62, 0.9)],
      chord(v.rh, 0.45, 0.9),
      chord(v.rh, 0.5, 0.9),
      chord(v.rh, 0.45, 0.9),
    ],
  },
  {
    id: 'lh-4',
    name: 'Tay trái rải 4',
    desc: 'Tay phải đều 4 phách, tay trái trầm – giữa – cao – giữa',
    interval: '4n',
    build: (v) => {
      const [lo, mid, hi] = v.lh;
      return [lo, mid, hi, mid].map((n, i) => [
        { note: n, vel: i === 0 ? 0.8 : 0.6, dur: 1.2 },
        ...chord(v.rh, i === 0 ? 0.6 : 0.45, 0.9),
      ]);
    },
  },
  {
    id: 'lh-8',
    name: 'Tay trái rải 8',
    desc: 'Tay phải đều 8 móc, tay trái trầm – giữa – cao – giữa – cao – giữa – cao – giữa',
    interval: '8n',
    build: (v) => {
      const [lo, mid, hi] = v.lh;
      return [lo, mid, hi, mid, hi, mid, hi, mid].map((n, i) => [
        { note: n, vel: i === 0 ? 0.8 : 0.55, dur: 1.8 },
        ...chord(v.rh, i === 0 ? 0.55 : i % 2 ? 0.34 : 0.42, 0.9),
      ]);
    },
  },
  {
    id: 'lh-ballad',
    name: 'Rải ballad',
    desc: 'Tay phải bấm phách 1 giữ cả ô, tay trái B – giữa – cao – giữa – cao hẳn – giữa – cao – giữa',
    interval: '8n',
    build: (v) => {
      const [lo, mid, hi] = v.lh;
      const peak = Math.min(...v.lh.map((n) => n + 12).filter((n) => n > hi)); // nốt hợp âm kế trên "cao"
      return [lo, mid, hi, mid, peak, mid, hi, mid].map((n, i) => {
        const s = [{ note: n, vel: i === 0 ? 0.8 : i === 4 ? 0.6 : 0.5, dur: i === 0 ? 8 : 2 }];
        if (i === 0) s.push(...chord(v.rh, 0.55, 8));
        return s;
      });
    },
  },
  {
    id: 'pop',
    name: 'Đệm pop 4/4',
    desc: 'Bass phách 1 và 3, hợp âm chen giữa',
    interval: '8n',
    build: (v) => {
      const C = (vel) => chord(v.rh, vel, 1.6);
      return [
        [{ note: v.bass, vel: 0.85, dur: 4 }, ...C(0.6)],
        [],
        C(0.45),
        C(0.35),
        [{ note: v.bass + 7, vel: 0.7, dur: 3 }, ...C(0.5)],
        C(0.4),
        [],
        C(0.4),
      ];
    },
  },
  {
    id: 'arp',
    name: 'Rải lên–xuống',
    desc: 'Ballad: bass rồi rải nốt lên xuống, móc 8',
    interval: '8n',
    build: (v) => {
      const r = v.rh;
      const n = (note, vel = 0.5) => [{ note, vel, dur: 4 }];
      return [
        [{ note: v.bass, vel: 0.8, dur: 8 }],
        n(v.bass + 7, 0.5),
        n(at(r, 0)),
        n(at(r, 1)),
        n(top(r) === at(r, 1) ? top(r) + 12 : top(r), 0.55),
        n(at(r, 1)),
        n(at(r, 0)),
        n(v.bass + 7, 0.45),
      ];
    },
  },
  {
    id: 'alberti',
    name: 'Alberti',
    desc: 'Thấp – cao – giữa – cao, móc 8',
    interval: '8n',
    build: (v) => {
      const r = v.rh;
      const lo = at(r, 0), mid = at(r, 1), hi = top(r);
      const n = (note, vel = 0.45) => ({ note, vel, dur: 2 });
      return [
        [{ note: v.bass, vel: 0.8, dur: 8 }, n(lo, 0.55)],
        [n(hi)],
        [n(mid)],
        [n(hi)],
        [n(lo, 0.5)],
        [n(hi)],
        [n(mid)],
        [n(hi)],
      ];
    },
  },
  {
    id: 'valse',
    name: 'Valse 3/4',
    desc: 'Bùm – chát – chát',
    interval: '4n',
    build: (v) => [
      [{ note: v.bass, vel: 0.85, dur: 1.5 }],
      chord(v.rh, 0.5, 0.8),
      chord(v.rh, 0.45, 0.8),
    ],
  },
  {
    id: 'slowrock',
    name: 'Slow rock 12/8',
    desc: 'Chùm ba liên tục, bass phách 1 và 3',
    interval: '8t',
    build: (v) => {
      const steps = [];
      for (let i = 0; i < 12; i++) {
        const accent = i % 3 === 0;
        const s = chord(v.rh, accent ? 0.5 : 0.32, 0.9);
        if (i === 0) s.push({ note: v.bass, vel: 0.85, dur: 6 });
        if (i === 6) s.push({ note: v.bass + 7, vel: 0.7, dur: 6 });
        steps.push(s);
      }
      return steps;
    },
  },
];

// ---------- Guitar ----------
// g = { strings } : MIDI theo dây 6 → 1 (index 0 → 5), null = không gảy.

const playedStrings = (g) => g.strings.map((note, string) => ({ note, string })).filter((x) => x.note !== null);

// Quạt xuống: dây trầm → cao, mỗi dây lệch ~gap giây
const down = (g, vel, dur, gap = 0.008) =>
  playedStrings(g).map((x, k) => ({ ...x, vel: vel * (k === 0 ? 1 : 0.92), dur, delay: k * gap }));
// Quạt lên: chỉ 3–4 dây cao, nhẹ hơn
const up = (g, vel, dur, gap = 0.007) =>
  playedStrings(g).slice(-4).reverse().map((x, k) => ({ ...x, vel: vel * 0.8, dur, delay: k * gap }));
// Quạt xuống nhẹ chỉ trên 4 dây cao
const downTop = (g, vel, dur, gap = 0.007) =>
  playedStrings(g).slice(-4).map((x, k) => ({ ...x, vel, dur, delay: k * gap }));
// Đập chặn: lòng bàn tay đập lên dây — tắt hết dây đang vang, tiếng "phịch" + dây câm lách cách,
// im đến cú gảy sau
const chop = (g, vel = 0.7) =>
  Object.assign(
    playedStrings(g).map((x, k) => ({ ...x, vel: vel * 0.45, dur: 0.04, fade: 0.012, delay: 0.002 + k * 0.001 })),
    { mute: true, slap: vel },
  );
// Gảy 1 dây; n = 1 (dây cao nhất) … 6 (dây trầm nhất). Dây câm thì lấy dây gần nhất có tiếng
const pick = (g, n, vel = 0.6, dur = 4) => {
  const ps = playedStrings(g);
  let idx = 6 - n;
  let best = ps[0];
  for (const x of ps) if (Math.abs(x.string - idx) < Math.abs(best.string - idx)) best = x;
  return [{ ...best, vel, dur }];
};
const bass = (g, vel = 0.75, dur = 4) => [{ ...playedStrings(g)[0], vel, dur }];
const bass2 = (g, vel = 0.65, dur = 4) => {
  const ps = playedStrings(g);
  return [{ ...ps[Math.min(1, ps.length - 1)], vel, dur }];
};

export const GUITAR_MODES = [
  {
    id: 'g-strum',
    name: 'Quạt 1 lần',
    desc: 'Mỗi lần bấm quạt xuống 1 lần',
    once: true,
    build: (g) => [down(g, 0.8, 16)],
  },
  {
    id: 'g-ballad',
    name: 'Ballad / Pop',
    desc: 'D . D U . U D U',
    interval: '8n',
    build: (g) => [down(g, 0.8, 2), [], down(g, 0.6, 1), up(g, 0.55, 2), [], up(g, 0.55, 1), down(g, 0.65, 1), up(g, 0.5, 1)],
  },
  {
    id: 'g-chop',
    name: 'Chặn tiếng',
    desc: 'D . X U . U X U',
    interval: '8n',
    build: (g) => [down(g, 0.8, 2), [], chop(g, 0.7), up(g, 0.5, 1), [], up(g, 0.5, 1), chop(g, 0.7), up(g, 0.5, 1)],
  },
  {
    id: 'g-pick',
    name: 'Rải ballad',
    desc: 'Bass – 3 – 2 – 3 – 1 – 3 – 2 – 3',
    interval: '8n',
    build: (g) => [bass(g, 0.75, 8), pick(g, 3), pick(g, 2), pick(g, 3), pick(g, 1, 0.65), pick(g, 3), pick(g, 2), pick(g, 3)],
  },
  {
    id: 'g-pick-alt',
    name: 'Rải bass đôi',
    desc: 'Bass – 3 – 2 – 3 – Bass 2 – 3 – 2 – 3',
    interval: '8n',
    build: (g) => [bass(g, 0.75, 4), pick(g, 3), pick(g, 2), pick(g, 3), bass2(g, 0.68, 4), pick(g, 3), pick(g, 2), pick(g, 3)],
  },
  {
    id: 'g-pick-68',
    name: 'Rải ballad 6/8',
    desc: 'Bass – 3 – 2 – 1 – 2 – 3',
    interval: '8n',
    build: (g) => [bass(g, 0.75, 6), pick(g, 3), pick(g, 2), pick(g, 1, 0.65), pick(g, 2, 0.55), pick(g, 3, 0.5)],
  },
  {
    id: 'g-pinch',
    name: 'Rải bóp',
    desc: '(Bass+1) – 3 – 2 – 3 – (Bass 2+1) – 3 – 2 – 3',
    interval: '8n',
    build: (g) => [
      [...bass(g, 0.75, 4), ...pick(g, 1, 0.62)],
      pick(g, 3), pick(g, 2), pick(g, 3),
      [...bass2(g, 0.68, 4), ...pick(g, 1, 0.58)],
      pick(g, 3), pick(g, 2), pick(g, 3),
    ],
  },
  {
    id: 'g-mexico',
    name: 'Mexico',
    desc: 'Bass – D – X – U – Bass 2 – D – X – U (X = đập chặn)',
    interval: '8n',
    build: (g) => [
      bass(g, 0.8, 1), downTop(g, 0.6, 1), chop(g, 0.75), up(g, 0.5, 1),
      bass2(g, 0.72, 1), downTop(g, 0.55, 1), chop(g, 0.75), up(g, 0.5, 1),
    ],
  },
  {
    id: 'g-valse',
    name: 'Valse 3/4',
    desc: 'Bass – quạt – quạt',
    interval: '4n',
    build: (g) => [bass(g, 0.8, 2), downTop(g, 0.5, 1), downTop(g, 0.45, 1)],
  },
  {
    id: 'g-slowrock',
    name: 'Slow rock 12/8',
    desc: 'Quạt xuống chùm ba, bass phách 1 và 3',
    interval: '8t',
    build: (g) => {
      const steps = [];
      for (let i = 0; i < 12; i++) {
        if (i === 0) steps.push(bass(g, 0.8, 3));
        else if (i === 6) steps.push(bass2(g, 0.75, 3));
        else steps.push(downTop(g, i % 3 === 0 ? 0.5 : 0.35, 1));
      }
      return steps;
    },
  },
];
