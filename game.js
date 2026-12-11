/*
  SPACE4 CHRISTMAS CARD: GREYBOX PROTOTYPE
  ========================================
  "Move people to where they'll be happy." Space4 is one long side-on cutaway
  of the building. Each room has one need to meet; when it's met, that room's
  fairy lights come on and the camera slides right to the next room.

    1. Doorway       bring the recipient in from the snow to the staff member
    2. Co-working    move the person on a call into the phone booth
    3. Meeting room  get everyone (and their puzzle pieces) into the glass room
    4. Kitchen       feed the hungry, then pair people by shared interest
    5. Workshop      the recipient takes the one empty seat in the circle
    Finale           whole building lit → "Next, you?" → cardComplete()

  Controls: drag a person (mouse or touch), or tap a person and then tap where
  they should go. Free play: anyone can go anywhere and nothing fails.

  Dev aid: add ?debug=1 to the address for "Skip room" and a room jump list.

  All art is placeholder (emoji + CSS boxes). Contract: startGame(stage, cardComplete).
*/

function startGame(stage, cardComplete) {
  "use strict";

  // ---------- Settings ----------
  const CFG = window.CARD || {};
  const params = new URLSearchParams(location.search);
  // shell.js doesn't hand the recipient's name to the game, so read ?to= the same way it does.
  const NAME = (params.get("to") || "").trim().slice(0, 40) || "You";
  const DEBUG = params.get("debug") === "1";
  const EVENTS_URL = (CFG.space4 && CFG.space4.eventsUrl) || "#";
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Timers (all tracked so stopGame can clear them) ----------
  const allTimers = new Set();
  const flowBag = new Set(); // room-to-room flow timers, cleared on debug jumps
  function later(fn, ms, bag) {
    const id = setTimeout(() => { allTimers.delete(id); if (bag) bag.delete(id); fn(); }, ms);
    allTimers.add(id); if (bag) bag.add(id);
    return id;
  }
  function every(fn, ms, bag) {
    const id = setInterval(fn, ms);
    allTimers.add(id); if (bag) bag.add(id);
    return id;
  }
  function clearBag(bag) {
    bag.forEach(id => { clearTimeout(id); clearInterval(id); allTimers.delete(id); });
    bag.clear();
  }

  // ---------- Styles (all classes prefixed s4-) ----------
  const style = document.createElement("style");
  style.textContent = `
    .s4-root { position:absolute; inset:0; overflow:hidden; background:#2b2b33; color:#222;
      font:700 calc(var(--u)*3.2px)/1.2 Nunito, system-ui, sans-serif;
      user-select:none; -webkit-user-select:none; -webkit-tap-highlight-color:transparent; transition:background 1.5s; }
    .s4-root * { box-sizing:border-box; }
    .s4-world { position:absolute; left:0; top:0; width:500%; height:100%; display:flex; transform-origin:0 0;
      transition:transform 1.1s cubic-bezier(.6,0,.3,1); touch-action:none; }
    .s4-noanim, .s4-noanim * { transition:none !important; }
    .s4-panel { position:relative; flex:0 0 20%; height:100%; overflow:hidden; background:#e9e6df;
      border-right:2px solid #a39c8e; }
    .s4-eve { background:#d6c29d; }
    .s4-layer { position:absolute; inset:0; }
    .s4-box { position:absolute; pointer-events:none; } /* props never block grabbing people */

    /* Ceiling + fairy lights */
    .s4-ceiling { position:absolute; left:0; right:0; top:0; height:8%; background:#bdb6a7; border-bottom:3px solid #8f8879; z-index:150; }
    .s4-wire { position:absolute; left:0; right:0; top:55%; height:2px; background:#555; }
    .s4-bulbs { position:absolute; left:0; right:0; top:55%; display:flex; justify-content:space-around; }
    .s4-bulb { width:calc(var(--u)*1.8px); height:calc(var(--u)*2.6px); border-radius:50%; background:#7b7b7b; margin-top:1px; transition:background .4s, box-shadow .4s; }
    .s4-lit .s4-bulb:nth-child(4n+1) { background:#ff5a5a; box-shadow:0 0 calc(var(--u)*2px) #ff5a5a; }
    .s4-lit .s4-bulb:nth-child(4n+2) { background:#ffd84a; box-shadow:0 0 calc(var(--u)*2px) #ffd84a; }
    .s4-lit .s4-bulb:nth-child(4n+3) { background:#5adf7b; box-shadow:0 0 calc(var(--u)*2px) #5adf7b; }
    .s4-lit .s4-bulb:nth-child(4n+4) { background:#62a8ff; box-shadow:0 0 calc(var(--u)*2px) #62a8ff; }

    .s4-floor { position:absolute; left:0; right:0; bottom:0; height:10%; background:#8b6f50; z-index:1; }
    .s4-title { position:absolute; left:3%; top:9.5%; z-index:140; font-size:calc(var(--u)*2.6px);
      background:rgba(255,255,255,.75); padding:2px 6px; border-radius:4px; color:#444; }
    .s4-cap { position:absolute; left:3%; right:3%; bottom:1.5%; z-index:140; text-align:center; color:#fff;
      font-size:calc(var(--u)*3px); text-shadow:0 1px 2px #000; pointer-events:none; }

    /* Windows: the time of day */
    .s4-win { position:absolute; border:4px solid #8a8070; z-index:2; display:grid; place-items:center;
      font-size:calc(var(--u)*5px); transition:background 1s; }
    .s4-sky-dawn { background:linear-gradient(#f6b98f, #d9e7f5); }
    .s4-sky-morning { background:linear-gradient(#8fcbff, #e6f3ff); }
    .s4-sky-late { background:linear-gradient(#6dbcff, #d6eeff); }
    .s4-sky-lunch { background:linear-gradient(#4aa8ff, #bfe3ff); }
    .s4-sky-evening { background:linear-gradient(#141a42, #4b3b6e); }

    /* People */
    .s4-person { position:absolute; width:calc(var(--u)*10px); height:calc(var(--u)*16px);
      transform:translate(-50%,-100%); display:flex; flex-direction:column; align-items:center; justify-content:flex-end;
      cursor:grab; touch-action:none; transition:left .35s ease, top .35s ease, opacity .8s; }
    .s4-fixed { cursor:default; }
    .s4-drag { transition:none !important; cursor:grabbing; z-index:400 !important; }
    .s4-walk { transition:left 1.6s linear, top 1.6s linear, opacity 1.2s !important; }
    .s4-head { font-size:calc(var(--u)*6.4px); line-height:1; pointer-events:none; }
    .s4-body { position:relative; width:75%; height:calc(var(--u)*7px); border-radius:calc(var(--u)*3px) calc(var(--u)*3px) 3px 3px;
      background:var(--c, #7d8fa6); pointer-events:none; }
    .s4-need { position:absolute; top:0; right:calc(var(--u)*-1.5px); width:calc(var(--u)*5.2px); height:calc(var(--u)*5.2px);
      border-radius:50%; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,.35); display:grid; place-items:center;
      font-size:calc(var(--u)*3.2px); line-height:1; pointer-events:none; }
    .s4-lanyard { position:absolute; left:50%; bottom:calc(var(--u)*1px); transform:translateX(-50%); white-space:nowrap;
      background:#fff; border:1px solid #333; border-radius:3px; padding:0 3px; font-size:calc(var(--u)*2.1px); }
    .s4-star { background:#ffd84a; border-color:#a07800; }
    .s4-sel { outline:3px dashed #1e6fd9; outline-offset:2px; border-radius:8px; }
    .s4-glow { animation:s4-glow 1.2s ease-in-out infinite; }
    @keyframes s4-glow { 0%,100% { filter:drop-shadow(0 0 0 #ffc400); } 50% { filter:drop-shadow(0 0 calc(var(--u)*2.2px) #ffc400) drop-shadow(0 0 2px #ffc400); } }
    .s4-bubble { position:absolute; bottom:calc(100% + 4px); left:50%; transform:translateX(-50%);
      width:max-content; max-width:calc(var(--u)*42px); background:#fff; border:2px solid #333; border-radius:10px;
      padding:3px 7px; font-size:calc(var(--u)*2.9px); line-height:1.25; text-align:center; opacity:0; transition:opacity .2s;
      pointer-events:none; z-index:500; }
    .s4-bubble.s4-on { opacity:1; }
    .s4-bl .s4-bubble { left:-20%; transform:none; }
    .s4-br .s4-bubble { left:auto; right:-20%; transform:none; }

    /* Props shared across rooms */
    .s4-chair { position:absolute; width:calc(var(--u)*8px); height:calc(var(--u)*5px); transform:translate(-50%,-100%);
      background:#6d5a48; border-radius:3px 3px 0 0; }
    .s4-label { font-size:calc(var(--u)*2.4px); color:#333; }
    .s4-paper { background:#fffdf5; border:1px solid #999; padding:4px; font-size:calc(var(--u)*2.2px); line-height:1.35; z-index:3; }
    .s4-tag { background:#fff; border:1px solid #333; padding:0 3px; font-size:calc(var(--u)*2.1px); white-space:nowrap; }

    /* Room 1 */
    .s4-flake { position:absolute; top:-4%; width:5px; height:5px; border-radius:50%; background:#fff; animation:s4-fall linear infinite; }
    @keyframes s4-fall { from { top:-4%; } to { top:100%; } }

    /* Room 2 */
    .s4-meter { position:absolute; top:calc(var(--u)*-3px); left:10%; width:80%; height:calc(var(--u)*1.6px); background:#ccc; border:1px solid #555; }
    .s4-meter i { display:block; height:100%; background:#3cb371; transition:width .2s linear; }
    .s4-waves { position:absolute; top:calc(var(--u)*1px); font-size:calc(var(--u)*4px); color:#d33; animation:s4-pulse .6s ease-in-out infinite alternate; pointer-events:none; }
    .s4-waves.s4-r { left:100%; } .s4-waves.s4-l { right:100%; }
    .s4-quiet .s4-waves { display:none; }
    @keyframes s4-pulse { from { transform:scale(.8); opacity:.5; } to { transform:scale(1.2); opacity:1; } }

    /* Room 3 */
    .s4-piece { position:absolute; bottom:calc(var(--u)*3px); left:calc(var(--u)*-2.5px); width:calc(var(--u)*4px); height:calc(var(--u)*4px);
      background:var(--pc); border:2px solid #333; transform:rotate(12deg); }
    .s4-wb { display:grid; grid-template-columns:1fr 1fr; gap:8%; padding:4%; background:#fff; border:3px solid #999; z-index:3; transition:gap .5s; }
    .s4-slot { border:2px dashed #aaa; transition:background .4s; }
    .s4-wb.s4-done { gap:0; border-color:#3cb371; }
    .s4-wb.s4-done .s4-slot { border-style:solid; border-color:#333; }

    /* Room 4 */
    .s4-link { display:flex; justify-content:center; align-items:center; gap:4px; font-size:calc(var(--u)*3.4px);
      opacity:0; transition:opacity .4s; background:#fff; border:2px solid #333; border-radius:12px; z-index:120; }
    .s4-link.s4-on { opacity:1; }

    /* Finale */
    .s4-night { background:#0c1030; }
    .s4-sign { position:absolute; left:0; right:0; top:28%; text-align:center; color:#ffd84a; opacity:0; transition:opacity 1s;
      font:600 calc(var(--u)*7px)/1 Fraunces, Georgia, serif; pointer-events:none; }
    .s4-night .s4-sign { opacity:1; }
    .s4-final { position:absolute; left:0; right:0; top:62%; bottom:0; z-index:900; display:flex; flex-direction:column; align-items:center;
      justify-content:flex-start; gap:12px; padding:8px 24px; text-align:center; color:#fff; opacity:0; transition:opacity .8s; }
    .s4-final.s4-on { opacity:1; }
    .s4-final h2 { margin:0; font:600 calc(var(--u)*8px)/1.1 Fraunces, Georgia, serif; }
    .s4-final a, .s4-final button { font:700 16px Nunito, system-ui, sans-serif; border-radius:999px; padding:12px 20px; cursor:pointer; text-decoration:none; }
    .s4-final a { background:#c41e3a; color:#fff; border:0; }
    .s4-final button { background:none; color:#fff; border:2px solid rgba(255,255,255,.6); }

    /* Debug */
    .s4-debug { position:absolute; right:4px; top:9%; z-index:1000; display:flex; gap:4px; align-items:center;
      background:rgba(0,0,0,.75); color:#fff; padding:4px; border-radius:6px; font:12px system-ui, sans-serif; }
    .s4-debug button, .s4-debug select { font:12px system-ui, sans-serif; padding:3px 6px; }
  `;

  // ---------- DOM helpers ----------
  function div(cls, parent, text) {
    const e = document.createElement("div");
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.append(e);
    return e;
  }
  // A box positioned in % of its room: x, y, width, height.
  function box(cls, parent, x, y, w, h, text) {
    const e = div("s4-box " + (cls || ""), parent, text);
    Object.assign(e.style, { left: x + "%", top: y + "%", width: w + "%", height: h + "%" });
    return e;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const FLOOR_MIN = 78, FLOOR_MAX = 92; // where free-dropped people stand (feet y, % of room)

  // ---------- Build the building ----------
  const root = div("s4-root");
  const world = div("s4-world", root);
  const sign = div("s4-sign", root, "Space4");
  stage.append(style, root);

  function setUnit() {
    const u = Math.min(stage.clientWidth, stage.clientHeight * 0.8) / 100;
    root.style.setProperty("--u", u.toFixed(3));
  }
  setUnit();
  const ro = new ResizeObserver(setUnit);
  ro.observe(stage);

  const SPECS = [
    { title: "1 · Doorway · 8am", sky: "dawn", win: [60, 14, 32, 20], build: buildDoorway,
      caption: "Bring " + NAME + " in from the snow." },
    { title: "2 · Co-working · 10am", sky: "morning", win: [38, 13, 32, 20], build: buildCowork,
      caption: "Someone's too loud. Find them a better spot." },
    { title: "3 · Meeting room · 11am", sky: "late", win: [26, 12, 18, 18], build: buildMeeting,
      caption: "Get everyone into the meeting room." },
    { title: "4 · Kitchen · 1pm", sky: "lunch", win: [44, 13, 50, 16], build: buildKitchen,
      caption: "Feed the hungry, then seat people with someone who shares their interest." },
    { title: "5 · Workshop · 6pm", sky: "evening", win: [6, 13, 30, 20], build: buildWorkshop, eve: true,
      caption: "One seat left…" }
  ];

  const rooms = SPECS.map((spec, i) => {
    const panel = div("s4-panel" + (spec.eve ? " s4-eve" : ""), world);
    const ceiling = div("s4-ceiling", panel);
    div("s4-wire", ceiling);
    const bulbs = div("s4-bulbs", ceiling);
    for (let b = 0; b < 8; b++) div("s4-bulb", bulbs);
    div("s4-floor", panel);
    const [wx, wy, ww, wh] = spec.win;
    box("s4-win s4-sky-" + spec.sky, panel, wx, wy, ww, wh, spec.eve ? "🌙" : "");
    div("s4-title", panel, spec.title);
    div("s4-cap", panel, spec.caption);
    const layer = div("s4-layer", panel);
    return { i, spec, panel, ceiling, layer, people: [], zones: [], bag: new Set(), hooks: {}, solved: false };
  });

  // ---------- Game state ----------
  let cur = 0;           // index of the current room (rooms.length = finale)
  let locked = true;     // input off during transitions
  let selected = null;   // tapped person waiting for a destination
  let drag = null;       // { p, id, sx, sy, moved }
  let lastActivity = performance.now();
  let completed = false;

  // ---------- People ----------
  function setPos(p, x, y) {
    p.x = x; p.y = y;
    p.el.style.left = x + "%";
    p.el.style.top = y + "%";
    p.el.style.zIndex = String(10 + Math.round(y));
    p.el.classList.toggle("s4-bl", x < 22);
    p.el.classList.toggle("s4-br", x > 78);
  }

  function makePerson(room, o) {
    const el = div("s4-person" + (o.fixed ? " s4-fixed" : ""));
    el.style.setProperty("--c", o.color || "#7d8fa6");
    const bubble = div("s4-bubble", el);
    const head = div("s4-head", el, o.face || "🙂");
    const body = div("s4-body", el);
    const needEl = div("s4-need", el, o.need || "");
    if (!o.need) needEl.hidden = true;
    let lanyardEl = null;
    if (o.lanyard) lanyardEl = div("s4-lanyard", body, o.lanyard);
    const p = { el, bubble, head, body, needEl, lanyardEl, room, x: 0, y: 0, zone: null, spot: -1,
      fixed: !!o.fixed, locked: false, data: o.data || {} };
    el._p = p;
    room.layer.append(el);
    room.people.push(p);
    setPos(p, o.x != null ? o.x : 50, o.y != null ? o.y : 90);
    if (o.zone) put(p, o.zone);
    return p;
  }
  const setFace = (p, f) => { p.head.textContent = f; };
  function setNeed(p, n) { p.needEl.textContent = n || ""; p.needEl.hidden = !n; }

  function say(p, text, ms) {
    p.bubble.textContent = text;
    p.bubble.classList.add("s4-on");
    if (p._sayT) { clearTimeout(p._sayT); allTimers.delete(p._sayT); p.room.bag.delete(p._sayT); }
    p._sayT = later(() => p.bubble.classList.remove("s4-on"), ms || 1700, p.room.bag);
  }

  // ---------- Zones ----------
  // A zone is a drop area (rect in room %) with snap spots. cap = how many fit.
  // swap: dropping onto a full one-spot zone swaps the two people.
  function makeZone(room, o) {
    const z = Object.assign({ cap: o.spots.length, swap: false }, o);
    room.zones.push(z);
    if (o.chair) o.spots.forEach(([sx, sy]) => {
      const c = div("s4-chair", room.layer);
      c.style.left = sx + "%"; c.style.top = sy + "%"; c.style.zIndex = String(9 + Math.round(sy));
    });
    return z;
  }
  const zoneById = (room, id) => room.zones.find(z => z.id === id);
  const zoneAt = (room, x, y) => room.zones.find(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
  const occupants = (room, z) => room.people.filter(p => p.zone === z);
  function freeSpot(room, z) {
    const used = occupants(room, z).map(p => p.spot);
    if (used.length >= z.cap) return -1;
    for (let s = 0; s < z.spots.length; s++) if (!used.includes(s)) return s;
    return -1;
  }
  // Put someone straight into a zone (setup / auto-solve): no reactions.
  function put(p, zid) {
    const z = zoneById(p.room, zid);
    const s = freeSpot(p.room, z);
    if (s < 0) return false;
    p.zone = z; p.spot = s;
    setPos(p, z.spots[s][0], z.spots[s][1]);
    return true;
  }

  // ---------- Moving people (the core rule) ----------
  function afterMove(p, z) {
    const h = p.room.hooks;
    if (h.onMove) h.onMove(p, z);
    checkSolved(p.room);
  }

  function dropAt(p, x, y) {
    const room = p.room;
    const z = zoneAt(room, x, y);
    if (z) return dropInZone(p, z, x);
    p.zone = null; p.spot = -1;
    setPos(p, clamp(x, 6, 94), clamp(y, FLOOR_MIN, FLOOR_MAX));
    afterMove(p, null);
  }

  function dropInZone(p, z, x) {
    const room = p.room;
    if (p.zone === z) { setPos(p, z.spots[p.spot][0], z.spots[p.spot][1]); return; }
    const s = freeSpot(room, z);
    if (s >= 0) {
      p.zone = z; p.spot = s;
      setPos(p, z.spots[s][0], z.spots[s][1]);
      return afterMove(p, z);
    }
    const other = occupants(room, z)[0];
    if (z.swap && other && !other.fixed && !other.locked) {
      const fromZ = p.zone, fromS = p.spot, fx = p.x, fy = p.y, toS = other.spot;
      other.zone = fromZ; other.spot = fromS;
      if (fromZ) setPos(other, fromZ.spots[fromS][0], fromZ.spots[fromS][1]);
      else setPos(other, fx, clamp(fy, FLOOR_MIN, FLOOR_MAX));
      p.zone = z; p.spot = toS;
      setPos(p, z.spots[toS][0], z.spots[toS][1]);
      if (room.hooks.onMove) room.hooks.onMove(other, fromZ);
      return afterMove(p, z);
    }
    // Full: stand beside it instead and get a reaction.
    p.zone = null; p.spot = -1;
    setPos(p, clamp(x + (x > 50 ? -10 : 10), 6, 94), 90);
    if (room.hooks.onBlocked) room.hooks.onBlocked(p, z, other);
    else if (other) say(other, "That seat's taken!");
    checkSolved(room);
  }

  // ---------- Room flow ----------
  function makeCtx(room) {
    return {
      name: NAME,
      layer: room.layer,
      div: (cls, parent, text) => div(cls, parent || room.layer, text),
      box: (cls, x, y, w, h, text, parent) => box(cls, parent || room.layer, x, y, w, h, text),
      person: o => makePerson(room, o),
      zone: o => makeZone(room, o),
      zoneById: id => zoneById(room, id),
      put, say, setPos, setFace, setNeed,
      dropInto: (p, zid) => { const z = zoneById(room, zid); dropInZone(p, z, z.spots[0][0]); },
      later: (fn, ms) => later(fn, ms, room.bag),
      every: (fn, ms) => every(fn, ms, room.bag),
      check: () => checkSolved(room)
    };
  }

  function rebuild(room) {
    clearBag(room.bag);
    room.layer.innerHTML = "";
    room.people = []; room.zones = [];
    room.hooks = room.spec.build(makeCtx(room)) || {};
  }

  function light(i, on) { rooms[i].ceiling.classList.toggle("s4-lit", on); }

  function camera(i) { world.style.transform = "translateX(" + (-i * 20) + "%)"; }

  function enter(room) {
    locked = false;
    lastActivity = performance.now();
    if (room.hooks.onEnter) room.hooks.onEnter();
  }

  function checkSolved(room) {
    if (room.solved || room.i !== cur || !room.hooks.isSolved || !room.hooks.isSolved()) return;
    solve(room);
  }

  function solve(room) {
    room.solved = true;
    locked = true;
    deselect(); clearGlow();
    light(room.i, true);
    const d = room.hooks.onSolved ? room.hooks.onSolved() : null;
    later(advance, d != null ? d : 1200, flowBag);
  }

  function advance() {
    cur++;
    syncDebug();
    if (cur >= rooms.length) return finale();
    camera(cur);
    later(() => enter(rooms[cur]), reduceMotion ? 50 : 1150, flowBag);
  }

  // ---------- Finale ----------
  let finalEl = null;
  function finale() {
    locked = true;
    rooms.forEach(r => light(r.i, true));
    root.classList.add("s4-night");
    // Pull back: the whole 5-room strip scaled to the stage width, centred vertically.
    world.style.transform = "translateY(40%) scale(0.2)";
    later(showFinalScreen, 2800, flowBag);
  }
  function showFinalScreen() {
    finalEl = div("s4-final", root);
    const h = document.createElement("h2"); h.textContent = "Next, you?"; finalEl.append(h);
    const a = document.createElement("a");
    a.href = EVENTS_URL; a.target = "_blank"; a.rel = "noopener";
    a.textContent = "Come and join us at an event";
    a.addEventListener("click", done);
    const b = document.createElement("button");
    b.type = "button"; b.textContent = "Finish card";
    b.addEventListener("click", done);
    finalEl.append(a, b);
    later(() => finalEl && finalEl.classList.add("s4-on"), 30, flowBag);
  }
  function done() {
    if (completed) return;
    completed = true;
    cardComplete();
  }

  // ---------- Input: drag, or tap-then-tap ----------
  function toPct(e, room) {
    const r = room.panel.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 };
  }
  function select(p) { deselect(); selected = p; p.el.classList.add("s4-sel"); }
  function deselect() { if (selected) selected.el.classList.remove("s4-sel"); selected = null; }
  function clearGlow() { world.querySelectorAll(".s4-glow").forEach(e => e.classList.remove("s4-glow")); }
  function activity() { lastActivity = performance.now(); clearGlow(); }

  world.addEventListener("pointerdown", e => {
    activity();
    if (locked || drag) return;
    const room = rooms[cur];
    if (!room) return;
    const pel = e.target.closest(".s4-person");
    if (pel && pel._p.room === room) {
      const p = pel._p;
      e.preventDefault();
      if (p.fixed) { if (room.hooks.onPoke) room.hooks.onPoke(p); return; }
      if (p.locked) return;
      drag = { p, id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false };
      try { pel.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      return;
    }
    // Tap on the room with someone selected: send them there.
    if (selected && e.target.closest(".s4-panel") === room.panel) {
      const p = selected; deselect();
      const { x, y } = toPct(e, room);
      dropAt(p, x, y);
    }
  });

  world.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) {
      drag.moved = true; deselect();
      drag.p.el.classList.add("s4-drag");
    }
    if (drag.moved) {
      const { x, y } = toPct(e, drag.p.room);
      // While dragging, the pointer holds the person's middle, not their feet.
      drag.p.el.style.left = x + "%";
      drag.p.el.style.top = (y + 8) + "%";
    }
  });

  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    d.p.el.classList.remove("s4-drag");
    activity();
    if (d.moved) {
      if (cancelled || locked) { setPos(d.p, d.p.x, d.p.y); return; }
      const { x, y } = toPct(e, d.p.room);
      dropAt(d.p, x, y + 8);
    } else if (!locked) {
      if (selected === d.p) deselect(); else select(d.p);
    }
  }
  world.addEventListener("pointerup", e => endDrag(e, false));
  world.addEventListener("pointercancel", e => endDrag(e, true));

  // Idle hint: after ~5s of nothing, glow the person who needs moving.
  every(() => {
    if (locked || drag || performance.now() - lastActivity < 5000) return;
    const room = rooms[cur];
    const t = room && room.hooks.hintTarget && room.hooks.hintTarget();
    if (t && !t.el.classList.contains("s4-glow")) { clearGlow(); t.el.classList.add("s4-glow"); }
  }, 500);

  // =====================================================================
  //  ROOMS
  //  Each build(ctx) draws its room and returns hooks:
  //  onEnter, onMove(p, zone), onBlocked(p, zone, occupant), onPoke(p),
  //  isSolved(), onSolved() → ms before moving on, hintTarget(), autoSolve()
  // =====================================================================

  // ----- 1. Doorway: bring the recipient in from the snow -----
  function buildDoorway(c) {
    // Outside: sky, snow, snowy ground
    const outside = c.box("s4-sky-dawn", 0, 8, 42, 82);
    outside.style.zIndex = "2";
    c.box("", 0, 90, 42, 10).style.cssText += "background:#f4f7fb;z-index:3;";
    const flakes = reduceMotion ? 0 : 26;
    for (let k = 0; k < flakes; k++) {
      const f = c.div("s4-flake", outside);
      f.style.left = (Math.random() * 100) + "%";
      f.style.animationDuration = (3 + Math.random() * 3).toFixed(2) + "s";
      f.style.animationDelay = (-Math.random() * 6).toFixed(2) + "s";
    }
    // Wall, door and sign
    c.box("", 42, 8, 4, 38).style.background = "#8d7f6a";
    const door = c.box("", 46, 48, 7, 42);
    door.style.cssText += "background:#6b4a2b;border:2px solid #3d2a18;z-index:4;";
    const s = c.box("s4-tag", 44, 40, 14, 5, "SPACE4");
    s.style.cssText += "display:grid;place-items:center;z-index:5;";

    const staff = c.person({ x: 76, y: 89, face: "🧑‍💼", color: "#3b7d5a", lanyard: "Staff", fixed: true });
    const sam = c.person({ x: 18, y: 89, face: "😊", color: "#c0392b", need: "🤝", lanyard: "Visitor" });
    c.zone({ id: "inside", x: 46, y: 30, w: 54, h: 70, spots: [[63, 89]] });

    return {
      onMove(p, z) {
        if (p !== sam || z) return;
        if (p.x < 44) c.say(sam, "🥶 Brr!");
      },
      onPoke(p) { c.say(p, "Come on in, it's warm!"); },
      isSolved: () => sam.zone && sam.zone.id === "inside",
      onSolved() {
        sam.locked = true;
        c.say(staff, "Welcome, " + NAME + "! See you at the workshop tonight.", 3200);
        c.later(() => {
          sam.el.classList.add("s4-walk");
          c.setPos(sam, 110, 89);
          sam.el.style.opacity = "0";
        }, 1700);
        return 3600;
      },
      hintTarget: () => sam,
      autoSolve: () => c.dropInto(sam, "inside")
    };
  }

  // ----- 2. Co-working table: the caller goes to the phone booth -----
  function buildCowork(c) {
    // Coat rack with the recipient's name on the coat
    c.box("", 8, 16, 1.5, 54).style.background = "#5a4a3a";
    const coat = c.box("", 2, 18, 16, 16, "🧥");
    coat.style.cssText += "font-size:calc(var(--u)*9px);text-align:center;z-index:3;";
    const tag = c.box("s4-tag", 3, 35, 18, 4.5, NAME);
    tag.style.cssText += "width:auto;z-index:4;overflow:hidden;text-overflow:ellipsis;max-width:22%;";

    // Phone booth
    const booth = c.box("", 72, 42, 26, 48);
    booth.style.cssText += "border:3px solid #555;border-bottom:0;background:rgba(120,140,170,.25);z-index:3;";
    const bl = c.div("s4-label", booth, "🔇 Phone booth"); bl.style.cssText = "text-align:center;padding-top:4px;font-size:calc(var(--u)*2.3px);";
    c.zone({ id: "booth", x: 70, y: 38, w: 30, h: 56, spots: [[85, 89]], cap: 1 });

    // Table with 3 seats behind it and 3 in front
    const xs = [18, 36, 54];
    xs.forEach((x, k) => c.zone({ id: "back" + k, x: x - 8.5, y: 62, w: 17, h: 18, spots: [[x, 79]], cap: 1, swap: true, chair: true }));
    xs.forEach((x, k) => c.zone({ id: "front" + k, x: x - 8.5, y: 81, w: 17, h: 17, spots: [[x, 91]], cap: 1, swap: true, chair: true }));
    const table = c.box("", 7, 72, 58, 5);
    table.style.cssText += "background:#a77c52;border:2px solid #6d4f31;z-index:95;";

    function worker(zone, color) {
      const p = c.person({ face: "😐", color, need: "🎧", zone });
      const m = c.div("s4-meter", p.body);
      p.data.bar = document.createElement("i");
      m.append(p.data.bar);
      p.data.focus = 70;
      return p;
    }
    const w1 = worker("back0", "#6c8ebf");
    const w2 = worker("front2", "#b0807a");
    const caller = c.person({ face: "😃", color: "#d08b2c", need: "📞", zone: "back1" });
    c.div("s4-waves s4-r", caller.el, ")))");
    c.div("s4-waves s4-l", caller.el, "(((");
    const inBooth = () => caller.zone && caller.zone.id === "booth";

    function tick() {
      [w1, w2].forEach(w => {
        w.data.focus = clamp(w.data.focus + (inBooth() ? 5 : -0.8), 8, 100);
        w.data.bar.style.width = w.data.focus + "%";
        w.data.bar.style.background = w.data.focus < 40 ? "#d9534f" : "#3cb371";
        c.setFace(w, w.data.focus > 85 ? "😊" : w.data.focus > 40 ? "😐" : "😣");
      });
    }
    tick();

    return {
      onEnter() { c.every(tick, 200); },
      onMove(p, z) {
        if (p === caller) {
          caller.el.classList.toggle("s4-quiet", inBooth());
          if (inBooth()) c.say(caller, "Ahh, I can hear now 📞");
          else c.say(caller, z ? "CAN YOU HEAR ME?!" : "SORRY, BAD SIGNAL!");
        } else if (z && z.id === "booth") {
          c.say(p, "Cosy in here… too cosy 😅");
        } else if (!inBooth()) {
          c.say(p, "Still can't focus 😩");
        }
      },
      onBlocked(p) { c.say(p, "Occupied! 🚪"); },
      isSolved: inBooth,
      onSolved() {
        c.later(() => { c.say(w1, "Peace! 😌"); c.say(w2, "Finally 🙏"); }, 900);
        return 2200;
      },
      hintTarget: () => caller,
      autoSolve() {
        const occ = c.zoneById("booth");
        // If someone else is in the booth, step them out first.
        const other = caller.room.people.find(p => p.zone === occ && p !== caller);
        if (other) { other.zone = null; other.spot = -1; c.setPos(other, 66, 90); }
        c.dropInto(caller, "booth");
      }
    };
  }

  // ----- 3. Glass meeting room: everyone in, puzzle pieces snap together -----
  function buildMeeting(c) {
    // Sign-up sheet with the recipient's name
    const sheet = c.box("s4-paper", 4, 32, 22, 26);
    c.div("", sheet, "Workshop sign-up ✏️").style.fontWeight = "800";
    ["1. Priya", "2. Tom", "3. Ade", "4. " + NAME].forEach(t => {
      const l = c.div("", sheet, t);
      l.style.cssText = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
    });

    // Glass room with a whiteboard of 4 puzzle slots
    const glass = c.box("", 46, 26, 52, 64);
    glass.style.cssText += "border:3px solid rgba(90,150,210,.9);border-bottom:0;background:rgba(170,210,250,.28);z-index:2;";
    const gl = c.div("s4-label", glass, "Meeting room"); gl.style.cssText = "text-align:center;padding-top:3px;font-size:calc(var(--u)*2.3px);";
    const wb = c.box("s4-wb", 56, 33, 32, 22);
    const COLS = ["#e74c3c", "#3498db", "#2ecc71", "#f1c40f"];
    const slots = COLS.map(() => c.div("s4-slot", wb));
    c.zone({ id: "room", x: 46, y: 26, w: 52, h: 70, spots: [[53, 89], [65, 89], [77, 89], [89, 89]] });

    const START = [[8, 84], [19, 91], [30, 82], [40, 90]];
    const FACES = ["🙂", "🧐", "😀", "🤓"];
    const BODY = ["#8e6fb5", "#5b9aa0", "#c9785d", "#6f8f4e"];
    const LINES = ["Here! 🙋", "Got my bit 🧩", "Sorry I'm late!", "Ooh, ideas 💡"];
    const people = START.map(([x, y], k) => {
      const p = c.person({ x, y, face: FACES[k], color: BODY[k], need: "🤝", data: { k } });
      p.data.piece = c.div("s4-piece", p.el);
      p.data.piece.style.setProperty("--pc", COLS[k]);
      return p;
    });
    const inRoom = p => p.zone && p.zone.id === "room";

    return {
      onMove(p, z) {
        const k = p.data.k;
        const yes = z && z.id === "room";
        p.data.piece.hidden = yes;
        slots[k].style.background = yes ? COLS[k] : "";
        if (people.every(inRoom)) return;
        c.say(p, yes ? LINES[k] : "Is the meeting in there? 🤷");
      },
      isSolved: () => people.every(inRoom),
      onSolved() {
        wb.classList.add("s4-done");
        people.forEach(p => c.setFace(p, "😄"));
        c.say(people[1], "✨ It all fits!", 1800);
        return 2000;
      },
      hintTarget: () => people.find(p => !inRoom(p)),
      autoSolve() { people.filter(p => !inRoom(p)).forEach(p => c.dropInto(p, "room")); }
    };
  }

  // ----- 4. Kitchen + dining table: feed the hungry, pair by interest -----
  function buildKitchen(c) {
    // Kitchen counter, mince pies, and a mug with the recipient's name
    const counter = c.box("", 2, 62, 34, 28);
    counter.style.cssText += "background:#cfd6da;border:2px solid #8b9599;z-index:3;";
    const kl = c.div("s4-label", counter, "Kitchen 🍽️"); kl.style.cssText = "text-align:center;padding-top:3px;";
    const tray = c.box("", 4, 55, 18, 7, "🥧🥧🥧"); tray.style.cssText += "font-size:calc(var(--u)*4px);z-index:4;";
    const mug = c.box("", 24, 54, 10, 8, "☕"); mug.style.cssText += "font-size:calc(var(--u)*4.5px);text-align:center;z-index:4;";
    const mt = c.box("s4-tag", 22, 50, 14, 4, NAME); mt.style.cssText += "width:auto;max-width:16%;overflow:hidden;text-overflow:ellipsis;z-index:5;";
    c.zone({ id: "kitchen", x: 0, y: 40, w: 38, h: 58, spots: [[11, 90], [27, 90]] });

    // Table: two pairs of seats (A and B), seats behind the table
    const SEATS = { A1: 49, A2: 62, B1: 78, B2: 91 };
    Object.keys(SEATS).forEach(id => c.zone({ id, x: SEATS[id] - 6.5, y: 62, w: 13, h: 30, spots: [[SEATS[id], 80]], cap: 1, swap: true, chair: true }));
    const table = c.box("", 42, 73, 56, 5);
    table.style.cssText += "background:#a77c52;border:2px solid #6d4f31;z-index:95;";
    c.box("", 69.5, 73, 1, 5).style.cssText += "background:#6d4f31;z-index:96;";
    const links = { A: c.box("s4-link", 46, 46, 20, 7), B: c.box("s4-link", 75, 46, 20, 7) };

    // H = hungry (interest shown after eating). Start seated in the wrong pairs.
    const h1 = c.person({ face: "😫", color: "#a0522d", need: "🍜", zone: "A1", data: { hungry: true, interest: "💬" } });
    const x = c.person({ face: "🙂", color: "#4f7cac", need: "💡", zone: "A2", data: { interest: "💡" } });
    const y = c.person({ face: "🙂", color: "#9b59b6", need: "💬", zone: "B1", data: { interest: "💬" } });
    const h2 = c.person({ face: "😫", color: "#2e8b57", need: "🍜", zone: "B2", data: { hungry: true, interest: "💡" } });
    const all = [h1, x, y, h2];

    const seated = id => all.find(p => p.zone && p.zone.id === id);
    function pairState(pair) {
      const a = seated(pair + "1"), b = seated(pair + "2");
      if (!a || !b) return "open";
      if (a.data.hungry || b.data.hungry) return "hungry";
      return a.data.interest === b.data.interest ? "match" : "mismatch";
    }
    function updateLinks() {
      ["A", "B"].forEach(pair => {
        const st = pairState(pair);
        links[pair].classList.toggle("s4-on", st === "match");
        if (st === "match") {
          const i = seated(pair + "1").data.interest;
          links[pair].textContent = i + " ⟷ " + i;
          c.setFace(seated(pair + "1"), "😄"); c.setFace(seated(pair + "2"), "😄");
        }
      });
    }
    function feed(p) {
      if (!p.data.hungry) return;
      p.data.hungry = false;
      c.setNeed(p, p.data.interest);
      c.setFace(p, "😋");
      const pie = c.div("", p.body, "🥧");
      pie.style.cssText = "position:absolute;left:-40%;top:10%;font-size:calc(var(--u)*3.4px);";
    }

    return {
      onMove(p, z) {
        const id = z ? z.id : null;
        if (id === "kitchen") {
          if (p.data.hungry) {
            c.say(p, "Mince pie! 😋");
            c.later(() => { feed(p); updateLinks(); c.check(); }, 500);
          } else c.say(p, "Just browsing 👀");
        } else if (id) {
          updateLinks();
          const pair = id[0];
          const st = pairState(pair);
          if (p.data.hungry) c.say(p, "Can't chat… need pie 🥧");
          else if (st === "mismatch") c.say(p, "Um… so… 😬");
          else if (st === "match") c.say(p, "Ooh, same! 🙌");
        } else {
          updateLinks();
          c.say(p, p.data.hungry ? "So hungry… 🍜" : "Where do I sit?");
        }
      },
      isSolved: () => all.every(p => !p.data.hungry) && pairState("A") === "match" && pairState("B") === "match",
      onSolved() { return 2000; },
      hintTarget() {
        return all.find(p => p.data.hungry) ||
          all.find(p => !p.zone || !["A1", "A2", "B1", "B2"].includes(p.zone.id)) ||
          all.find(p => pairState(p.zone.id[0]) !== "match");
      },
      autoSolve() {
        all.forEach(p => { if (p.data.hungry) feed(p); p.zone = null; p.spot = -1; });
        c.put(h2, "A1"); c.put(x, "A2"); c.put(y, "B1"); c.put(h1, "B2");
        updateLinks(); c.check();
      }
    };
  }

  // ----- 5. Workshop (evening): the recipient takes the last seat -----
  function buildWorkshop(c) {
    const banner = c.box("s4-paper", 46, 14, 46, 8, "✨ Workshop tonight ✨");
    banner.style.cssText += "display:grid;place-items:center;font-size:calc(var(--u)*2.8px);";
    const rug = c.box("", 8, 74, 86, 18);
    rug.style.cssText += "border-radius:50%;background:#b5523b;opacity:.55;z-index:2;";
    const lamp = c.box("", 92, 40, 6, 50); lamp.style.cssText += "border-left:3px solid #444;";
    c.box("", 89, 36, 10, 6, "💡").style.cssText += "font-size:calc(var(--u)*4px);";

    // Six seats in a ring seen from the side (back row higher); the front-left one (k=1) is empty.
    const RING = [[66, 91], [36, 91], [16, 84], [36, 77], [66, 77], [86, 84]];
    const ANG = RING;
    RING.forEach(([sx, sy], k) =>
      c.zone({ id: "seat" + k, x: sx - 10, y: sy - 16, w: 20, h: 24, spots: [[sx, sy]], cap: 1, chair: true }));
    const COLORS = ["#4f7cac", null, "#9b59b6", "#2e8b57", "#d08b2c", "#a0522d"];
    const FACES = ["🙂", null, "😀", "🧑‍🏫", "😊", "🤓"];
    const crowd = [];
    ANG.forEach((a, k) => { if (k !== 1) crowd.push(c.person({ face: FACES[k], color: COLORS[k], need: "💡", zone: "seat" + k })); });

    const sam = c.person({ x: -12, y: 90, face: "😊", color: "#c0392b", need: "💡", lanyard: "Visitor" });
    const seatedSam = () => sam.zone && sam.zone.id.indexOf("seat") === 0;

    return {
      onEnter() {
        sam.el.classList.add("s4-walk");
        c.later(() => c.setPos(sam, 9, 90), 50);
        c.later(() => { sam.el.classList.remove("s4-walk"); c.say(sam, "Hi! Is this the workshop?"); }, 1800);
      },
      onMove(p, z) {
        if (p === sam && !z) c.say(sam, "Where do I go? 🤔");
        else if (p !== sam && !z) c.say(p, "Stretching my legs 🦵");
      },
      onBlocked(p, z, other) {
        if (other) c.say(other, "This seat's taken!");
        if (p === sam) c.setFace(sam, "😅");
      },
      isSolved: seatedSam,
      onSolved() {
        sam.lanyardEl.textContent = "★ " + NAME;
        sam.lanyardEl.classList.add("s4-star");
        c.setFace(sam, "🥰");
        crowd.forEach((p, k) => c.later(() => { c.setFace(p, "😄"); c.say(p, "👋", 1800); }, 150 * k));
        return 2800;
      },
      hintTarget: () => sam,
      autoSolve: () => c.dropInto(sam, "seat1")
    };
  }

  // ---------- Debug: ?debug=1 ----------
  let debugSelect = null;
  function syncDebug() { if (debugSelect) debugSelect.value = String(cur); }
  function jumpTo(i) {
    clearBag(flowBag);
    deselect(); clearGlow(); drag = null;
    if (finalEl) { finalEl.remove(); finalEl = null; }
    root.classList.remove("s4-night");
    rooms.forEach(r => { rebuild(r); r.solved = r.i < i; light(r.i, r.solved); });
    cur = i;
    world.classList.add("s4-noanim");
    camera(Math.min(i, rooms.length - 1));
    void world.offsetWidth; // apply without animating
    world.classList.remove("s4-noanim");
    syncDebug();
    if (i >= rooms.length) finale(); else enter(rooms[i]);
  }
  if (DEBUG) {
    const bar = div("s4-debug", root);
    div("", bar, "debug");
    const skip = document.createElement("button");
    skip.type = "button"; skip.textContent = "Skip room ▶";
    skip.addEventListener("click", () => {
      const room = rooms[cur];
      if (!room || room.solved || locked) return;
      if (room.hooks.autoSolve) room.hooks.autoSolve();
      if (!room.solved) solve(room);
    });
    debugSelect = document.createElement("select");
    SPECS.map(s => s.title).concat(["Finale"]).forEach((t, k) => {
      const o = document.createElement("option"); o.value = String(k); o.textContent = t; debugSelect.append(o);
    });
    debugSelect.addEventListener("change", () => jumpTo(Number(debugSelect.value)));
    bar.append(skip, debugSelect);
    // Keep debug clicks from counting as game taps.
    bar.addEventListener("pointerdown", e => e.stopPropagation());
  }

  // ---------- Go ----------
  rooms.forEach(rebuild);
  camera(0);
  enter(rooms[0]);

  return function stopGame() {
    allTimers.forEach(id => { clearTimeout(id); clearInterval(id); });
    allTimers.clear();
    ro.disconnect();
  };
}
