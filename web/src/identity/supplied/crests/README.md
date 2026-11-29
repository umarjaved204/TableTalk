# Supplied club crests

Custom club-inspired artwork — user supplied, AI-generated design reference.
The site's owner made these images with an AI image tool and chose them as
the full crests for seven Serie A clubs
(Atalanta, Frosinone, Genoa, Lecce, Roma, Torino, Lazio) on 28 Nov 2026, and
six Ligue 1 clubs (Lille, Lyon, Nice, Le Havre, Le Mans, Rennes) on 29 Nov 2026,
then all 20 Premier League clubs, all 20 La Liga clubs and all 18 Bundesliga
clubs on 29 Nov 2026 (the Bundesliga set replaces seven full crests chosen on
28 Nov 2026, kept in the owner's private archive)
(AI-generated with ChatGPT image generation: owner-selected custom
interpretations based on the club identities; Bundesliga approved on
30 Nov 2026; La Liga approved on
29 Nov 2026). They are not
official or licensed, and several look very close to the clubs' official
badges: what each one is and its resemblance are in `../../supplied.ts`,
and a unit test keeps that list and these files in step.

Prepared from the supplied images: faint edge haze cleared, cropped to the
crest, centred on a transparent square without stretching, 240 px WebP at
quality 75, within the supplied crest budget (`SUPPLIED_CREST_BUDGET`).

For the Serie A and Ligue 1 clubs only the full crest comes from
here: at 24 px and below the club's own small SVG crest is used. Each Premier
League, La Liga and Bundesliga club (`EVERY_SIZE_LEAGUES`) also has `<slug>-small.webp`, a 48 px WebP made from the same
supplied image (quality 80, within `SUPPLIED_SMALL_BUDGET`), so the club
looks the same at every size; fine lettering is allowed to blur there, and
the club's name is written beside the crest.

**For Phase 5 (page integration), to evaluate:** above 24 px a Premier
League crest is the full 240 px file, 8.6 to 18.6 KB (315 KB for all 20),
against 3.1 to 8.3 KB (105 KB for all 20) for TableTalk's full SVGs. A fixtures page showing all
20 clubs at 32 px therefore loads up to about 315 KB of crest images on
first visit (cached afterwards), about three times the previous SVG payload.
La Liga adds the same pattern: full files of 7.2 to 17.3 KB, 272 KB for the
whole league against 74 KB for TableTalk's 20 full SVGs, and compact files of
1.2 to 2.4 KB, 39 KB for the whole league against 32 KB of small SVGs. No
extra resolution tier was added (decided 29 Nov 2026); measure this when
crests reach real pages.

**Private until cleared.** The image files here are ignored by git and never
committed: the repository is public, and this artwork has no legal basis for
publication yet. They are used when present on the owner's machine; a public
checkout (and CI) has none, so these clubs and leagues show TableTalk's own
SVG artwork instead. Keep the originals somewhere safe outside the repository.
