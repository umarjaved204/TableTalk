# Supplied scene artwork (private)

The home page's two photographs, cut from the owner's final home page design
(a ChatGPT image the owner made, `home-reference.jpeg`, 1122 x 1402 with the
browser frame; the page starts 72 px down), and the league page's one, cut
from the owner's league page design (`league-reference.jpeg`, 1448 x 1086
with the browser frame; the page starts 32 px down). The league page uses
the same photograph for all five leagues: decoration, not any league's or
club's ground. The team page's one is cut from the owner's Arsenal team page
design (`team-reference.jpeg`, 1024 x 1536, no browser frame, the page drawn
at about 0.85 of its 1200 px width), above the band's figures, and stored in
grey: the page lightens it over each club's own band colour, so one image
serves all 96 clubs (decoration, not any club's ground). Private like every supplied file:
git-ignored, used only by a private build (`TABLETALK_ART=private`), refused by
a public build (art-mode.ts) and looked for in a public build's output
(scripts/check-build.mjs). A public build draws TableTalk's own artwork in the
same place (SceneArt.astro).

| File                | Cut from the page (x, y, width x height) | Shown                                                                          |
| ------------------- | ---------------------------------------- | ------------------------------------------------------------------------------ |
| home-stadium.webp   | 568, 58, 554 x 322                       | home hero, right, from 768 px                                                  |
| home-goal-net.webp  | 26, 1081, 289 x 131                      | home track record banner, left, and track record page hero, right, from 768 px |
| league-stadium.webp | 1044, 50, 404 x 148                      | league page hero, right, from 1420 px                                          |
| team-stadium.webp   | 540, 107, 460 x 83 (grey)                | team page band, top right                                                      |

The cuts start clear of the design's text, so no words are baked in. They are
1x images from a 1122 px wide design: sharp at that size, softer on 2x
screens and when the hero is stretched wider than 554 px. A higher-resolution
original from the owner would replace them without code changes (same names).

WebP quality 82, cut and encoded with Pillow.

## Fingerprints (SHA-256)

Kept apart from the approved crest and mark fingerprints
(tests/fixtures/approved-crests.json, 400 entries): these are decorative
photographs awaiting their own rights decision, not identity artwork.

| File                | SHA-256                                                          |
| ------------------- | ---------------------------------------------------------------- |
| home-stadium.webp   | b3db0434bd51beb736e5dd4db414bc1211bcd9037092eccde89f327872d632aa |
| home-goal-net.webp  | e27a68e6b80aefd038b305ccb9874e7e9091d70cf7253d21337f072c2faafa99 |
| league-stadium.webp | ef7d57632bf74bbccc9ad0bb99a601d7534ddf7d0d9ea0cebdcca1c217f1dd5f |
| team-stadium.webp   | b08c8ca37cb1ec61f8bfaef1af2a698df1caf6b727a5a2c28af5bbe0cdc6db8e |
