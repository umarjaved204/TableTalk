# Supplied scene artwork (private)

The home page's two photographs, cut from the owner's final home page design
(a ChatGPT image the owner made, `home-reference.jpeg`, 1122 x 1402 with the
browser frame; the page starts 72 px down). Private like every supplied file:
git-ignored, used only by a private build (`TABLETALK_ART=private`), refused by
a public build (art-mode.ts) and looked for in a public build's output
(scripts/check-build.mjs). A public build draws TableTalk's own artwork in the
same place (SceneArt.astro).

| File               | Cut from the page (x, y, width x height) | Shown                                  |
| ------------------ | ---------------------------------------- | -------------------------------------- |
| home-stadium.webp  | 568, 58, 554 x 322                       | home hero, right, from 768 px          |
| home-goal-net.webp | 26, 1081, 289 x 131                      | track record banner, left, from 768 px |

The cuts start clear of the design's text, so no words are baked in. They are
1x images from a 1122 px wide design: sharp at that size, softer on 2x
screens and when the hero is stretched wider than 554 px. A higher-resolution
original from the owner would replace them without code changes (same names).

WebP quality 82, cut and encoded with Pillow.

## Fingerprints (SHA-256)

Kept apart from the approved crest and mark fingerprints
(tests/fixtures/approved-crests.json, 400 entries): these are decorative
photographs awaiting their own rights decision, not identity artwork.

| File               | SHA-256                                                          |
| ------------------ | ---------------------------------------------------------------- |
| home-stadium.webp  | b3db0434bd51beb736e5dd4db414bc1211bcd9037092eccde89f327872d632aa |
| home-goal-net.webp | e27a68e6b80aefd038b305ccb9874e7e9091d70cf7253d21337f072c2faafa99 |
