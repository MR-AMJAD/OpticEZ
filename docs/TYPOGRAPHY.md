# OpticEZ RC.3 typography

No web fonts and no font files: the page uses fonts that come with the operating system, so it stays
one offline file. The stacks fall back cleanly on macOS, Linux, iOS and Android.

| Role | Stack (CSS variable) | Where |
|---|---|---|
| Interface | `--ui`: Segoe UI, system-ui, -apple-system, Helvetica Neue, Arial, sans-serif | all text, buttons, labels, dialogs, 3D labels, canvas captions |
| Numbers | `--mono`: Consolas, Cascadia Mono, SF Mono, Menlo, DejaVu Sans Mono, monospace | readings, turns, seed, scales, axis ticks, the meter console |
| Mathematics | `--math`: Cambria Math, STIX Two Math, Latin Modern Math, Cambria, serif | equations in the explanations (class `math` / `eq`) |

Times New Roman is not used anywhere. Bahnschrift headings from rc.2 are replaced by the interface face.

Numbers use `font-variant-numeric: tabular-nums slashed-zero`, so digits do not jump while a value
changes and 0 is told apart from O. Consolas also separates 1, I and l. Units keep their symbols with a
space (17.4 nW, 0.254 mm, 10.16 mrad); the minus sign is U+2212.

## Sizes (CSS pixels at 100 % zoom)

| Element | Size / weight |
|---|---|
| Brand | 22 px, 600 (20 px on phones) |
| Experiment title (bench panel) | 20 px, 600 (18 px on phones) |
| Experiment button in the header | 15 px, 600 |
| Section headings | 16 px, 600 |
| Learning instruction (goal / coach line) | 16 px, line height 1.55, at most 80 characters a line (15.5 px on phones) |
| General text | 15 px, line height 1.5 |
| Buttons, selects | 14 px (13.5 px in panel heads and on the 3D view) |
| Instrument and knob labels, figure captions | 13.5 px, line height 1.4 |
| 3D part labels | 13 px, 600, on a dark plate with a thin leader line |
| Numeric readings (turns, offsets) | 13.5 to 14.5 px mono |
| Main power reading | 28 px mono, 600 |
| Small notes, axis ticks, badges | 12 to 12.5 px; nothing smaller than 12 px |

Weights are regular (400), medium (500) and semibold (600); bold (700) only in the brand.

## Inter and IBM Plex Mono

Both are open fonts (SIL OFL 1.1) and could be embedded. They were not adopted: the system faces above
are already designed for screen reading at these sizes on Windows, embedding two families as base64
would add about 300 to 600 kB to every load, and the gain in legibility could not be shown on the target
machines. The choice can be revisited by adding the files and changing `--ui` and `--mono` only.
