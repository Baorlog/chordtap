# ChordTap

Gõ phím là ra hợp âm piano / guitar bằng sample thật. Đệm hát nhanh, không cần biết đàn.

Tap a few letter keys to play piano or guitar chords in the browser: real samples, low latency, auto accompaniment patterns.

## Chạy

```bash
npm install
npm run dev      # http://localhost:5390
```

Tắt bộ gõ tiếng Việt trước khi chơi.

## Chơi thế nào

Bro chỉ cần:

- Bấm `C` → đô trưởng. Giữ là vang, nhả là tắt.
- Thêm phím loại khi đang giữ (bấm trước hay sau đều được):
  - `M` = thứ (`A M` → Am)
  - `7` = bảy (`G 7` → G7, `A M 7` → Am7)
  - `J` = maj7
  - `S` hoặc `4` = sus4, `2` = sus2
  - `4 7` = 7sus4
- Thăng: `Shift` hoặc `.`. Giáng: `Ctrl` hoặc `,` (`Shift F M` → F#m).
- `↑` `↓` dịch tông cả bài, `0` về tông gốc.
- `←` `→` đổi kiểu đệm, `Tab` đổi piano / guitar.
- Bấm `P` để giữ vang. Lúc đó nhả phím vẫn vang, kiểu có nhịp vẫn chạy tiếp.

Thế thôi. Phần còn lại:

| Phím | Tác dụng |
|---|---|
| `K` `I` / `F1` `F2` `F3` | Hạ / nâng quãng, hoặc chọn thẳng Thấp / Giữa / Cao |
| Giữ `U` | Riêng hợp âm đang bấm lên 1 quãng |
| `L` | Bass piano trầm / gần |
| `-` `=` | Âm lượng (đẩy được quá 0 dB) |
| `[` `]` / `T` | BPM ±5 / gõ tempo |
| `Space` / `Esc` | Dừng |

## Kiểu đệm

- **Piano:** bấm, cơ bản 4/4, tay trái rải 4 / 8, rải ballad, pop, alberti, valse, slow rock
- **Guitar:** quạt, ballad (`D . D U . U D U`), chặn tiếng, rải ballad, rải bass đôi, rải 6/8, rải bóp, Mexico, valse, slow rock

Đổi hợp âm giữa chừng không reset nhịp: nốt đang vang chơi nốt, hợp âm mới vào từ bước sau. Muốn thêm kiểu mới thì sửa [src/modes.js](src/modes.js).

## Code

Vite + [Tone.js](https://tonejs.github.io/), không có backend, mọi thứ chạy trong trình duyệt.

- [src/chords.js](src/chords.js): dựng hợp âm, dịch tông, thế bấm piano / guitar
- [src/modes.js](src/modes.js): các kiểu đệm
- [src/player.js](src/player.js): phát sample, chạy nhịp
- [src/input.js](src/input.js), [src/main.js](src/main.js): phím và giao diện

## Ghi nguồn sample

- Piano: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3), Alexander Holm, CC-BY 3.0
- Guitar: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), Nicholaus Brosowsky, CC-BY 3.0
