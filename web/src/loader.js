// Načítání jako divadlo. Za zavřenou oponou svítí Krampusovy oči, rozhlížejí se a mrkají, drápy
// bubnují na okraj opony. Postup ukazuje girlanda a opona se podle skutečného načítání pootevírá.
// Když je hotovo: rozsvítí se reflektor, opona se rozevře, velký Krampus nakloní hlavu, mrkne na nás,
// propadne se do propadla a opona se rozjede. Choreografie je v web/app.css (.loader.done).
// Klik nebo Esc čekání zkrátí, Esc během finále ho přeskočí celé. Při omezeném pohybu se nic nepřehraje.

const LINES = [
  "Something is moving behind the curtain…",
  "Lighting the windows…",
  "Krampus is polishing his horns…",
  "The elves are laying cables…",
  "Almost there…",
];
const SESSION_KEY = "northpole-loaded";
const LINE_MS = 1700;
// Musí sedět s délkou animací .loader.done v app.css.
const FINALE_MS = 3000;
// Město se začne stavět, když se opona rozjíždí (66 % finále).
const REVEAL_MS = 2000;

export function createLoader(root, { onReveal }) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let firstVisit = true;
  try {
    firstVisit = !sessionStorage.getItem(SESSION_KEY);
  } catch {}
  // Poprvé za sezení mají oči za oponou chvíli prostoru, aby si jich člověk všiml.
  const minMs = reduced ? 0 : firstVisit ? 3200 : 900;
  const start = performance.now();
  const caption = root.querySelector(".loader-caption");
  const bulbs = [...root.querySelectorAll(".garland span")];
  let target = 0;
  let shown = 0;
  let skipped = false;
  let finished = false;
  let revealed = false;
  let line = 0;
  const timers = [];

  /** Nová hláška: starý text odpluje nahoru, nový připluje zespodu. */
  function say(text) {
    if (reduced) {
      caption.textContent = text;
      return;
    }
    caption
      .animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-4px)" }], { duration: 160, easing: "ease-in", fill: "forwards" })
      .finished.then(() => {
        caption.textContent = text;
        caption.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: "forwards" });
      });
  }

  const talk = setInterval(() => {
    line = (line + 1) % LINES.length;
    say(LINES[line]);
  }, LINE_MS);

  function frame(now) {
    if (finished) return;
    const timeCap = minMs && !skipped ? Math.min(1, (now - start) / minMs) : 1;
    const goal = Math.min(target, timeCap);
    // Postup se k cíli plynule plíží, opona necuká.
    shown += (goal - shown) * (skipped ? 0.35 : 0.06);
    root.style.setProperty("--p", shown.toFixed(4));
    const lit = Math.round(shown * bulbs.length);
    bulbs.forEach((bulb, i) => bulb.classList.toggle("on", i < lit));
    if (target >= 1 && goal >= 1 && shown > 0.99) {
      finale();
      return;
    }
    requestAnimationFrame(frame);
  }

  function reveal() {
    if (revealed) return;
    revealed = true;
    onReveal?.();
  }

  /** Konec představení: loader zmizí a město se staví, pokud ještě nezačalo. */
  function end() {
    timers.forEach(clearTimeout);
    document.removeEventListener("keydown", onKey);
    root.remove();
    reveal();
  }

  function finale() {
    finished = true;
    clearInterval(talk);
    bulbs.forEach((bulb) => bulb.classList.add("on"));
    root.style.setProperty("--p", "1");
    root.setAttribute("aria-busy", "false");
    say("Showtime!");
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {}
    if (reduced) {
      end();
      return;
    }
    root.classList.add("done");
    timers.push(setTimeout(reveal, REVEAL_MS), setTimeout(end, FINALE_MS));
  }

  root.addEventListener("click", () => {
    skipped = true;
  });
  const onKey = (event) => {
    if (event.key !== "Escape") return;
    if (finished) end();
    else skipped = true;
  };
  document.addEventListener("keydown", onKey);
  requestAnimationFrame(frame);

  return {
    /** Skutečný postup načítání, 0 až 1. Opona nikdy necouvne. */
    progress(value) {
      target = Math.max(target, Math.min(1, value));
    },
  };
}
