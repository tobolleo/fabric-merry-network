// Postavy z exportu postav (Claude Design). Každá má jednu práci a na scéně je, jen když něco říká:
// skřítek s lucernou chodí za diagnostikou k právě prověřovanému zařízení, Krampus stojí u zdroje,
// který diagnostika našla, hlídka chodí po zjištěných vazbách, parta opravuje, dárek označí opravu,
// průvodce se ukáže jen při prvním spuštění. Sledování samo zdroj ani vazby nezná, postavy taky ne.
// Kresby jsou samostatné animované SVG v <img>: vnitřní pohyb mají v sobě, tady se řeší jen kde a kdy.
// Postavy žijí v HTML vrstvě nad SVG městem se stejnou transformací kamery. Jejich pohyb a animace tak
// nepřekreslují celé město, prohlížeč je jen skládá jako samostatné vrstvy.

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

/** viewBox a bod na zemi podle data/characters.json. `ref` je výška postavy v jednotkách kresby. */
const SPRITES = {
  "elf-idle": { vb: [0, 0, 132, 160], anchor: [60, 150], ref: 150 },
  "elf-walk": { vb: [0, 0, 132, 160], anchor: [60, 150], ref: 150 },
  "elf-hammer": { vb: [0, 0, 132, 160], anchor: [60, 150], ref: 150 },
  "elf-cheer": { vb: [0, -24, 120, 184], anchor: [60, 150], ref: 150 },
  krampus: { vb: [0, 0, 244, 300], anchor: [120, 290], ref: 290 },
  "krampus-no-chain": { vb: [0, 0, 240, 300], anchor: [120, 290], ref: 290 },
  gift: { vb: [0, -8, 44, 52], anchor: [22, 44], ref: 44 },
};

const HEIGHT = { elf: 1.0, gift: 0.6, krampus: { S: 1.6, M: 2.1, L: 2.7 } };
const PLACE = { krampus: [1.25, 0.75], gift: [1.15, 0.7], guide: [0.95, -0.55], inspect: [0.85, 1.05] };
const CREW_SPOTS = [[0.45, 1.15], [1.1, 0.55], [-0.25, 1.2]];
const GIFT_VISIBLE_MS = 5 * 60 * 1000;
const PATROL_SPEED = 1.5; // dílků za sekundu
const CREW_RUN_MS = 900;
const CHEER_MS = 1500;
const ALIVE = new Set(["up", "degraded"]);

export function krampusSize(impactedCount) {
  if (impactedCount >= 7) return "L";
  if (impactedCount >= 3) return "M";
  return "S";
}

function div(className) {
  const node = document.createElement("div");
  node.className = className;
  return node;
}

/** Délka lomené čáry a bod v dané vzdálenosti od začátku. */
function measure(points) {
  const cum = [0];
  for (let i = 1; i < points.length; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  return {
    points,
    cum,
    length: cum.at(-1),
    at(d) {
      if (d <= 0) return points[0];
      for (let i = 1; i < points.length; i += 1) {
        if (d <= cum[i]) {
          const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
          return [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t];
        }
      }
      return points.at(-1);
    },
  };
}

/**
 * @param layer   <div> v HTML vrstvě nad městem, souřadnice jsou stejné jako v promítnutém městě
 * @param options getView() vrací aktuální promítání, home(id) střed budovy zařízení,
 *                cablePath(parentId, childId) trasu kabelu, scale pixelů na dílek.
 *                Brána (start hlídky) a velká dílna (odkud běží parta) přichází s každým update().
 */
export function createActors(layer, { getView, home, cablePath, scale, onExpel }) {
  const actors = new Set();
  const krampuses = new Map(); // zdroj -> actor
  const gifts = new Map(); // zařízení -> actor
  let crew = null;
  let patrol = null;
  let inspector = null; // { actor, target }
  let guide = null;
  let snapshot = null;
  let fixingId = null;
  let gatewayId = null;
  let workshopId = null;
  let branch = 0;
  let loop = 0;

  function spawn(sprite, world, height) {
    const g = div("actor");
    const inner = div("actor-inner");
    const image = document.createElement("img");
    image.className = "sprite";
    image.alt = "";
    image.src = `/characters/${sprite}.svg`;
    inner.append(image);
    g.append(inner);
    layer.append(g);
    const actor = { g, inner, image, sprite, world, height, flip: false };
    actors.add(actor);
    place(actor);
    return actor;
  }

  function setSprite(actor, sprite) {
    if (actor.sprite === sprite) return;
    actor.sprite = sprite;
    actor.image.src = `/characters/${sprite}.svg`;
    place(actor);
  }

  /** Obrázek leží kolem počátku tak, že bod na zemi je v [0, 0]. Pohyb je jen transform vrstvy postavy. */
  function place(actor) {
    const { vb, anchor, ref } = SPRITES[actor.sprite];
    const k = (actor.height * scale) / ref;
    const size = `${actor.sprite}:${actor.height}`;
    if (actor.size !== size) {
      actor.size = size;
      Object.assign(actor.image.style, {
        left: `${(-(anchor[0] - vb[0]) * k).toFixed(1)}px`,
        top: `${(-(anchor[1] - vb[1]) * k).toFixed(1)}px`,
        width: `${(vb[2] * k).toFixed(1)}px`,
        height: `${(vb[3] * k).toFixed(1)}px`,
      });
    }
    const [px, py] = getView().project([actor.world[0], actor.world[1], 0.12]);
    actor.g.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)${actor.flip ? " scale(-1, 1)" : ""}`;
  }

  /** Směr chůze na obrazovce: postavy jsou kreslené čelem doprava. */
  function face(actor, from, to) {
    const view = getView();
    const a = view.project([from[0], from[1], 0]);
    const b = view.project([to[0], to[1], 0]);
    if (Math.abs(b[0] - a[0]) > 0.5) actor.flip = b[0] < a[0];
  }

  function remove(actor, ms = 400) {
    if (!actors.has(actor)) return;
    actors.delete(actor);
    if (reducedMotion.matches) {
      actor.g.remove();
      return;
    }
    actor.g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: "forwards" }).finished.then(() => actor.g.remove());
  }

  function once(actor, keyframes, ms) {
    if (!reducedMotion.matches) actor.inner.animate(keyframes, { duration: ms, easing: "cubic-bezier(.3,.7,.4,1)" });
  }

  const offset = (id, [dx, dy]) => {
    const h = home(id);
    return h && [h[0] + dx, h[1] + dy];
  };

  // Krampus: jeden u každého zdroje, který našla diagnostika. Když ho najde, dopadne a zhoupne se.
  // Velikost podle toho, kolik budov za ním po zjištěných vazbách zhaslo.
  function syncKrampuses(found) {
    const sources = new Map(found.map((src) => [src.id, src.hit.length]));
    for (const [id, actor] of krampuses) {
      if (!sources.has(id)) {
        remove(actor);
        krampuses.delete(id);
      }
    }
    for (const [id, impacted] of sources) {
      const world = offset(id, PLACE.krampus);
      if (!world) continue;
      const height = HEIGHT.krampus[krampusSize(impacted)];
      const sprite = impacted > 0 ? "krampus" : "krampus-no-chain";
      let actor = krampuses.get(id);
      if (!actor) {
        actor = spawn(sprite, world, height);
        actor.g.classList.add("krampus");
        actor.g.append(expelButton(id));
        krampuses.set(id, actor);
        once(
          actor,
          [
            { transform: "translateY(-170px)", opacity: 0 },
            { transform: "translateY(0) scale(1.07, .9)", opacity: 1, offset: 0.5 },
            { transform: "translateY(0) scale(.97, 1.04)", offset: 0.75 },
            { transform: "none" },
          ],
          900,
        );
      } else {
        actor.height = height;
        setSprite(actor, sprite);
        place(actor);
      }
      actor.g.style.setProperty("--head", `${(height * scale).toFixed(1)}px`);
      // Během opravy už se nevyhání: parta je na cestě.
      actor.g.classList.toggle("expelling", fixingId === id);
    }
  }

  /**
   * Pulzující tlačítko nad hlavou Krampuse. Vyhnat znamená opravit zdroj, stejně jako Opravit v Ladění.
   * Krampus se objeví až po diagnostice, takže tlačítko zdroj předem neprozradí.
   */
  function expelButton(id) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "expel";
    button.setAttribute("aria-label", "Expel Krampus and repair the device");
    button.innerHTML = `<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1.5l1.6 3.4 3.7.4-2.8 2.5.8 3.7L7 9.6l-3.3 1.9.8-3.7L1.7 5.3l3.7-.4z" fill="currentColor"/></svg><span>Expel</span>`;
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      onExpel?.(id);
    });
    return button;
  }

  // Dárek: dopadne k zařízení, které parta právě opravila, a pár minut tam leží.
  function dropGift(id) {
    const old = gifts.get(id);
    if (old) {
      clearTimeout(old.timer);
      remove(old, 0);
    }
    const world = offset(id, PLACE.gift);
    if (!world) return;
    const actor = spawn("gift", world, HEIGHT.gift);
    gifts.set(id, actor);
    once(
      actor,
      [
        { transform: "translateY(-120px)", opacity: 0 },
        { opacity: 1, offset: 0.25 },
        { transform: "translateY(0)", offset: 0.7 },
        { transform: "translateY(-12px)", offset: 0.85 },
        { transform: "translateY(0)" },
      ],
      1300,
    );
    actor.timer = setTimeout(() => {
      remove(actor);
      gifts.delete(id);
    }, GIFT_VISIBLE_MS);
  }

  /** Dárek zmizí, když budova znovu zhasne. */
  function syncGifts() {
    for (const [id, gift] of gifts) {
      const device = snapshot.devices.find((d) => d.id === id);
      if (device && ALIVE.has(device.effective)) continue;
      clearTimeout(gift.timer);
      remove(gift);
      gifts.delete(id);
    }
  }

  // Parta: tři skřítci přiběhnou od velké dílny, buší kladivem, po rozsvícení jednou vyskočí a odejdou.
  function startCrew(target) {
    const start = home(workshopId) ?? home(gatewayId);
    crew = { target, elves: [], phase: "run" };
    CREW_SPOTS.forEach((spot, i) => {
      const goal = offset(target, spot);
      if (!goal || !start) return;
      const from = reducedMotion.matches ? goal : [start[0] + 0.6 + i * 0.25, start[1] + 0.9];
      const elf = spawn(reducedMotion.matches ? "elf-hammer" : "elf-walk", from, HEIGHT.elf);
      face(elf, from, goal);
      elf.route = { from, goal, t0: performance.now() + i * 90, ms: CREW_RUN_MS, then: "elf-hammer" };
      crew.elves.push(elf);
    });
    tick();
  }

  function syncCrew(fixing) {
    if (fixing && (!crew || crew.target !== fixing)) {
      if (crew) crew.elves.forEach((e) => remove(e));
      startCrew(fixing);
      return;
    }
    if (!crew || fixing) return;
    const device = snapshot.devices.find((d) => d.id === crew.target);
    const done = crew;
    crew = null;
    if (device && ALIVE.has(device.effective)) {
      done.elves.forEach((e) => {
        e.route = null;
        setSprite(e, "elf-cheer");
      });
      dropGift(done.target);
      setTimeout(() => done.elves.forEach((e) => remove(e)), reducedMotion.matches ? 0 : CHEER_MS);
    } else {
      done.elves.forEach((e) => remove(e));
    }
  }

  // Hlídka: skřítek s lucernou jde od brány po svítících kabelech a zastaví se před prvním zhasnutým zařízením.
  function planPatrol() {
    const alive = (id) => ALIVE.has(snapshot.devices.find((d) => d.id === id)?.effective);
    if (!alive(gatewayId)) return null;
    const children = (id) => (snapshot.dependencies ?? []).filter((x) => x.parentId === id).map((x) => x.childId);
    const stops = [{ id: gatewayId, dist: 0 }];
    let points = [home(gatewayId)];
    let at = gatewayId;
    for (let guard = 0; guard < 32; guard += 1) {
      const options = children(at).filter((id) => home(id));
      if (!options.length) break;
      const next = options[branch % options.length];
      points = [...points, ...cablePath(at, next).slice(1)];
      stops.push({ id: next, dist: measure(points).length });
      if (!alive(next)) break;
      at = next;
    }
    branch += 1;
    if (stops.length < 2) return null; // bez zjištěných vazeb nemá hlídka kudy jít
    const plan = { track: measure(points), stops, end: measure(points).length, blocked: null, dist: 0, anim: null };
    stopBeforeDark(plan, alive);
    return plan;
  }

  /** Hlídka končí kus před prvním zhasnutým zařízením na své cestě, dál už světlo nevede. */
  function stopBeforeDark(plan, alive) {
    for (let i = 1; i < plan.stops.length; i += 1) {
      const stop = plan.stops[i];
      if (stop.dist > plan.dist && !alive(stop.id)) {
        const prevDist = plan.stops[i - 1].dist;
        plan.end = Math.max(plan.dist, prevDist + (stop.dist - prevDist) * 0.5);
        plan.blocked = stop.id;
        return;
      }
    }
  }

  function startPatrol() {
    if (reducedMotion.matches || patrol?.actor || inspector) return;
    const plan = planPatrol();
    if (!plan) {
      setTimeout(startPatrol, 3000);
      return;
    }
    const actor = spawn("elf-walk", plan.track.at(0), HEIGHT.elf);
    actor.inner.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
    patrol = { ...plan, actor };
    walk(patrol);
  }

  /** Kolik hlídka ušla: animace běží rovnoměrně, takže stačí poměr času. */
  function walked(p) {
    if (!p.anim) return p.dist;
    const k = Math.min(1, (p.anim.currentTime ?? 0) / p.anim.effect.getTiming().duration);
    return p.from + (p.end - p.from) * k;
  }

  /**
   * Chůze je předem spočítaná animace transformu po trase. Prohlížeč ji vede sám,
   * takže nepotřebuje smyčku snímků v JS. Na hranách trasy se skřítek otočí po směru.
   */
  function walk(p) {
    p.anim?.cancel();
    p.from = p.dist;
    if (p.end - p.from < 0.01) {
      arrive(p);
      return;
    }
    const view = getView();
    const ds = [p.from, ...p.track.cum.filter((c) => c > p.from && c < p.end), p.end];
    const screen = ds.map((d) => {
      const [x, y] = p.track.at(d);
      return view.project([x, y, 0.12]);
    });
    const frames = [];
    let flip = 1;
    screen.forEach(([x, y], i) => {
      const offset = (ds[i] - p.from) / (p.end - p.from);
      const next = screen[i + 1];
      const nextFlip = next && Math.abs(next[0] - x) > 0.5 ? (next[0] < x ? -1 : 1) : flip;
      const at = (f) => ({ offset, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${f}, 1)` });
      if (i === 0) frames.push(at(nextFlip));
      else if (nextFlip !== flip && next) frames.push(at(flip), at(nextFlip));
      else frames.push(at(flip));
      flip = nextFlip;
    });
    p.actor.flip = flip < 0;
    p.anim = p.actor.g.animate(frames, { duration: ((p.end - p.from) / PATROL_SPEED) * 1000, fill: "forwards" });
    p.anim.onfinish = () => {
      if (patrol === p) arrive(p);
    };
  }

  /** Hlídka došla: u zhasnutého zařízení chvíli svítí lucernou, pak zmizí a vyrazí znovu od brány. */
  function arrive(p) {
    p.dist = p.end;
    p.anim?.cancel();
    p.anim = null;
    p.actor.world = p.track.at(p.end);
    setSprite(p.actor, "elf-idle");
    place(p.actor);
    p.timer = setTimeout(() => {
      if (patrol !== p) return;
      remove(p.actor, 500);
      patrol = null;
      setTimeout(startPatrol, 1500);
    }, p.blocked ? 4000 : 1200);
  }

  /** Když po cestě zhasne zařízení, hlídka se zastaví dřív. */
  function reroutePatrol() {
    if (!patrol?.anim) return;
    const p = patrol;
    const before = p.end;
    p.dist = walked(p);
    stopBeforeDark(p, (id) => ALIVE.has(snapshot.devices.find((d) => d.id === id)?.effective));
    if (p.end !== before) walk(p);
  }

  /** Krátké přeběhy (parta, skřítek diagnostiky): poloha se dopočítá každý snímek, po doběhu se změní kresba. */
  function stepMovers(now) {
    let moving = false;
    for (const actor of actors) {
      const route = actor.route;
      if (!route) continue;
      const k = Math.min(1, Math.max(0, (now - route.t0) / route.ms));
      actor.world = [route.from[0] + (route.goal[0] - route.from[0]) * k, route.from[1] + (route.goal[1] - route.from[1]) * k];
      place(actor);
      if (k >= 1) {
        actor.route = null;
        setSprite(actor, route.then);
      } else {
        moving = true;
      }
    }
    return moving;
  }

  // Skřítek diagnostiky: dojde k zařízení, které diagnostika právě prověřila, a posvítí si lucernou.
  // Když diagnostika skončí, odejde.
  function syncInspector(target) {
    if (!target) {
      if (inspector) remove(inspector.actor);
      inspector = null;
      return;
    }
    if (inspector?.target === target) return;
    const goal = offset(target, PLACE.inspect);
    if (!goal) return;
    if (patrol) {
      clearTimeout(patrol.timer);
      patrol.anim?.cancel();
      remove(patrol.actor, 200);
      patrol = null;
    }
    if (!inspector) {
      const start = offset(gatewayId, PLACE.inspect) ?? goal;
      const actor = spawn("elf-walk", start, HEIGHT.elf);
      actor.inner.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      inspector = { actor, target: null };
    }
    inspector.target = target;
    const actor = inspector.actor;
    const from = actor.world;
    const dist = Math.hypot(goal[0] - from[0], goal[1] - from[1]);
    face(actor, from, goal);
    if (reducedMotion.matches) {
      actor.world = goal;
      setSprite(actor, "elf-idle");
      place(actor);
      return;
    }
    setSprite(actor, "elf-walk");
    actor.route = { from, goal, t0: performance.now(), ms: Math.min(1100, 250 + dist * 110), then: "elf-idle" };
    tick();
  }

  /** Smyčka snímků běží jen, když se někdo hýbe. */
  function tick() {
    if (loop) return;
    const frame = (now) => {
      loop = 0;
      let busy = false;
      if (stepMovers(now)) busy = true;
      if (busy) loop = requestAnimationFrame(frame);
    };
    loop = requestAnimationFrame(frame);
  }

  return {
    update(next, { fixing, gateway, workshop, sources, inspecting }) {
      snapshot = next;
      fixingId = fixing;
      gatewayId = gateway;
      workshopId = workshop;
      syncInspector(inspecting);
      syncKrampuses(sources);
      syncGifts();
      syncCrew(fixing);
      reroutePatrol();
      if (!patrol) startPatrol();
    },
    /** Po otočení kamery přepočítat polohy. */
    reproject() {
      for (const actor of actors) if (actor !== patrol?.actor || !patrol.anim) place(actor);
      if (patrol?.anim) {
        patrol.dist = walked(patrol);
        walk(patrol);
      }
      if (guide) placeGuide();
    },
    /** Průvodce při prvním spuštění: skřítek u budovy ukáže, kam kliknout. */
    showGuide(deviceId, text) {
      if (guide || !home(deviceId)) return;
      const actor = spawn("elf-idle", offset(deviceId, PLACE.guide), HEIGHT.elf);
      const bubble = div("guide-bubble");
      bubble.textContent = text;
      layer.append(bubble);
      guide = { actor, bubble };
      once(actor, [{ opacity: 0, transform: "translateY(-14px)" }, { opacity: 1, transform: "none" }], 500);
      placeGuide();
    },
    hideGuide() {
      if (!guide) return;
      const { actor, bubble } = guide;
      guide = null;
      remove(actor);
      bubble.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).finished.then(() => bubble.remove());
    },
  };

  function placeGuide() {
    const [px, py] = getView().project([guide.actor.world[0], guide.actor.world[1], 0.12]);
    guide.bubble.style.transform = `translate(${px.toFixed(1)}px, ${(py - HEIGHT.elf * scale - 10).toFixed(1)}px) translate(-50%, -100%)`;
  }
}
