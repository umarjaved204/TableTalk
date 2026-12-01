# Supplied club crests

Custom club-inspired artwork — user supplied, AI-generated design reference.
The site's owner made these images with an AI image tool and chose them as
the crests for
all 20 Premier League clubs, all 20 La Liga clubs and all 18 Bundesliga
clubs on 29 Nov 2026 (the Bundesliga set replaces seven full crests chosen on
28 Nov 2026, kept in the owner's private archive), then all 20 Serie A clubs
on 30 Nov 2026 (replacing seven full crests chosen on 28 Nov 2026, also kept
in the owner's private archive), then all 18 Ligue 1 clubs on 1 Dec 2026
(replacing six full crests chosen on 29 Nov 2026, kept in the owner's
private archive; all 18 approved on 1 Dec 2026)
(AI-generated with ChatGPT image generation: owner-selected custom
interpretations based on the club identities; Serie A approved on
30 Nov 2026, with the Juventus and Venezia dark-theme files; Bundesliga approved on
30 Nov 2026; La Liga approved on
29 Nov 2026). They are not
official or licensed, and several look very close to the clubs' official
badges: what each one is and its resemblance are in `../../supplied.ts`,
and a unit test keeps that list and these files in step.

Prepared from the supplied images: faint edge haze cleared, cropped to the
crest, centred on a transparent square without stretching, 240 px WebP at
quality 75, within the supplied crest budget (`SUPPLIED_CREST_BUDGET`).

Each Premier League, La Liga, Bundesliga, Serie A and Ligue 1 club (`EVERY_SIZE_LEAGUES`) also has `<slug>-small.webp`, a 48 px WebP made from the same
supplied image (quality 80, within `SUPPLIED_SMALL_BUDGET`), so the club
looks the same at every size; fine lettering is allowed to blur there, and
the club's name is written beside the crest.

Dark themes: where a crest's artwork disappears on dark backgrounds, it has
`<slug>-dark.webp` and `<slug>-small-dark.webp` beside the light files, a
contrast adaptation of the same artwork (what changed is in `supplied.ts`,
`dark`). ClubCrest writes both and `identity.css` shows the one for the
current theme; both are lazy, so only the visible one is downloaded. Juventus
(white J) and Venezia (thin white outline round the black body) have them
since 30 Nov 2026.

Light themes: the same mechanism the other way round. `<slug>-light.webp` and
`<slug>-small-light.webp` are shown on Matchday and Programme (and without
JavaScript), the default files on the five dark themes and High Contrast
(what changed is in `supplied.ts`, `light`). Lazio (a thin outline in each
part's own darker colour under the pale eagle and shield edges) has them
since 1 Dec 2026.

**For Phase 5 (page integration), to evaluate:** above 24 px a Premier
League crest is the full 240 px file, 8.6 to 18.6 KB (315 KB for all 20),
against 3.1 to 8.3 KB (105 KB for all 20) for TableTalk's full SVGs. A fixtures page showing all
20 clubs at 32 px therefore loads up to about 315 KB of crest images on
first visit (cached afterwards), about three times the previous SVG payload.
La Liga adds the same pattern: full files of 7.2 to 17.3 KB, 272 KB for the
whole league against 74 KB for TableTalk's 20 full SVGs, and compact files of
1.2 to 2.4 KB, 39 KB for the whole league against 32 KB of small SVGs. No
extra resolution tier was added (decided 29 Nov 2026); measure this when
crests reach real pages. Serie A (30 Nov 2026): full files of 3.4 to 15.8 KiB,
206.5 KiB for the whole league against 77.9 KiB for TableTalk's 20 full SVGs,
and compact files of 0.6 to 2.5 KiB, 34.2 KiB against 37.1 KiB of small SVGs.
Ligue 1 (1 Dec 2026): full files of 9.0 to 19.0 KiB, 236.3 KiB for the whole league
against 99.7 KiB for TableTalk's 18 full SVGs, and compact files of 1.7 to 2.3 KiB,
35.5 KiB against 32.1 KiB of small SVGs.

**Private until cleared.** The image files here are ignored by git and never
committed: the repository is public, and this artwork has no legal basis for
publication yet. They are used only by a private build on the owner's
machine (`TABLETALK_ART=private`; see `src/identity/art-mode.ts` and the
runbook). Every other build is public: it never resolves these files, fails
if anything reaches one, and is searched for them afterwards, so these clubs
and leagues show TableTalk's own SVG artwork instead. Keep the originals somewhere safe outside the repository.
