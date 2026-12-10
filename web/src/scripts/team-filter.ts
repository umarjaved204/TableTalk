// The league's matches page, showing one club's matches: ?club=<slug>, as
// linked from a team page ("All Arsenal matches", "All Arsenal results").
// (Not ?team=: old personal links used it, and they must change nothing.)
// It is the club being viewed, not the visitor's favourite: "Your team only"
// is a separate control and is untouched. The slug is used only if a match
// on this page has that club (data-teams), so nothing from the address is
// written into the page except a club name the page already shows.

const slug = new URLSearchParams(window.location.search).get("club");
const note = document.querySelector<HTMLElement>("[data-team-filter]");
const nameHole = note?.querySelector<HTMLElement>("[data-team-filter-name]");
const cards = [...document.querySelectorAll<HTMLElement>("[data-match]")];
const plays = (card: HTMLElement) => slug !== null && (card.dataset["teams"] ?? "").split(" ").includes(slug);

if (slug && /^[a-z0-9-]+$/.test(slug) && note && nameHole && cards.some(plays)) {
  // The club's name as the page writes it (its link's own text).
  const side = cards.find(plays)?.querySelector<HTMLElement>(`[data-team="${slug}"]`);
  const link = side?.querySelector<HTMLAnchorElement>(".fav-name");
  const name = link?.firstChild?.textContent?.trim() ?? side?.textContent?.trim() ?? "";
  for (const card of cards) card.hidden = !plays(card);
  nameHole.textContent = name;
  note.hidden = false;
  // "Your team only" redraws the list itself: then this note no longer applies.
  document.querySelector("[data-fav-filter]")?.addEventListener("change", () => {
    note.hidden = true;
  });
}

export {};
