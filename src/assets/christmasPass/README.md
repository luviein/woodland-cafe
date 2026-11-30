# Christmas Pass artwork

`source/background.png` is the approved blank 1671x941 PNG supplied by the user.
It is loaded unchanged. The level, XP, local event countdown, labels, rewards,
claim buttons and premium disabled state are rendered by `ChristmasPassPanel`.
The baked example rail is covered by the live rail; marker texture frames reuse
the supplied gold/brown badges. The board explicitly selects `__BASE`, since
adding a named frame changes Phaser's default from the full PNG to a badge.
Premium cards retain their original artwork with one Coming soon caption on the
row's banner, no grey overlays or purchase controls, and never grant rewards.
Crop icons use the existing approved
sprites. Inspect the full-resolution source in `/sprites.html`.
