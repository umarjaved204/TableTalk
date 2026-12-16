# Scene artwork

The home page's two images, cut from the owner's final home page design
(a ChatGPT image the owner made, `home-reference.jpeg`, 1122 x 1402 with the
browser frame; the page starts 72 px down), and the league page's one, cut
from the owner's league page design (`league-reference.jpeg`, 1448 x 1086
with the browser frame; the page starts 32 px down). The league page uses
the same image for all five leagues: decoration, not any league's or
club's ground. The team page's one is cut from the owner's Arsenal team page
design (`team-reference.jpeg`, 1024 x 1536, no browser frame, the page drawn
at about 0.85 of its 1200 px width), above the band's figures, and stored in
grey: the page lightens it over each club's own band colour, so one image
serves all 96 clubs (decoration, not any club's ground).

The owner made the designs with ChatGPT, without third-party photographs, and
authorised these four files for public use, in this repository too (16 Dec
2026). `authorised.json` lists them by exact fingerprint. The build plugin
(`src/identity/art-plugin.ts`), the build checks (`scripts/`) and the deploy
job (`site.yml`) each refuse any other picture, so a changed or new image
needs the owner's authorisation and a new fingerprint first.

| File                | Cut from the page (x, y, width x height) | Shown                                                                          |
| ------------------- | ---------------------------------------- | ------------------------------------------------------------------------------ |
| home-stadium.webp   | 568, 58, 554 x 322                       | home hero, right, from 768 px                                                  |
| home-goal-net.webp  | 26, 1081, 289 x 131                      | home track record banner, left, and track record page hero, right, from 768 px |
| league-stadium.webp | 1044, 50, 404 x 148                      | league page hero, right, from 1420 px                                          |
| team-stadium.webp   | 540, 107, 460 x 83 (grey)                | team page band, top right                                                      |

The cuts start clear of the design's text, so no words are baked in. They are
1x images from a 1122 px wide design: sharp at that size, softer on 2x
screens and when the hero is stretched wider than 554 px. A higher-resolution
original from the owner could replace them under the same names, once its new fingerprint is authorised.

WebP quality 82, cut and encoded with Pillow.
