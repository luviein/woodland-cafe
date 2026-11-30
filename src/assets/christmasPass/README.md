# Christmas Pass artwork

`source/background.png` is the approved blank 1671x941 PNG supplied by the user.
It is loaded unchanged. The level, XP, local event countdown, labels, rewards,
claim buttons and premium disabled state are rendered by `ChristmasPassPanel`.
The baked example rail and badges are covered by a blank paper strip from the
approved board before live progress is drawn. `ui/passTierMarkers.ts` creates
simple 24px pixel-stepped UI circles without atlas fragments or side protrusions.
Opaque circle centres cover the rail; unused slots have no live marker and the
rail ends after the page's final tier. The board explicitly selects `__BASE`,
since adding a named frame changes Phaser's default from the full PNG.
Premium cards retain their original artwork with one Coming soon caption on the
row's banner, no grey overlays or purchase controls, and never grant rewards.
Reward icons use the approved replacement sheet preserved as `source/rewards.png`.
`rewards.json` records the four source ranges. Regenerate the 24x24 transparent
PNGs with `powershell -NoProfile -File tools/build-pass-rewards.ps1`, optionally
adding `-PreviewPath <path.png>` for an enlarged render. Extraction ignores nearly
transparent padding when finding bounds, then uses nearest-neighbour sampling,
without redrawing or recolouring. Each drawing fits a 22px area with centred
transparent margins. The game renders at native 1x size with nearest filtering.
Leaves use the existing orange currency sprite at 2x, matching the wallet and
quantity display; the supplied green leaf remains preserved in the source sheet.
Other game screens keep their existing currency and seed sprites. Inspect the
full-resolution source and enlarged reward icons in `/sprites.html`.

The dedicated bow-ticket shortcut is extracted from the smaller left-hand icon
in `source/shortcut.png` (the supplied enlarged sheet, preserved unchanged).
`shortcut.json` records that range and its 16px output size. Regenerate with
`powershell -NoProfile -File tools/build-pass-rewards.ps1 -ConfigName shortcut.json`.
Its button supplies the padding; the icon renders at 1x with nearest filtering,
without shrinking the separate reward-ticket texture at runtime.
