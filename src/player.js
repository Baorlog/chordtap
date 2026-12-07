import * as Tone from 'tone';

// Mặc định Tone.js trễ 100ms (lookAhead) để xếp lịch cho đều. Hạ xuống để bấm là kêu.
// Phát trực tiếp dùng Tone.immediate() (không trễ); vòng lặp nhịp vẫn cần chút lookAhead.
Tone.getContext().lookAhead = 0.03;

const pianoFiles = ['A0', 'C8'];
for (let o = 1; o <= 7; o++) for (const n of ['C', 'Ds', 'Fs', 'A']) pianoFiles.push(n + o);

const guitarFiles = [];
for (let m = 40; m <= 74; m++) guitarFiles.push(Tone.Frequency(m, 'midi').toNote().replace('#', 's'));

export const INSTRUMENTS = {
  piano: { name: 'Piano', dir: 'piano', files: pianoFiles, release: 0.3 },
  guitar: { name: 'Guitar', dir: 'guitar', files: guitarFiles, release: 0.12 },
};

/** Thời điểm tiếng bắt đầu trong file (giây): chỗ đầu tiên vượt 2% đỉnh, lùi 1ms cho khỏi mất transient. */
function onset(buf) {
  const d = buf.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  const th = peak * 0.02;
  let i = 0;
  while (i < d.length && Math.abs(d[i]) < th) i++;
  return Math.max(0, i / buf.sampleRate - 0.001);
}

/** Bộ sample của 1 nhạc cụ: midi → buffer. Nốt không có file thì lấy file gần nhất và đổi cao độ. */
class Bank {
  constructor(cfg) {
    this.cfg = cfg;
    this.buffers = new Map();
    this.ready = null;
  }

  load() {
    this.ready ??= Promise.all(
      this.cfg.files.map(async (f) => {
        const url = `${import.meta.env.BASE_URL}samples/${this.cfg.dir}/${f}.mp3`;
        const buf = await Tone.ToneAudioBuffer.fromUrl(url);
        this.buffers.set(Tone.Frequency(f.replace('s', '#')).toMidi(), buf.slice(onset(buf)));
      }),
    );
    return this.ready;
  }

  nearest(midi) {
    let best = null;
    for (const m of this.buffers.keys()) if (best === null || Math.abs(m - midi) < Math.abs(best - midi)) best = m;
    return [best, this.buffers.get(best)];
  }
}

export class Player {
  constructor({ onNotes, getPedal } = {}) {
    this.onNotes = onNotes ?? (() => {});
    this.getPedal = getPedal ?? (() => false);
    const reverb = new Tone.Reverb({ decay: 1.8, wet: 0.18 });
    // Cho phép đẩy gain vượt 0 dB. Chống vỡ tiếng bằng bộ bo mềm (tanh) — không có độ trễ,
    // khác Limiter/Compressor của trình duyệt vốn trễ sẵn ~6ms để nhìn trước tín hiệu.
    this.gain = new Tone.Volume(0);
    const softClip = new Tone.WaveShaper((x) => Math.tanh(x), 4096);
    reverb.chain(this.gain, softClip, Tone.getDestination());
    this.out = reverb;
    // Tiếng đập chặn dây "phạch": dây kim loại đập vào phím đàn.
    // 3 lớp: tiếng kim loại chát (MetalSynth rất ngắn) + nhiễu sáng (tay quệt dây) + chút thân đàn
    this.clank = new Tone.MetalSynth({
      envelope: { attack: 0.001, decay: 0.06, release: 0.02 },
      harmonicity: 5.1, modulationIndex: 24, resonance: 4200, octaves: 1.2,
    }).connect(this.gain);
    this.clank.volume.value = -10;
    const hitHp = new Tone.Filter(2500, 'highpass');
    const hitPeak = new Tone.Filter({ frequency: 4500, type: 'peaking', Q: 1.2, gain: 8 });
    hitHp.chain(hitPeak, this.gain);
    this.hit = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.0005, decay: 0.025, sustain: 0, release: 0.01 },
    }).connect(hitHp);
    this.hit.volume.value = -9;
    this.thump = new Tone.MembraneSynth({
      pitchDecay: 0.008, octaves: 2,
      envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.01 },
    }).connect(this.gain);
    this.thump.volume.value = -16;
    this.banks = Object.fromEntries(Object.entries(INSTRUMENTS).map(([id, cfg]) => [id, new Bank(cfg)]));
    this.inst = 'piano';
    this.voices = new Set(); // { src, midi, string, stopAt }
    this.loopId = null;
    this.mode = null;
    this.voice = null;
  }

  get bank() {
    return this.banks[this.inst];
  }

  get loaded() {
    return this.bank.buffers.size === this.bank.cfg.files.length;
  }

  /** Đổi nhạc cụ; trả về promise tải xong sample. */
  setInstrument(id) {
    this.stop();
    this.inst = id;
    return this.bank.load().then(() => this.warmUp());
  }

  // Phát vài nốt câm để trình duyệt "làm nóng" đường phát (JIT, tạo node) — lần bấm thật đầu tiên khỏi bị khựng
  warmUp() {
    const t = Tone.immediate();
    for (let s = 0; s < 6; s++) this.attack({ note: 52 + s * 4, vel: 0.00001, dur: 1, string: s }, t, false, 0.02);
  }

  /** Độ trễ từ lúc phát đến lúc ra loa (ms), do trình duyệt + driver + thiết bị. */
  get deviceLatencyMs() {
    const ctx = Tone.getContext().rawContext;
    return Math.round(((ctx.baseLatency || 0) + (ctx.outputLatency || 0)) * 1000);
  }

  async unlock() {
    if (Tone.getContext().state !== 'running') await Tone.start();
  }

  set volumeDb(v) {
    this.gain.volume.value = v;
  }

  set bpm(v) {
    Tone.getTransport().bpm.value = v;
  }

  // ---------- Quản lý từng nốt ----------

  attack(e, time, hold, stepSec) {
    const { cfg } = this.bank;
    if (e.string !== undefined) this.release((v) => v.string === e.string, time); // 1 dây chỉ vang 1 nốt
    else if (hold) this.release((v) => v.midi === e.note, time); // gõ lại đúng nốt đang vang
    const [base, buf] = this.bank.nearest(e.note);
    if (!buf) return;
    const src = new Tone.ToneBufferSource({
      url: buf,
      playbackRate: 2 ** ((e.note - base) / 12),
      fadeOut: e.fade ?? cfg.release,
      curve: 'exponential',
    }).connect(this.out);
    const voice = { src, midi: e.note, string: e.string, stopAt: Infinity };
    src.onended = () => {
      this.voices.delete(voice);
      src.dispose();
    };
    src.start(time, 0, undefined, e.vel);
    if (!hold) {
      voice.stopAt = time + e.dur * stepSec;
      src.stop(voice.stopAt);
    }
    this.voices.add(voice);
  }

  release(match, time, fade) {
    for (const v of this.voices) {
      if (match(v) && v.stopAt > time) {
        v.stopAt = time;
        if (fade !== undefined) v.src._fadeOut = fade; // Tone đọc độ nhả lúc stop
        v.src.stop(time);
      }
    }
  }

  fire(step, time, hold, stepSec) {
    if (step.mute) this.release(() => true, time, 0.015);
    if (step.slap) {
      this.clank.triggerAttackRelease(220, 0.04, time, step.slap);
      this.hit.triggerAttackRelease(0.03, time, step.slap);
      this.thump.triggerAttackRelease('E2', 0.04, time, step.slap * 0.7);
    }
    for (const e of step) this.attack(e, time + (e.delay || 0), hold, stepSec);
    if (step.length) Tone.getDraw().schedule(() => this.onNotes(step), time);
  }

  // ---------- Chơi ----------

  stop() {
    const t = Tone.getTransport();
    if (this.loopId !== null) t.clear(this.loopId);
    this.loopId = null;
    t.stop(Tone.immediate());
    t.cancel();
    this.release(() => true, Tone.immediate());
    this.mode = null;
    this.voice = null;
    this.onNotes([]);
  }

  /**
   * Chơi hợp âm theo kiểu mode.
   * - Kiểu bấm: ngắt cái cũ, attack ngay, vang đến khi stop() (nhả phím / hợp âm mới).
   * - Kiểu có nhịp, đang chạy cùng kiểu: không ngắt, không reset nhịp — nốt đang vang chơi nốt,
   *   hợp âm mới vào từ bước kế tiếp.
   * - Kiểu có nhịp, chưa chạy: bắt đầu ngay từ phách 1.
   * Pedal tắt → mỗi nốt nhả theo độ dài trong điệu; bật → vang đến khi gõ lại / đổi hợp âm.
   */
  play(mode, v) {
    if (!this.loaded) return;
    if (!mode.once && this.loopId !== null && this.mode === mode) {
      this.steps = mode.build(v);
      this.voice = v;
      this.changePending = true;
      return;
    }
    this.stop();
    this.mode = mode;
    this.voice = v;
    this.steps = mode.build(v);
    const stepSec = mode.interval ? Tone.Time(mode.interval).toSeconds() : 0;
    const now = Tone.immediate();

    if (mode.once) {
      this.fire(this.steps[0], now, true, stepSec);
      return;
    }

    // Bước đầu phát ngay (không chờ transport), các bước sau để transport lặp
    this.fire(this.steps[0], now, this.getPedal(), stepSec);
    this.changePending = false;
    const t = Tone.getTransport();
    let i = 1;
    this.loopId = t.scheduleRepeat((time) => {
      const sec = Tone.Time(mode.interval).toSeconds();
      if (this.changePending) {
        this.changePending = false;
        this.release(() => true, time); // hết hợp âm cũ đúng lúc hợp âm mới vào
      }
      this.fire(this.steps[i % this.steps.length], time, this.getPedal(), sec);
      i++;
    }, mode.interval, mode.interval);
    t.start(now);
  }

  /**
   * Đổi hợp âm đang vang (bấm thêm phím loại khi còn giữ nốt gốc) mà không đánh lại từ đầu.
   */
  morph(v) {
    if (!this.mode || !this.voice) return false;
    const now = Tone.immediate();
    const old = this.voice;
    if (this.mode.once) {
      const added = [];
      if (v.strings) {
        v.strings.forEach((n, s) => {
          if (n === old.strings[s]) return;
          this.release((x) => x.string === s, now);
          if (n !== null) added.push({ note: n, string: s, vel: 0.7, delay: added.length * 0.012 });
        });
      } else {
        this.release((x) => !v.notes.includes(x.midi), now);
        for (const n of v.notes) if (!old.notes.includes(n)) added.push({ note: n, vel: 0.7 });
      }
      if (added.length) this.fire(added, now, true, 0);
    } else {
      const keep = [...v.notes, ...(v.lh ?? [])];
      this.release((x) => !keep.includes(x.midi), now);
      this.steps = this.mode.build(v);
    }
    this.voice = v;
    return true;
  }
}
