# ChordTap

Bấm vài chữ cái ra hợp âm, chơi bằng âm thanh piano và guitar thu sẵn.

## Chạy

```bash
npm install
npm run dev
```

Mở địa chỉ Vite in ra (http://localhost:5390). Tắt bộ gõ tiếng Việt khi chơi.

## Phím

| Phím | Tác dụng |
|---|---|
| `C D E F G A B` | Hợp âm trưởng |
| `M` | Thứ (`A+M` → Am) |
| `7` | Bảy (`G+7` → G7, `A+M+7` → Am7) |
| `J` | maj7 (`C+J` → Cmaj7) |
| `S` / `4` | sus4 (`C+4+7` → C7sus4) |
| `2` | sus2 |
| `Shift` / `.` | Thăng (`Shift+F+M` → F#m) |
| `Ctrl` / `,` | Giáng (`Ctrl+B` → Bb) |
| `↑` `↓` | Nâng / hạ nửa tông (giữ cho cả bài), `0` về tông gốc |
| `Tab` | Đổi Piano / Guitar |
| `←` `→` | Đổi kiểu chơi (áp dụng từ hợp âm tiếp theo) |
| `P` | Giữ vang (pedal piano / để vang guitar) |
| `K` `I` | Xuống / lên quãng tay phải (Thấp / Giữa / Cao) |
| `F1` `F2` `F3` | Chọn thẳng quãng Thấp / Giữa / Cao |
| Giữ `U` | Riêng hợp âm đang bấm lên thêm 1 quãng |
| `L` | Bass piano trầm (E1–D#2) / gần (E2–D#3) |
| `-` `=` | Âm lượng |
| `[` `]` | Giảm / tăng BPM 5, `T` tap tempo |
| `Space` / `Esc` | Dừng |

**Thời điểm phát tiếng:** bấm nốt gốc là phát ngay. Bấm thêm phím loại khi còn giữ nốt gốc thì hợp âm đổi tại chỗ (chỉ nhả nốt khác và đánh nốt mới), nên `A` rồi `M` hay `M` rồi `A` đều ra Am.

## Kiểu chơi

- Piano: Bấm (block), Cơ bản 4/4 (phách 1 hai tay, 2–4 tay phải), Tay trái rải 4 (trầm–giữa–cao–giữa), Tay trái rải 8 (trầm–giữa–cao–giữa–cao–giữa–cao–giữa), Rải ballad (tay phải giữ cả ô, tay trái B–giữa–cao–giữa–cao hẳn–giữa–cao–giữa), Đệm pop 4/4, Rải lên–xuống, Alberti, Valse 3/4, Slow rock 12/8
- Guitar: Quạt 1 lần, Ballad / Pop (`D . D U . U D U`), Chặn tiếng (`D . X U . U X U`), Rải ballad, Rải bass đôi, Rải ballad 6/8 (`B 3 2 1 2 3`), Rải bóp, Mexico (`B D X U B2 D X U`), Valse 3/4, Slow rock 12/8

Giữ phím thì vang, nhả là ngắt (trừ khi bật giữ vang). Kiểu có nhịp: bấm hợp âm mới khi điệu đang chạy (bấm liền tay hoặc đang giữ vang) thì nốt đang vang chơi nốt, hợp âm mới vào từ bước kế tiếp, không reset nhịp.

`X` = đập chặn: tắt hết dây đang vang, kêu "phịch", im đến cú gảy sau.

Quãng guitar: Thấp = hợp âm mở, Giữa / Cao = thế chặn cao dần trên cần (dáng E, A, D).

Guitar dùng thế bấm thật: hợp âm mở cho C/D/G/A/E…, còn lại là hợp âm chặn dáng E hoặc A ở ngăn thấp nhất.

Thêm kiểu mới trong [src/modes.js](src/modes.js).

## Cấu trúc

- [src/chords.js](src/chords.js): nhạc lý, dựng hợp âm, dịch tông, thế bấm piano (chọn đảo phím gần hợp âm trước)
- [src/input.js](src/input.js): đọc tổ hợp phím, xử lý thời điểm phát
- [src/modes.js](src/modes.js): các kiểu chơi
- [src/player.js](src/player.js): sampler Tone.js, lặp theo nhịp

## Lộ trình

1. ~~Piano, block, các kiểu đệm~~
2. ~~Guitar với thế bấm thật, điệu quạt / rải~~
3. Quạt tay (phím quạt xuống / lên), thêm điệu (Bolero, Bossa…)
4. Kiểu chơi tự viết bằng chuỗi (`D.DU.UDU`), đổi phím, PWA chạy offline

## Ghi nguồn

- Piano: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3), Alexander Holm, CC-BY 3.0.
- Guitar: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) (guitar-acoustic), Nicholaus Brosowsky, CC-BY 3.0.
