import { ROOT_KEYS, isModifierKey } from './chords.js';

/**
 * Đọc tổ hợp phím hợp âm, không chờ:
 * - Bấm nốt gốc → phát ngay theo các phím loại đang giữ.
 * - Bấm thêm phím loại khi nốt gốc còn giữ → đổi hợp âm tại chỗ (morph = true).
 */
export class ChordInput {
  constructor({ onChord }) {
    this.onChord = onChord;
    this.held = new Set();
    this.root = null; // nốt gốc đang giữ
  }

  /** Trả về true nếu phím đã được xử lý. */
  keydown(code) {
    if (code in ROOT_KEYS) {
      this.root = code;
      this.onChord(code, new Set(this.held), false);
      return true;
    }
    if (isModifierKey(code)) {
      this.held.add(code);
      if (this.root) this.onChord(this.root, new Set(this.held), true);
      return true;
    }
    return false;
  }

  keyup(code) {
    this.held.delete(code);
    if (code === this.root) this.root = null;
  }

  reset() {
    this.held.clear();
    this.root = null;
  }
}
