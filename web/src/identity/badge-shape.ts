// How a neutral badge is drawn, and the grey one for a club nobody has drawn
// yet. Apart from badge.ts, which knows every club, because the site loads
// this while it builds: a public build never loads the drawings' code.
import { initials } from "./initials.ts";
import { lineText } from "./lettering.ts";

export interface Colours {
  bg: string;
  ink: string;
  accent: string;
}

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">${body}</svg>`;

export function clubBadge(code: string, { bg, ink, accent }: Colours): string {
  const letters = lineText(code, { x: 60, baseline: 84, cap: 48, maxWidth: 90 }).d;
  return svg(
    `<rect x="5" y="5" width="110" height="110" rx="24" fill="${bg}" stroke="${accent}" stroke-width="6"/>` +
      `<path d="${letters}" fill="${ink}"/>`,
  );
}

export function competitionBadge(code: string, { bg, ink, accent }: Colours): string {
  const letters = lineText(code, { x: 60, baseline: 83, cap: 46, maxWidth: 72 }).d;
  return svg(
    `<circle cx="60" cy="60" r="55" fill="${bg}" stroke="${accent}" stroke-width="6"/>` +
      `<path d="${letters}" fill="${ink}"/>`,
  );
}

/** A club the registry doesn't know yet (newly promoted): its initials on
 *  plain grey, never a guess at its colours. Written into the page. */
export function unknownBadge(name: string): string {
  const letters = initials(name);
  const grey = { bg: "#e6e8ea", ink: "#3c4450", accent: "#5b6470" };
  return letters === "?"
    ? svg(
        `<rect x="5" y="5" width="110" height="110" rx="24" fill="${grey.bg}" stroke="${grey.accent}" stroke-width="6"/>`,
      )
    : clubBadge(letters, grey);
}
