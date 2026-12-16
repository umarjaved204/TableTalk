// What the live site would look like if everything chosen in publication.ts
// were authorised: the designed artwork, with badges for what is switched
// off. For looking at a change before making it; never deployed.
import type { ChosenArtwork } from "./chosen-artwork.ts";
import { CHOSEN as ALL } from "./chosen-artwork.private.ts";
import { PUBLICATION } from "./publication.ts";

export const CHOSEN: ChosenArtwork = {
  ...ALL,
  mode: "preview",
  collection: PUBLICATION.collection,
  neutral: {
    all: PUBLICATION.allNeutral,
    clubs: PUBLICATION.neutralClubs,
    competitions: PUBLICATION.neutralCompetitions,
  },
};
