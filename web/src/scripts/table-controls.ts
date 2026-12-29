// The league table's Short/Full/All switch and "Chance shown" pills.
//
// The HTML already shows the right default for the screen size (CSS: Short
// on phones, Full on wide screens) with the first zone's chance chosen, and
// CSS shows the controls when the page has JavaScript. The picked chance is
// the Short view's one chance column, and is in bold in the Full view. This
// script applies a remembered choice, ticks the view in force, and reacts
// to changes. Choices are remembered on this device only.

const KEY_VIEW = "tabletalk-table-view";
const KEY_ZONE = "tabletalk-table-chance";
const NARROW = window.matchMedia("(width < 900px)");

function recall(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered (storage blocked), still applied.
  }
}

for (const wrapper of document.querySelectorAll<HTMLElement>("[data-league-table]")) {
  const chances = [...wrapper.querySelectorAll<HTMLInputElement>("input[data-chance]")];
  const radios = [...wrapper.querySelectorAll<HTMLInputElement>("input[data-view]")];
  if (chances.length === 0) continue;

  /** The view in force: an explicit choice, else the screen-size default. */
  const effectiveView = () => wrapper.dataset["view"] ?? (NARROW.matches ? "short" : "full");

  const showZone = (zoneId: string) => {
    for (const cell of wrapper.querySelectorAll<HTMLElement>(".chance")) {
      cell.classList.toggle("chosen", cell.dataset["zone"] === zoneId);
    }
  };

  const sync = () => {
    const view = effectiveView();
    radios.forEach((radio) => (radio.checked = radio.value === view));
  };

  // A remembered chance only applies if this league has that zone.
  const savedZone = recall(KEY_ZONE);
  const saved = chances.find((input) => input.value === savedZone);
  if (saved) {
    saved.checked = true;
    showZone(saved.value);
  }
  const savedView = recall(KEY_VIEW);
  // "All" is only offered where some chances aren't in Full; elsewhere it is Full.
  if (savedView === "short" || savedView === "full" || savedView === "all")
    wrapper.dataset["view"] = radios.some((radio) => radio.value === savedView) ? savedView : "full";

  sync();

  wrapper.addEventListener("change", (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && radios.includes(target)) {
      wrapper.dataset["view"] = target.value;
      remember(KEY_VIEW, target.value);
    } else if (target instanceof HTMLInputElement && chances.includes(target)) {
      showZone(target.value);
      remember(KEY_ZONE, target.value);
    }
    sync();
  });
  NARROW.addEventListener("change", sync);
}

export {};
