// JS podoba theme.ts z exportu návrhu „Polární noc“ z Claude Design. Barvy a časy jsou závazné.

export const COLORS = {
  night: ["#0A0F1C", "#0F1626", "#162035", "#222E48", "#5A6B90", "#8A97B4", "#B9C3D8", "#E9EEF7"],
  snow: "#F2F6FF",
  amber: "#FFB648",
  orange: "#F47B2A",
  red: "#F2555C",
  impacted: "#7C9CCB",
  unknown: "#9096A0",
  slab: "#202C45",
  road: "#1A2438",
  cableDark: "#415070",
};

/** Barvy materiálů podle efektivního stavu. Zhoršený používá paletu `up` a okna přebarví CSS. */
export const STATE_PALETTE = {
  up: { wall: "#4F5F82", trim: "#364361", roof: "#1D2840", snow: "#F2F6FF", metal: "#8A97B4", tree: "#455475", trunk: "#222E48", win: "#FFB648", light: "#FFB648", lit: true },
  down: { wall: "#1D283F", trim: "#162035", roof: "#0F1626", snow: "#606A7F", metal: "#5A6B90", tree: "#162035", trunk: "#222E48", win: "#0A0F1C", light: "#222E48", lit: false },
  impacted: { wall: "#364665", trim: "#222F47", roof: "#1A243B", snow: "#9AA5BF", metal: "#5A6B90", tree: "#1E2A42", trunk: "#222E48", win: "#0F1626", light: "#222E48", lit: false },
  unknown: { wall: "#5F6572", trim: "#49505D", roof: "#3C4351", snow: "#A3A9B2", metal: "#767C88", tree: "#454C59", trunk: "#363C4B", win: "#2B3241", light: "#505663", lit: false },
};

export const CABLE = { width: 0.04, glowOpacity: 0.16 };
export const GRID = { slabHeight: 0.12, selectionRingRadius: 1.08 };
export const TIMING = { cascadeStepMs: 150, maxCascadeSteps: 5 };

export const STATE_NAMES = {
  up: "V provozu",
  degraded: "Zhoršený",
  down: "Výpadek",
  impacted: "Zasaženo",
  unknown: "Neznámý",
};

/** Ikony stavů 12×12 z prototypu. Barvu bere `currentColor`. */
export const ICONS = {
  up: '<path d="M2.6 6.4 4.9 8.6 9.4 3.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  degraded: '<path d="M6 2.6V6.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="6" cy="9.3" r="0.95" fill="currentColor"/>',
  down: '<path d="M3.2 3.2 8.8 8.8M8.8 3.2 3.2 8.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  impacted: '<path d="M6.9 1.6 3.1 6.7h2.6l-.6 3.7 3.8-5.1H6.3z" fill="currentColor"/>',
  unknown: '<path d="M4.3 4.5a1.8 1.8 0 1 1 2.7 1.6c-.6.4-1 .8-1 1.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="9.5" r="0.95" fill="currentColor"/>',
};

/** Štítek nad budovou je trvale vidět jen u problémů a výběru. Zasažené jen dokud jich je nejvýše 4. */
export function labelAlwaysVisible(effective, selected, impactedCount) {
  if (selected) return true;
  if (effective === "down" || effective === "degraded" || effective === "unknown") return true;
  return effective === "impacted" && impactedCount <= 4;
}
