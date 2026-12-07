# ChordTap

Play piano and guitar chords from your computer keyboard. Real samples, low latency, auto strum and arpeggio patterns. Great for quickly accompanying a song without knowing how to play.

## Run

```bash
npm install
npm run dev      # http://localhost:5390
```

If you use a Vietnamese (or any IME) input method, turn it off while playing.

## How to play

All you need:

- Press `C` → C major. Hold to sustain, release to stop.
- Add a quality key while holding the root (before or after, both work):
  - `M` = minor (`A M` → Am)
  - `7` = seventh (`G 7` → G7, `A M 7` → Am7)
  - `J` = maj7
  - `S` or `4` = sus4, `2` = sus2
  - `4 7` = 7sus4
- Sharp: `Shift` or `.`. Flat: `Ctrl` or `,` (`Shift F M` → F#m).
- `↑` `↓` transpose the whole song, `0` resets.
- `←` `→` change pattern, `Tab` switches piano / guitar.
- `P` toggles sustain: chords keep ringing (and patterns keep running) after you release.

That's it. The rest:

| Key | Action |
|---|---|
| `K` `I` / `F1` `F2` `F3` | Register down / up, or pick Low / Mid / High directly |
| Hold `U` | Current chord one octave up |
| `L` | Piano bass deep / close |
| `-` `=` | Volume (can boost above 0 dB) |
| `[` `]` / `T` | BPM ±5 / tap tempo |
| `Space` / `Esc` | Stop |

## Patterns

- **Piano:** block, basic 4/4, left-hand arpeggio (4 / 8), ballad arpeggio, pop, Alberti, waltz, slow rock
- **Guitar:** single strum, ballad (`D . D U . U D U`), palm slap, fingerpicking ballad, alternating bass, 6/8 picking, pinch, Mexico, waltz, slow rock

Changing chords mid-pattern doesn't reset the beat: ringing notes finish, the new chord joins on the next step. Add your own patterns in [src/modes.js](src/modes.js).

The app UI is in Vietnamese.

## Code

Vite + [Tone.js](https://tonejs.github.io/). No backend, everything runs in the browser.

- [src/chords.js](src/chords.js): chord building, transposition, piano / guitar voicings
- [src/modes.js](src/modes.js): accompaniment patterns
- [src/player.js](src/player.js): sample playback, timing
- [src/input.js](src/input.js), [src/main.js](src/main.js): keyboard input and UI

## Sample credits

- Piano: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm, CC-BY 3.0
- Guitar: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) by Nicholaus Brosowsky, CC-BY 3.0

## License

Code: [MIT](LICENSE). Samples in `public/samples/` keep their own CC-BY 3.0 licenses (see credits above).
