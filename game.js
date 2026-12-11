/*
  SPACE4 CHRISTMAS CARD
  =====================
  "Move people to where they'll be happy." Space4 is drawn as a row of top-down
  (2.5D) floor plans. Each room has one need to meet; when it's met, that
  room's fairy lights come on and the camera slides right to the next room.

    1. Doorway       bring the recipient in from the snow to the staff member
    2. Co-working    move the person on a call into the phone booth
    3. Meeting room  get everyone (and their puzzle pieces) into the glass room
    4. Kitchen       feed the hungry, then pair people by shared interest
    5. Workshop      the recipient takes the one empty seat in the circle
    Finale           whole building lit → "Next, you?" → cardComplete()

  Controls: drag a person (mouse or touch), or tap a person and then tap where
  they should go. Free play: anyone can go anywhere and nothing fails.

  Dev aid: add ?debug=1 to the address for "Skip room" and a room jump list.

  ART: everything is drawn in code as placeholder SVG/CSS. To use hand-drawn or
  generated art, put images in assets/ and fill in the ART settings below.
  See assets/README.md.

  Contract: startGame(stage, cardComplete).
*/

function startGame(stage, cardComplete) {
  "use strict";

  // =====================================================================
  //  ART — swap placeholders for real drawings here
  // =====================================================================
  const ART = {
    // A full top-down drawing of each room (furniture included, no people).
    // When set, the placeholder furniture for that room is hidden.
    // Draw it at the card's shape: portrait, about 4:5 (e.g. 1040 × 1320 px).
    rooms: {
      doorway: "",   // e.g. "assets/rooms/doorway.png"
      cowork: "",
      meeting: "",
      kitchen: "",
      workshop: ""
    },
    // A drawing of each character, seen from slightly above, feet at the
    // bottom centre, transparent background (e.g. 400 × 480 px PNG).
    // Either one image, or one per mood: { calm, happy, sad, loud, wow }.
    people: {
      // staff: "assets/people/staff.png",
      // samCold: "assets/people/visitor-cold.png",
      // sam: { calm: "assets/people/visitor.png", happy: "assets/people/visitor-happy.png" },
    }
  };

  // The cast. Placeholder look = a shape, a colour and one or two signature
  // traits. Match the traits to real Space4 staff and members.
  // Shapes: circle, square, triangle, pill.
  // Traits: glasses, headphones, santa, beanie, bow, cap, bun, scarf.
  const CAST = {
    staff:  { shape: "pill",     color: "#62a37b", traits: ["santa"] },
    samCold:{ shape: "circle",   color: "#7fa6d4", traits: ["scarf"] },  // the visitor outside in the snow
    sam:    { shape: "circle",   color: "#e46b5e", traits: [] },         // the visitor once they're inside
    quiet1: { shape: "square",   color: "#7f9fd6", traits: ["headphones"] },
    quiet2: { shape: "triangle", color: "#d88fb0", traits: ["glasses"] },
    caller: { shape: "pill",     color: "#eca643", traits: ["cap"] },
    team1:  { shape: "circle",   color: "#9b84c9", traits: ["bun"] },
    team2:  { shape: "square",   color: "#5fb3ad", traits: ["beanie"] },
    team3:  { shape: "triangle", color: "#c98a62", traits: ["bow"] },
    team4:  { shape: "pill",     color: "#8fb35f", traits: ["glasses"] }
  };

  // ---------- Settings ----------
  const CFG = window.CARD || {};
  const params = new URLSearchParams(location.search);
  // shell.js doesn't hand the recipient's name to the game, so read ?to= the same way it does.
  const GIVEN = (params.get("to") || "").trim().slice(0, 40);
  const NAME = GIVEN || "You";                 // used on name tags
  const GREET = GIVEN ? ", " + GIVEN : "";     // "Welcome, Sam!" or just "Welcome!"
  const DEBUG = params.get("debug") === "1";
  const EVENTS_URL = (CFG.space4 && CFG.space4.eventsUrl) || "#";
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const INK = "#3a2b25";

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
    .s4-root { position:absolute; inset:0; overflow:hidden; background:#2b2b33; color:${INK};
      font:800 calc(var(--u)*3.2px)/1.2 Nunito, system-ui, sans-serif;
      user-select:none; -webkit-user-select:none; -webkit-tap-highlight-color:transparent; transition:background 1.5s; }
    .s4-root * { box-sizing:border-box; }
    /* warm sepia wash over everything */
    .s4-root::after { content:""; position:absolute; inset:0; background:#f2dcb0; mix-blend-mode:multiply; opacity:.2;
      pointer-events:none; z-index:850; }
    .s4-world { position:absolute; left:0; top:0; width:500%; height:100%; display:flex; transform-origin:0 0;
      transition:transform 1.1s cubic-bezier(.6,0,.3,1); touch-action:none; }
    .s4-noanim, .s4-noanim * { transition:none !important; }

    /* Floor plan */
    .s4-panel { position:relative; flex:0 0 20%; height:100%; overflow:hidden; background-color:#efe2cb;
      background-image:repeating-linear-gradient(0deg, transparent 0 calc(var(--u)*7px), rgba(140,100,55,.13) calc(var(--u)*7px) calc(var(--u)*7.4px));
      background-size:cover; background-position:center; }
    .s4-has-art { background-image:var(--art) !important; }
    .s4-has-art .s4-furn { display:none !important; }
    .s4-eve::before { content:""; position:absolute; inset:0; z-index:6; pointer-events:none;
      background:radial-gradient(circle at 12% 30%, rgba(255,214,140,.45), transparent 22%),
                 radial-gradient(circle at 90% 82%, rgba(255,214,140,.4), transparent 22%), rgba(48,52,110,.32);
      mix-blend-mode:multiply; }
    .s4-layer { position:absolute; inset:0; }
    .s4-box { position:absolute; pointer-events:none; } /* props never block grabbing people */
    .s4-box svg { width:100%; height:100%; display:block; overflow:visible; }

    /* Walls: a dark cap with a lighter face, the 2.5D look */
    .s4-wall { position:absolute; left:0; right:0; top:0; height:14%; background:#dccbb0; z-index:4;
      border-top:calc(var(--u)*1.8px) solid #8a7660; box-shadow:0 calc(var(--u)*.8px) 0 rgba(90,60,30,.15); }
    .s4-side { position:absolute; right:0; width:calc(var(--u)*1.8px); background:#8a7660; z-index:4; }
    .s4-hwall { position:absolute; background:#8a7660; z-index:4; box-shadow:0 calc(var(--u)*1.1px) 0 #c3b092; }
    .s4-wires { position:absolute; left:0; right:0; top:6%; height:30%; pointer-events:none; }
    .s4-bulbs { position:absolute; left:0; right:0; top:18%; display:flex; justify-content:space-around; }
    .s4-bulb { width:calc(var(--u)*1.7px); height:calc(var(--u)*2.4px); border-radius:50%; background:#8a8278; transition:background .4s, box-shadow .4s; }
    .s4-lit .s4-bulb:nth-child(4n+1) { background:#ff5a5a; box-shadow:0 0 calc(var(--u)*2px) #ff5a5a; }
    .s4-lit .s4-bulb:nth-child(4n+2) { background:#ffd84a; box-shadow:0 0 calc(var(--u)*2px) #ffd84a; }
    .s4-lit .s4-bulb:nth-child(4n+3) { background:#5adf7b; box-shadow:0 0 calc(var(--u)*2px) #5adf7b; }
    .s4-lit .s4-bulb:nth-child(4n+4) { background:#62a8ff; box-shadow:0 0 calc(var(--u)*2px) #62a8ff; }

    .s4-win { position:absolute; top:34%; height:52%; border:calc(var(--u)*.7px) solid #8a7660; border-radius:3px; transition:background 1s; }
    .s4-sky-dawn { background:linear-gradient(#f6b98f, #d9e7f5); }
    .s4-sky-morning { background:linear-gradient(#8fcbff, #e6f3ff); }
    .s4-sky-late { background:linear-gradient(#6dbcff, #d6eeff); }
    .s4-sky-lunch { background:linear-gradient(#4aa8ff, #bfe3ff); }
    .s4-sky-evening { background:linear-gradient(#141a42, #4b3b6e); }

    .s4-cap { position:absolute; left:5%; right:5%; bottom:1.6%; z-index:140; text-align:center; pointer-events:none;
      background:rgba(255,250,240,.94); border-radius:calc(var(--u)*3px); padding:calc(var(--u)*1.4px) calc(var(--u)*2.4px);
      font-size:max(14px, calc(var(--u)*3.6px)); line-height:1.25; box-shadow:0 calc(var(--u)*.7px) 0 rgba(90,60,30,.25); }

    /* Furniture (CSS shapes with a darker edge for depth) */
    .s4-table { background:#e3b27c; border-radius:calc(var(--u)*1.6px); box-shadow:0 calc(var(--u)*1.3px) 0 #a87743; z-index:3; }
    .s4-round { border-radius:50%; }
    .s4-chair { position:absolute; width:calc(var(--u)*8px); height:calc(var(--u)*6.4px); transform:translate(-50%,-78%);
      background:#8ab9ae; border-radius:calc(var(--u)*2px); box-shadow:0 calc(var(--u)*1px) 0 #5e8b80; }
    .s4-chair::before { content:""; position:absolute; left:8%; right:8%; top:-22%; height:34%; border-radius:calc(var(--u)*1.2px);
      background:#6f9f94; }
    .s4-glass { background:rgba(150,200,235,.7); border:1px solid #6f9cc0; z-index:3; }
    .s4-counter { background:#f3efe8; border-radius:calc(var(--u)*1px); box-shadow:0 calc(var(--u)*1.6px) 0 #c5bcae; z-index:3; }
    .s4-rug { border-radius:50%; background:#c4654b; opacity:.5; z-index:2; border:calc(var(--u)*1px) dashed rgba(255,240,220,.6); }
    .s4-paper { background:#fffdf5; border:1px solid #b8ab94; padding:calc(var(--u)*.6px) calc(var(--u)*1px); font-size:max(10px, calc(var(--u)*2.4px));
      line-height:1.25; z-index:5; border-radius:2px; box-shadow:0 calc(var(--u)*.5px) 0 rgba(0,0,0,.15); }
    .s4-tag { background:#fff; border:1px solid ${INK}; border-radius:3px; padding:0 3px; font-size:max(11px, calc(var(--u)*2.7px));
      white-space:nowrap; overflow:hidden; text-overflow:ellipsis; z-index:6; display:grid; place-items:center; }
    .s4-label { font-size:max(11px, calc(var(--u)*2.8px)); color:#3d5566; text-align:center; }

    /* People */
    .s4-person { position:absolute; width:calc(var(--u)*15px); height:calc(var(--u)*18px);
      transform:translate(-50%,-92%); cursor:grab; touch-action:none; transition:left .35s ease, top .35s ease, opacity .8s; }
    .s4-fixed { cursor:default; }
    .s4-drag { transition:none !important; cursor:grabbing; z-index:400 !important; }
    .s4-walk { transition:left 1.6s linear, top 1.6s linear, opacity 1.2s !important; }
    .s4-fig { position:absolute; inset:0; pointer-events:none; transition:transform .15s; transform-origin:50% 90%; }
    .s4-fig svg, .s4-fig img { width:100%; height:100%; display:block; overflow:visible; }
    .s4-drag .s4-fig { transform:translateY(-10%) scale(1.08); }
    .s4-bounce .s4-fig { animation:s4-bounce .38s ease-out; }
    @keyframes s4-bounce { 0% { transform:scale(1.12,.86); } 55% { transform:scale(.95,1.06); } 100% { transform:none; } }
    .s4-eyes { transform-box:fill-box; transform-origin:center; animation:s4-blink 4.5s infinite; animation-delay:var(--bd,0s); }
    @keyframes s4-blink { 0%,93%,100% { transform:scaleY(1); } 96% { transform:scaleY(.1); } }
    .s4-walking .s4-fig { animation:s4-waddle .35s ease-in-out infinite alternate; }
    @keyframes s4-waddle { from { transform:rotate(-5deg); } to { transform:rotate(5deg) translateY(-3%); } }

    .s4-need { position:absolute; top:2%; right:-14%; width:calc(var(--u)*6.6px); height:calc(var(--u)*6.6px);
      border-radius:50%; background:#fff; border:2px solid ${INK}; display:grid; place-items:center; pointer-events:none; color:${INK}; }
    .s4-need svg { width:72%; height:72%; }
    .s4-lanyard { position:absolute; left:50%; bottom:5%; transform:translateX(-50%); white-space:nowrap; pointer-events:none;
      background:#fff; border:1.5px solid ${INK}; border-radius:3px; padding:0 3px; font-size:max(10px, calc(var(--u)*2.6px)); }
    .s4-star { background:#ffd84a; border-color:#8a6400; }
    .s4-sel .s4-fig { filter:drop-shadow(0 0 0 #1e6fd9) drop-shadow(0 0 calc(var(--u)*1px) #1e6fd9); }
    .s4-glow .s4-fig { animation:s4-glow 1.2s ease-in-out infinite; }
    @keyframes s4-glow { 0%,100% { filter:drop-shadow(0 0 0 #ffc400); } 50% { filter:drop-shadow(0 0 calc(var(--u)*2.2px) #ffc400) drop-shadow(0 0 2px #ffc400); } }
    .s4-bubble { position:absolute; bottom:calc(100% + 2px); left:50%; transform:translateX(-50%);
      width:max-content; max-width:min(78vw, max(170px, calc(var(--u)*46px))); background:#fff; border:2px solid ${INK}; border-radius:12px;
      padding:4px 9px; font-size:max(14px, calc(var(--u)*3.6px)); line-height:1.25; text-align:center;
      box-shadow:0 2px 0 rgba(58,43,37,.25);
      opacity:0; transition:opacity .2s; pointer-events:none; z-index:500; }
    .s4-bubble.s4-on { opacity:1; }
    .s4-bubble.s4-below { bottom:auto; top:calc(100% + 2px); }

    /* Room bits */
    .s4-flake { position:absolute; top:-4%; width:calc(var(--u)*1px); height:calc(var(--u)*1px); border-radius:50%; background:#fff;
      box-shadow:0 0 2px rgba(0,0,0,.2); animation:s4-fall linear infinite; }
    @keyframes s4-fall { from { transform:translateY(0); } to { transform:translateY(calc(var(--u)*30px)); } }
    .s4-meter { position:absolute; top:-6%; left:22%; width:56%; height:calc(var(--u)*1.4px); background:#e5ddd0; border:1.5px solid ${INK}; border-radius:99px; overflow:hidden; pointer-events:none; }
    .s4-meter i { display:block; height:100%; background:#3cb371; transition:width .2s linear; }
    .s4-waves { position:absolute; top:22%; width:34%; height:36%; pointer-events:none; animation:s4-pulse .6s ease-in-out infinite alternate; }
    .s4-waves.s4-r { left:86%; } .s4-waves.s4-l { right:86%; transform:scaleX(-1); }
    .s4-waves svg { width:100%; height:100%; }
    .s4-quiet .s4-waves { display:none; }
    @keyframes s4-pulse { from { opacity:.4; } to { opacity:1; } }
    .s4-carry { position:absolute; left:-14%; bottom:16%; width:calc(var(--u)*4.6px); height:calc(var(--u)*4.6px); pointer-events:none; }
    .s4-carry svg { width:100%; height:100%; }
    .s4-wb { display:grid; grid-template-columns:repeat(4,1fr); gap:6%; padding:3% 4%; background:#fff; border:calc(var(--u)*.6px) solid #8d98a3;
      border-radius:3px; z-index:5; box-shadow:0 calc(var(--u)*1px) 0 #8d98a3; transition:gap .5s; }
    .s4-slot { border:2px dashed #b5b5b5; border-radius:3px; transition:background .4s; }
    .s4-wb.s4-done { gap:0; border-color:#3cb371; }
    .s4-wb.s4-done .s4-slot { border-style:solid; border-color:${INK}; }
    .s4-pod { background:#2f5f5b; border-radius:calc(var(--u)*3.4px); box-shadow:0 calc(var(--u)*1.8px) 0 #1c3d3a; z-index:2; }
    .s4-foam { position:absolute; inset:11% 7% 9% 7%; border-radius:calc(var(--u)*2px); background-color:#41766f;
      background-image:radial-gradient(circle, rgba(255,255,255,.2) 30%, transparent 33%);
      background-size:calc(var(--u)*2.6px) calc(var(--u)*2.6px); box-shadow:inset 0 0 0 calc(var(--u)*.6px) #285450; }
    .s4-door { position:absolute; top:-1%; left:30%; width:40%; height:13%; border-radius:4px; background:rgba(175,215,240,.9);
      border:1.5px solid #6f9cc0; }
    .s4-door::after { content:""; position:absolute; right:12%; top:30%; width:calc(var(--u)*1.1px); height:40%; border-radius:2px; background:#4a6f86; }
    .s4-shelf { position:absolute; left:20%; right:20%; bottom:12%; height:9%; border-radius:3px; background:#a87743; box-shadow:0 2px 0 #7c552d; }
    .s4-badge { position:absolute; left:-6%; top:34%; width:calc(var(--u)*6.4px); height:calc(var(--u)*6.4px); border-radius:50%;
      background:#fff; border:2px solid ${INK}; display:grid; place-items:center; color:${INK}; }
    .s4-badge svg { width:66%; height:66%; }
    .s4-busy-light { position:absolute; right:7%; top:2%; width:calc(var(--u)*2.4px); height:calc(var(--u)*2.4px); border-radius:50%;
      background:#5adf7b; box-shadow:0 0 calc(var(--u)*1.6px) #5adf7b; transition:background .3s, box-shadow .3s; }
    .s4-busy-light.s4-on { background:#ff5a5a; box-shadow:0 0 calc(var(--u)*1.6px) #ff5a5a; }
    .s4-rings { position:absolute; inset:11% 7% 9% 7%; overflow:hidden; border-radius:calc(var(--u)*2px); display:none; }
    .s4-busy .s4-rings { display:block; }
    .s4-ring { position:absolute; left:50%; top:45%; width:70%; aspect-ratio:1; border:2px solid rgba(255,220,150,.75); border-radius:50%;
      transform:translate(-50%,-50%) scale(.2); opacity:0; animation:s4-ring 1.5s ease-out infinite; }
    @keyframes s4-ring { 0% { transform:translate(-50%,-50%) scale(.2); opacity:.9; } 100% { transform:translate(-50%,-50%) scale(1); opacity:0; } }
    .s4-link { display:flex; justify-content:center; align-items:center; gap:4px; color:${INK};
      opacity:0; transform:scale(.6); transition:opacity .3s, transform .3s; background:#fff; border:2px solid ${INK}; border-radius:99px; z-index:120; }
    .s4-link svg { height:70%; width:auto; }
    .s4-link.s4-on { opacity:1; transform:none; }

    /* Finale */
    .s4-night { background:#0c1030; }
    .s4-sign { position:absolute; left:6%; right:6%; top:2.5%; text-align:center; color:#ffd84a; opacity:0; transition:opacity 1s;
      font:600 calc(var(--u)*6px)/1.15 Fraunces, Georgia, serif; pointer-events:none; }
    .s4-night .s4-sign { opacity:1; }
    .s4-final { position:absolute; left:0; right:0; top:34%; bottom:0; z-index:900; display:flex; flex-direction:column; align-items:center;
      justify-content:flex-start; gap:calc(var(--u)*1.7px); padding:4px 6% 14px; text-align:center; color:#fff; opacity:0; transition:opacity .8s;
      overflow-y:auto; touch-action:pan-y; -webkit-overflow-scrolling:touch; }
    .s4-final > * { flex:0 0 auto; }
    .s4-final.s4-on { opacity:1; }
    .s4-final p { margin:0; font:600 max(14px, calc(var(--u)*3.6px))/1.4 Nunito, system-ui, sans-serif; color:#e9e4f5; }
    .s4-final h2 { margin:0; font:600 calc(var(--u)*6px)/1.15 Fraunces, Georgia, serif; color:#ffd84a; }
    .s4-final .s4-from { font-size:max(14px, calc(var(--u)*3.4px)); color:#fff; }
    .s4-final a, .s4-final button { font:700 15px Nunito, system-ui, sans-serif; border-radius:999px; padding:10px 18px; cursor:pointer; text-decoration:none;
      min-height:44px; touch-action:manipulation; }
    .s4-final a:active, .s4-final button:active { transform:scale(.95); filter:brightness(.9); }
    .s4-leaving { opacity:0; transition:opacity .35s ease; }
    .s4-final .s4-btns { display:flex; flex-direction:column; align-items:center; gap:8px; margin-top:2px; }
    .s4-final a { background:#c41e3a; color:#fff; border:0; }
    .s4-final button { background:none; color:#fff; border:2px solid rgba(255,255,255,.6); }

    /* Debug */
    .s4-debug { position:absolute; right:4px; top:4px; z-index:1000; display:flex; gap:4px; align-items:center;
      background:rgba(0,0,0,.75); color:#fff; padding:4px; border-radius:6px; font:12px system-ui, sans-serif; }
    .s4-debug button, .s4-debug select { font:12px system-ui, sans-serif; padding:3px 6px; }
  `;

  // ---------- Drawing: icons, people, props ----------
  const ICON_BODY = {
    phone: '<path d="M6 3h4l1.5 4.5-2.5 1.5a11 11 0 0 0 6 6l1.5-2.5L21 14v4a2 2 0 0 1-2 2A17 17 0 0 1 4 5a2 2 0 0 1 2-2z"/>',
    quiet: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/>',
    team: '<path d="M4 7h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H4z"/>',
    food: '<path d="M3 13h18l-2 6H5z"/><path d="M4 13c1-5 15-5 16 0"/><path d="M9 9.5l1 2.5M14.5 9.5l-1 2.5"/>',
    chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>',
    idea: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
    cold: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10"/>',
    muted: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9.5l4 5M21 9.5l-4 5"/>'
  };
  const icon = (k, color) => '<svg viewBox="0 0 24 24" fill="none" stroke="' + (color || "currentColor") +
    '" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' + (ICON_BODY[k] || "") + "</svg>";

  const SHAPES = {
    circle:   { body: '<circle cx="50" cy="64" r="34"/>', fy: 60, top: 30 },
    square:   { body: '<rect x="17" y="31" width="66" height="66" rx="16"/>', fy: 60, top: 31 },
    triangle: { body: '<path d="M50 20Q55 20 57 25L87 91Q90 98 82 98H18Q10 98 13 91L43 25Q45 20 50 20Z"/>', fy: 72, top: 22 },
    pill:     { body: '<rect x="24" y="18" width="52" height="80" rx="26"/>', fy: 50, top: 18 }
  };
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = v => Math.max(0, Math.min(255, Math.round(v * (1 + amt))));
    return "#" + [n >> 16, (n >> 8) & 255, n & 255].map(v => f(v).toString(16).padStart(2, "0")).join("");
  }
  function faceSVG(mood, fy) {
    const eyes = '<g class="s4-eyes"><circle cx="40" cy="' + fy + '" r="4.6"/><circle cx="60" cy="' + fy + '" r="4.6"/></g>';
    const s = 'fill="none" stroke="' + INK + '" stroke-width="3.2" stroke-linecap="round"';
    const m = fy + 12;
    const cheeks = '<circle cx="31" cy="' + (m - 3) + '" r="5" fill="#ff7b7b" opacity=".45"/><circle cx="69" cy="' + (m - 3) + '" r="5" fill="#ff7b7b" opacity=".45"/>';
    switch (mood) {
      case "happy": return eyes + cheeks + '<path d="M41 ' + (m - 2) + "Q50 " + (m + 11) + " 59 " + (m - 2) + 'Z"/>';
      case "sad": return eyes + '<path d="M32 ' + (fy - 8) + "L44 " + (fy - 12) + "M68 " + (fy - 8) + "L56 " + (fy - 12) + '" ' + s + '/><path d="M43 ' + (m + 4) + "Q50 " + (m - 3) + " 57 " + (m + 4) + '" ' + s + "/>";
      case "loud": return eyes + '<ellipse cx="50" cy="' + (m + 2) + '" rx="6" ry="7"/>';
      case "wow": return eyes + '<circle cx="50" cy="' + (m + 1) + '" r="4" ' + s + "/>";
      default: return eyes + '<path d="M44 ' + m + "Q50 " + (m + 5) + " 56 " + m + '" ' + s + "/>";
    }
  }
  function traitSVG(t, sh) {
    const T = sh.top, fy = sh.fy, ink = 'stroke="' + INK + '" stroke-width="2.6"';
    switch (t) {
      case "glasses": return '<g fill="rgba(255,255,255,.3)" ' + ink + '><circle cx="40" cy="' + fy + '" r="8.5"/><circle cx="60" cy="' + fy + '" r="8.5"/><path d="M48.5 ' + fy + 'h3" fill="none"/></g>';
      case "headphones": return '<path d="M17 ' + (fy + 2) + "V" + (T + 14) + "Q17 " + (T - 6) + " 50 " + (T - 6) + "Q83 " + (T - 6) + " 83 " + (T + 14) + "V" + (fy + 2) +
        '" fill="none" stroke="#3d3d48" stroke-width="5"/><rect x="9" y="' + (fy - 10) + '" width="11" height="20" rx="5" fill="#3d3d48"/><rect x="80" y="' + (fy - 10) + '" width="11" height="20" rx="5" fill="#3d3d48"/>';
      case "santa": return '<path d="M28 ' + (T + 6) + "Q34 " + (T - 20) + " 62 " + (T - 18) + "Q78 " + (T - 16) + " 84 " + (T - 2) + "L72 " + (T + 6) + 'Z" fill="#d6453d"/><rect x="25" y="' + (T - 1) +
        '" width="50" height="10" rx="5" fill="#fff"/><circle cx="84" cy="' + (T - 3) + '" r="6" fill="#fff"/>';
      case "beanie": return '<path d="M29 ' + (T + 8) + "Q29 " + (T - 16) + " 50 " + (T - 16) + "Q71 " + (T - 16) + " 71 " + (T + 8) + 'Z" fill="#4f8a5b"/><rect x="27" y="' + (T + 2) +
        '" width="46" height="9" rx="4" fill="#3c6e47"/><circle cx="50" cy="' + (T - 18) + '" r="6" fill="#f4efe6"/>';
      case "bow": return '<path d="M64 ' + (T + 4) + "l-12 -8v16zM64 " + (T + 4) + 'l12 -8v16z" fill="#e05a7a"/><circle cx="64" cy="' + (T + 4) + '" r="3.5" fill="#b8405e"/>';
      case "cap": return '<path d="M30 ' + (T + 8) + "Q30 " + (T - 12) + " 50 " + (T - 12) + "Q70 " + (T - 12) + " 70 " + (T + 8) + 'Z" fill="#3f6fb5"/><path d="M62 ' + (T + 7) +
        'H86" stroke="#2f5590" stroke-width="6" stroke-linecap="round"/>';
      case "scarf": return '<rect x="22" y="' + (fy + 20) + '" width="56" height="10" rx="5" fill="#c9413a"/><rect x="58" y="' + (fy + 24) +
        '" width="10" height="20" rx="4" fill="#c9413a"/><path d="M32 ' + (fy + 20) + "v10M42 " + (fy + 20) + "v10M52 " + (fy + 20) + 'v10" stroke="#f4efe6" stroke-width="2.4"/>';
      default: return "";
    }
  }
  const BEHIND = { bun: sh => '<circle cx="50" cy="' + (sh.top - 4) + '" r="11" fill="#6b4630"/>' };
  function figureSVG(c, mood) {
    const sh = SHAPES[c.shape] || SHAPES.circle;
    const traits = c.traits || [];
    return '<svg viewBox="0 0 100 120" aria-hidden="true">' +
      '<ellipse cx="50" cy="108" rx="31" ry="7" fill="rgba(60,40,20,.22)"/>' +
      traits.filter(t => BEHIND[t]).map(t => BEHIND[t](sh)).join("") +
      '<g fill="' + shade(c.color, -0.28) + '" transform="translate(0 7)">' + sh.body + "</g>" +
      '<g fill="' + c.color + '">' + sh.body + "</g>" +
      '<g class="s4-face" fill="' + INK + '">' + faceSVG(mood, sh.fy) + "</g>" +
      traits.filter(t => !BEHIND[t]).map(t => traitSVG(t, sh)).join("") +
      "</svg>";
  }

  // Small drawn props (placeholder art, hidden when a room drawing is set)
  const PROP = {
    tree: '<svg viewBox="0 0 60 80"><ellipse cx="30" cy="74" rx="22" ry="5" fill="rgba(60,40,20,.2)"/><rect x="25" y="60" width="10" height="12" fill="#7a5233"/>' +
      '<path d="M30 6L50 36H40L54 62H6L20 36H10Z" fill="#3f8a55"/><path d="M30 6L50 36H40L54 62H30Z" fill="#357548"/>' +
      '<circle cx="24" cy="30" r="3" fill="#e0483e"/><circle cx="38" cy="44" r="3" fill="#ffd84a"/><circle cx="20" cy="52" r="3" fill="#62a8ff"/><circle cx="42" cy="56" r="3" fill="#e0483e"/>' +
      '<path d="M30 0l2 4 4 .5-3 3 .8 4-3.8-2-3.8 2 .8-4-3-3 4-.5z" fill="#ffd84a"/></svg>',
    plant: '<svg viewBox="0 0 40 44"><ellipse cx="20" cy="40" rx="14" ry="3.5" fill="rgba(60,40,20,.2)"/><path d="M10 28h20l-3 12H13z" fill="#c4654b"/>' +
      '<circle cx="14" cy="18" r="8" fill="#5c9a63"/><circle cx="26" cy="16" r="9" fill="#4f8a5b"/><circle cx="20" cy="9" r="8" fill="#6aab70"/></svg>',
    pies: '<svg viewBox="0 0 60 24">' + [10, 30, 50].map(x => '<circle cx="' + x + '" cy="12" r="8" fill="#d9a35f"/><circle cx="' + x + '" cy="12" r="5" fill="#9b3d3a"/><path d="M' + (x - 4) + " 9l8 6M" + (x + 4) + ' 9l-8 6" stroke="#e8c088" stroke-width="1.6"/>').join("") + "</svg>",
    mug: '<svg viewBox="0 0 30 24"><circle cx="13" cy="12" r="9" fill="#fff" stroke="' + INK + '" stroke-width="2"/><circle cx="13" cy="12" r="6" fill="#7a4a2c"/><path d="M22 9q6 3 0 6" fill="none" stroke="' + INK + '" stroke-width="2"/></svg>',
    laptop: '<svg viewBox="0 0 20 14"><rect x="1" y="1" width="18" height="12" rx="2" fill="#d4d9de" stroke="#8d98a3" stroke-width="1.2"/><rect x="4" y="4" width="12" height="6" rx="1" fill="#b7c0c9"/></svg>',
    lamp: '<svg viewBox="0 0 30 30"><circle cx="15" cy="15" r="13" fill="#ffe8a8" opacity=".55"/><circle cx="15" cy="15" r="7" fill="#fff4cf" stroke="#b79a5b" stroke-width="1.5"/></svg>',
    hob: '<svg viewBox="0 0 30 16"><circle cx="8" cy="8" r="5.5" fill="none" stroke="#6b6b6b" stroke-width="2"/><circle cx="22" cy="8" r="5.5" fill="none" stroke="#6b6b6b" stroke-width="2"/></svg>',
    flipchart: '<svg viewBox="0 0 40 30"><rect x="2" y="2" width="36" height="24" rx="2" fill="#fff" stroke="#8d98a3" stroke-width="2"/><path d="M8 10h18M8 16h24M8 21h12" stroke="#c4654b" stroke-width="2.4" stroke-linecap="round"/></svg>'
  };
  const waveSVG = '<svg viewBox="0 0 20 30" fill="none" stroke="#e0594a" stroke-width="3" stroke-linecap="round"><path d="M4 9q4 6 0 12"/><path d="M11 4q7 11 0 22"/></svg>';
  const pieceSVG = c => '<svg viewBox="0 0 24 24"><path d="M4 7h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H4z" fill="' + c + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/></svg>';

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
  const FLOOR_MIN = 22, FLOOR_MAX = 90; // where free-dropped people can stand (feet y, % of room)

  // ---------- Build the building ----------
  const root = div("s4-root");
  const world = div("s4-world", root);
  const sign = div("s4-sign", root, "It\u2019s the people who light up a space.");
  stage.append(style, root);

  function setUnit() {
    const u = Math.min(stage.clientWidth, stage.clientHeight * 0.8) / 100;
    root.style.setProperty("--u", u.toFixed(3));
  }
  setUnit();
  const ro = new ResizeObserver(setUnit);
  ro.observe(stage);

  const SPECS = [
    { key: "doorway", title: "1 · Doorway", sky: "dawn", wins: [[40, 20]], build: buildDoorway,
      caption: "Bring " + (GIVEN || "our visitor") + " in from the snow." },
    { key: "cowork", title: "2 · Co-working", sky: "morning", wins: [[8, 22], [40, 22]], build: buildCowork,
      caption: "Someone's too loud. Find them a better spot." },
    { key: "meeting", title: "3 · Meeting room", sky: "late", wins: [[46, 20], [72, 20]], build: buildMeeting,
      caption: "Get everyone into the meeting room." },
    { key: "kitchen", title: "4 · Kitchen", sky: "lunch", wins: [[66, 28]], build: buildKitchen,
      caption: "Feed the hungry, then seat people with someone who shares their interest." },
    { key: "workshop", title: "5 · Workshop", sky: "evening", wins: [[6, 20]], build: buildWorkshop, eve: true,
      caption: "One seat left…" }
  ];

  const rooms = SPECS.map((spec, i) => {
    const panel = div("s4-panel" + (spec.eve ? " s4-eve" : ""), world);
    const artUrl = ART.rooms[spec.key];
    if (artUrl) { panel.classList.add("s4-has-art"); panel.style.setProperty("--art", 'url("' + artUrl + '")'); }
    const wall = div("s4-wall s4-furn", panel);
    spec.wins.forEach(([x, w]) => { const win = div("s4-win s4-sky-" + spec.sky, wall); win.style.left = x + "%"; win.style.width = w + "%"; });
    const bulbs = div("s4-bulbs", wall);
    for (let b = 0; b < 9; b++) div("s4-bulb", bulbs);
    if (artUrl) { wall.classList.remove("s4-furn"); wall.style.background = "transparent"; wall.style.borderTop = "0"; wall.style.boxShadow = "none"; wall.querySelectorAll(".s4-win").forEach(w => w.remove()); }
    if (i < SPECS.length - 1) {
      // Right-hand wall with a doorway through to the next room
      const a = div("s4-side s4-furn", panel); a.style.top = "14%"; a.style.height = "28%";
      const b = div("s4-side s4-furn", panel); b.style.top = "58%"; b.style.bottom = "0";
    }
    div("s4-cap", panel, spec.caption);
    const layer = div("s4-layer", panel);
    return { i, spec, panel, wall, layer, people: [], zones: [], bag: new Set(), hooks: {}, solved: false };
  });

  // ---------- Game state ----------
  let cur = 0;           // index of the current room (rooms.length = finale)
  let locked = true;     // input off during transitions
  let selected = null;   // tapped person waiting for a destination
  let drag = null;       // { p, id, sx, sy, dx, dy, moved }
  let lastActivity = performance.now();
  let completed = false;

  // ---------- People ----------
  function setPos(p, x, y) {
    p.x = x; p.y = y;
    p.el.style.left = x + "%";
    p.el.style.top = y + "%";
    p.el.style.zIndex = String(10 + Math.round(y));
  }

  function makePerson(room, o) {
    const who = CAST[o.who] || CAST.sam;
    const el = div("s4-person" + (o.fixed ? " s4-fixed" : ""));
    const bubble = div("s4-bubble", el);
    const fig = div("s4-fig", el);
    const img = ART.people[o.who];
    const p = { el, bubble, fig, who, img, mood: o.mood || "calm", room, x: 0, y: 0, zone: null, spot: -1,
      fixed: !!o.fixed, locked: false, data: o.data || {}, lanyardEl: null };
    drawFigure(p);
    p.needEl = div("s4-need", el);
    setNeed(p, o.need);
    if (o.lanyard) p.lanyardEl = div("s4-lanyard", el, o.lanyard);
    el.style.setProperty("--bd", (-Math.random() * 4).toFixed(2) + "s");
    el._p = p;
    room.layer.append(el);
    room.people.push(p);
    setPos(p, o.x != null ? o.x : 50, o.y != null ? o.y : 88);
    if (o.zone) put(p, o.zone);
    return p;
  }
  function drawFigure(p) {
    if (p.img) {
      const src = typeof p.img === "string" ? p.img : (p.img[p.mood] || p.img.calm || Object.values(p.img)[0]);
      p.fig.innerHTML = "";
      const im = document.createElement("img"); im.src = src; im.alt = ""; im.draggable = false;
      p.fig.append(im);
    } else {
      p.fig.innerHTML = figureSVG(p.who, p.mood);
    }
  }
  // Swap someone's look (CAST key) with a soft cross-fade, keeping their mood.
  function setWho(p, key) {
    const old = p.fig;
    p.who = CAST[key]; p.img = ART.people[key];
    p.fig = div("s4-fig");
    old.after(p.fig);
    drawFigure(p);
    p.fig.style.opacity = "0";
    void p.fig.offsetWidth;
    p.fig.style.transition = old.style.transition = "opacity .9s";
    p.fig.style.opacity = "1"; old.style.opacity = "0";
    later(() => old.remove(), 1000, p.room.bag);
  }
  function setMood(p, mood) {
    if (p.mood === mood) return;
    p.mood = mood;
    if (p.img) { if (typeof p.img !== "string") drawFigure(p); return; }
    const sh = SHAPES[p.who.shape] || SHAPES.circle;
    const g = p.fig.querySelector(".s4-face");
    if (g) g.innerHTML = faceSVG(mood, sh.fy);
  }
  function setNeed(p, n) { p.needEl.innerHTML = n ? icon(n) : ""; p.needEl.hidden = !n; }

  // Show a speech bubble, kept inside the room, for long enough to read.
  function say(p, text, ms) {
    const bub = p.bubble;
    bub.textContent = text;
    bub.classList.remove("s4-below");
    bub.style.transform = "translateX(-50%)";
    fitBubble(p);
    bub.classList.add("s4-on");
    later(() => fitBubble(p), 400, p.room.bag);
    if (p._sayT) { clearTimeout(p._sayT); allTimers.delete(p._sayT); p.room.bag.delete(p._sayT); }
    const readMs = clamp(1600 + text.length * 55, 2000, 5000); // longer lines stay up longer
    p._sayT = later(() => bub.classList.remove("s4-on"), Math.max(ms || 0, readMs), p.room.bag);
  }
  function fitBubble(p) {
    const bub = p.bubble;
    const pr = p.room.panel.getBoundingClientRect();
    let br = bub.getBoundingClientRect();
    if (!pr.width || !br.width) return;
    if (br.top < pr.top + 4) { bub.classList.add("s4-below"); br = bub.getBoundingClientRect(); }
    const pad = 6;
    let shift = 0;
    if (br.left < pr.left + pad) shift = pr.left + pad - br.left;
    else if (br.right > pr.right - pad) shift = pr.right - pad - br.right;
    if (shift) bub.style.transform = "translateX(calc(-50% + " + shift.toFixed(1) + "px))";
  }
  function bounce(p) {
    p.el.classList.remove("s4-bounce");
    void p.el.offsetWidth;
    p.el.classList.add("s4-bounce");
  }
  function walkTo(p, x, y, after) {
    p.el.classList.add("s4-walk", "s4-walking");
    setPos(p, x, y);
    later(() => { p.el.classList.remove("s4-walk", "s4-walking"); if (after) after(); }, 1650, p.room.bag);
  }

  // ---------- Zones ----------
  // A zone is a drop area (rect in room %) with snap spots. cap = how many fit.
  // swap: dropping onto a full one-spot zone swaps the two people.
  function makeZone(room, o) {
    const z = Object.assign({ cap: o.spots.length, swap: false }, o);
    room.zones.push(z);
    if (o.chair) o.spots.forEach(([sx, sy]) => {
      const c = div("s4-chair s4-furn", room.layer);
      c.style.left = sx + "%"; c.style.top = sy + "%"; c.style.zIndex = String(8 + Math.round(sy));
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
    bounce(p);
    const h = p.room.hooks;
    if (h.onMove) h.onMove(p, z);
    checkSolved(p.room);
  }

  function dropAt(p, x, y) {
    const room = p.room;
    const z = zoneAt(room, x, y);
    if (z) return dropInZone(p, z, x);
    p.zone = null; p.spot = -1;
    setPos(p, clamp(x, 7, 93), clamp(y, FLOOR_MIN, FLOOR_MAX));
    afterMove(p, null);
  }

  function dropInZone(p, z, x) {
    const room = p.room;
    if (p.zone === z) { setPos(p, z.spots[p.spot][0], z.spots[p.spot][1]); bounce(p); return; }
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
      bounce(other);
      p.zone = z; p.spot = toS;
      setPos(p, z.spots[toS][0], z.spots[toS][1]);
      if (room.hooks.onMove) room.hooks.onMove(other, fromZ);
      return afterMove(p, z);
    }
    // Full: stand beside it instead and get a reaction.
    p.zone = null; p.spot = -1;
    setPos(p, clamp(x + (x > 50 ? -12 : 12), 7, 93), clamp(z.y + z.h + 4, FLOOR_MIN, FLOOR_MAX));
    bounce(p);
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
      // A drawn prop from PROP (placeholder art; hidden when a room drawing is set)
      prop: (key, x, y, w, h) => { const b = box("s4-furn", room.layer, x, y, w, h); b.innerHTML = PROP[key]; return b; },
      person: o => makePerson(room, o),
      zone: o => makeZone(room, o),
      zoneById: id => zoneById(room, id),
      put, say, setPos, setMood, setNeed, setWho, walkTo,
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

  function light(i, on) { rooms[i].wall.classList.toggle("s4-lit", on); }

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
    // Pull back: the whole 5-room strip scaled to the stage width, under the headline.
    world.style.transform = "translateY(" + (stage.clientHeight * 0.135) + "px) scale(0.2)";
    later(showFinalScreen, 2800, flowBag);
  }
  function showFinalScreen() {
    finalEl = div("s4-final", root);
    const add = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; finalEl.append(e); return e; };
    add("p", "Whether you\u2019re looking for a place to work, host an event, share ideas or meet like-minded people, we\u2019d love to welcome you to Space4.");
    add("h2", "There\u2019s always a seat for you here.");
    add("p", "Merry Christmas and Happy New Year!\nFrom all of us at Space4", "s4-from").style.whiteSpace = "pre-line";
    const a = document.createElement("a");
    a.href = EVENTS_URL; a.target = "_blank"; a.rel = "noopener";
    a.textContent = "Come and join us at an event";
    a.addEventListener("click", done);
    const b = document.createElement("button");
    b.type = "button"; b.textContent = "Finish card";
    b.addEventListener("click", done);
    const btns = div("s4-btns", finalEl);
    btns.append(a, b);
    later(() => finalEl && finalEl.classList.add("s4-on"), 30, flowBag);
  }
  function done() {
    if (completed) return;
    completed = true;
    root.classList.add("s4-leaving"); // fade out straight away so the tap feels instant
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
      p.bubble.classList.remove("s4-on");
      const at = toPct(e, room);
      // Keep the grab point under the finger: remember where on the person it was.
      drag = { p, id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: p.x - at.x, dy: p.y - at.y, moved: false };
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
      drag.p.el.style.left = (x + drag.dx) + "%";
      drag.p.el.style.top = (y + drag.dy) + "%";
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
      dropAt(d.p, x + d.dx, y + d.dy);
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
  //  ROOMS (top-down floor plans; all positions are % of the room)
  //  Each build(ctx) draws its room and returns hooks:
  //  onEnter, onMove(p, zone), onBlocked(p, zone, occupant), onPoke(p),
  //  isSolved(), onSolved() → ms before moving on, hintTarget(), autoSolve()
  // =====================================================================

  // ----- 1. Doorway: bring the recipient in from the snow -----
  function buildDoorway(c) {
    // Outside: snowy pavement below the front wall
    const snow = c.box("s4-furn", 0, 71, 100, 29);
    snow.style.cssText += "background:#f3f6fb;z-index:1;";
    const flakes = reduceMotion ? 0 : 22;
    for (let k = 0; k < flakes; k++) {
      const f = c.div("s4-flake", snow);
      f.style.left = (Math.random() * 100) + "%";
      f.style.top = (Math.random() * 30 - 10) + "%";
      f.style.animationDuration = (3 + Math.random() * 3).toFixed(2) + "s";
      f.style.animationDelay = (-Math.random() * 6).toFixed(2) + "s";
    }
    // Front wall with the door gap, and a doormat
    c.box("s4-hwall s4-furn", 0, 68.5, 36, 2.6);
    c.box("s4-hwall s4-furn", 64, 68.5, 36, 2.6);
    const mat = c.box("s4-furn", 39, 62, 22, 6, "SPACE4");
    mat.style.cssText += "background:#b5523b;color:#f6e3c9;border-radius:4px;display:grid;place-items:center;font-size:max(10px, calc(var(--u)*2.6px));letter-spacing:.1em;z-index:2;";
    // Inside: tree, reception desk, plant
    c.prop("tree", 4, 17, 26, 30).style.zIndex = "40";
    const desk = c.box("s4-table s4-furn", 52, 38, 40, 7);
    desk.style.borderRadius = "calc(var(--u)*1.6px) calc(var(--u)*1.6px) 4px 4px";
    c.prop("laptop", 60, 38.5, 9, 5).style.zIndex = "4";
    c.prop("plant", 84, 50, 13, 12).style.zIndex = "60";

    const staff = c.person({ who: "staff", x: 74, y: 37, lanyard: "Staff", fixed: true });
    const sam = c.person({ who: "samCold", x: 26, y: 86, need: "cold", mood: "sad", lanyard: "Visitor" });
    c.zone({ id: "inside", x: 0, y: 14, w: 100, h: 55, spots: [[70, 57]] }); // in front of the reception desk

    return {
      onPoke(p) { c.say(p, "Come on in, it's warm!"); },
      isSolved: () => sam.zone && sam.zone.id === "inside",
      onSolved() {
        sam.locked = true;
        c.setNeed(sam, null);
        c.setMood(sam, "happy"); c.setMood(staff, "happy");
        c.setWho(sam, "sam"); // warms up: cool colour → warm colour, scarf off
        c.say(staff, "Welcome" + GREET + "! See you at the workshop tonight.", 3200);
        c.later(() => {
          c.walkTo(sam, 112, 50);
          sam.el.style.opacity = "0";
        }, 2600);
        return 4600;
      },
      hintTarget: () => sam,
      autoSolve: () => c.dropInto(sam, "inside")
    };
  }

  // ----- 2. Co-working table: the caller goes to the phone booth -----
  function buildCowork(c) {
    // Long table with three seats down each side
    c.box("s4-table s4-furn", 32, 34, 36, 32);
    [[36, 38], [36, 48], [36, 58], [56, 38], [56, 48], [56, 58]].forEach(([x, y]) => c.prop("laptop", x, y, 8, 5).style.zIndex = "4");
    const ys = [42, 52, 62];
    ys.forEach((y, k) => c.zone({ id: "L" + k, x: 14, y: y - 9, w: 17, h: 11, spots: [[22, y]], cap: 1, swap: true, chair: true }));
    ys.forEach((y, k) => c.zone({ id: "R" + k, x: 69, y: y - 9, w: 17, h: 11, spots: [[78, y]], cap: 1, swap: true, chair: true }));

    // Sound booth: a padded pod (thick felt walls, acoustic foam inside, glass door,
    // muted-speaker badge and an occupied light). No text needed.
    const booth = c.box("s4-pod s4-furn", 6, 68.5, 38, 22.5);
    c.div("s4-foam", booth);
    c.div("s4-door", booth);
    c.div("s4-shelf", booth);
    const rings = c.div("s4-rings", booth);
    for (let k = 0; k < 3; k++) c.div("s4-ring", rings).style.animationDelay = (k * 0.5) + "s";
    const lamp = c.div("s4-busy-light", booth);
    c.div("s4-badge", booth).innerHTML = icon("muted");
    c.zone({ id: "booth", x: 4, y: 64, w: 42, h: 29, spots: [[25, 86]], cap: 1 });
    c.prop("plant", 82, 72, 13, 12).style.zIndex = "80";

    function worker(zone, who) {
      const p = c.person({ who, need: "quiet", zone });
      const m = c.div("s4-meter", p.el);
      p.data.bar = document.createElement("i");
      m.append(p.data.bar);
      p.data.focus = 70;
      return p;
    }
    const w1 = worker("L0", "quiet1");
    const w2 = worker("R2", "quiet2");
    const caller = c.person({ who: "caller", need: "phone", mood: "loud", zone: "L1" });
    c.div("s4-waves s4-r", caller.el).innerHTML = waveSVG;
    c.div("s4-waves s4-l", caller.el).innerHTML = waveSVG;
    const inBooth = () => caller.zone && caller.zone.id === "booth";

    function tick() {
      [w1, w2].forEach(w => {
        w.data.focus = clamp(w.data.focus + (inBooth() ? 5 : -0.8), 8, 100);
        w.data.bar.style.width = w.data.focus + "%";
        w.data.bar.style.background = w.data.focus < 40 ? "#d9534f" : "#3cb371";
        c.setMood(w, w.data.focus > 85 ? "happy" : w.data.focus > 40 ? "calm" : "sad");
      });
    }
    tick();

    return {
      onEnter() { c.every(tick, 200); },
      onMove(p, z) {
        const occupied = c.layer.querySelector(".s4-pod") && caller.room.people.some(q => q.zone && q.zone.id === "booth");
        lamp.classList.toggle("s4-on", !!occupied);
        booth.classList.toggle("s4-busy", inBooth());
        if (p === caller) {
          caller.el.classList.toggle("s4-quiet", inBooth());
          c.setMood(caller, inBooth() ? "happy" : "loud");
          if (inBooth()) c.say(caller, "Ahh, I can hear now!");
          else c.say(caller, z ? "CAN YOU HEAR ME?!" : "SORRY, BAD SIGNAL!");
        } else if (z && z.id === "booth") {
          c.say(p, "Cosy in here… too cosy.");
        } else if (!inBooth()) {
          c.say(p, "Still can't focus.");
        }
      },
      onBlocked(p) { c.say(p, "Occupied!"); },
      isSolved: inBooth,
      onSolved() {
        c.later(() => { c.say(w1, "Peace!"); c.say(w2, "Finally."); }, 900);
        return 3200;
      },
      hintTarget: () => caller,
      autoSolve() {
        const occ = c.zoneById("booth");
        // If someone else is in the booth, step them out first.
        const other = caller.room.people.find(p => p.zone === occ && p !== caller);
        if (other) { other.zone = null; other.spot = -1; c.setPos(other, 60, 82); }
        c.dropInto(caller, "booth");
      }
    };
  }

  // ----- 3. Glass meeting room: everyone in, puzzle pieces snap together -----
  function buildMeeting(c) {
    // Booking note pinned to the wall
    const sheet = c.box("s4-paper", 3, 2.2, 36, 11.4);
    sheet.style.cssText += "z-index:6;display:flex;flex-direction:column;justify-content:center;text-align:center;";
    c.div("", sheet, "Meeting room booked").style.fontWeight = "900";
    c.div("", sheet, "11:00 – 12:00").style.fontWeight = "700";

    // Glass room: walls on four sides with a door gap on the left
    const floor = c.box("s4-furn", 36, 24, 58, 50); floor.style.cssText += "background:rgba(255,255,255,.35);z-index:1;";
    c.box("s4-glass s4-furn", 35, 23, 60, 1.6);
    c.box("s4-glass s4-furn", 35, 73.5, 60, 1.6);
    c.box("s4-glass s4-furn", 93.4, 23, 1.6 * 1.6, 52);
    c.box("s4-glass s4-furn", 35, 23, 1.6 * 1.6, 15);
    c.box("s4-glass s4-furn", 35, 56, 1.6 * 1.6, 19);

    // Whiteboard with four puzzle slots, standing at the back of the room
    const wb = c.box("s4-wb", 48, 16, 34, 7.5);
    const COLS = ["#e74c3c", "#3498db", "#2ecc71", "#f1c40f"];
    const slots = COLS.map(() => c.div("s4-slot", wb));
    c.box("s4-table s4-round s4-furn", 52, 38, 28, 22);
    const SPOTS = [[45, 45], [45, 62], [87, 45], [87, 62]];
    c.zone({ id: "room", x: 35, y: 23, w: 60, h: 52, spots: SPOTS, chair: true });

    const START = [[12, 32], [20, 50], [10, 66], [26, 84]];
    const WHO = ["team1", "team2", "team3", "team4"];
    const LINES = ["Here!", "Got my bit.", "Sorry I'm late!", "Ooh, ideas."];
    const people = START.map(([x, y], k) => {
      const p = c.person({ who: WHO[k], x, y, need: "team", data: { k } });
      p.data.piece = c.div("s4-carry", p.el);
      p.data.piece.innerHTML = pieceSVG(COLS[k]);
      return p;
    });
    const inRoom = p => p.zone && p.zone.id === "room";

    return {
      onMove(p, z) {
        const k = p.data.k;
        const yes = z && z.id === "room";
        p.data.piece.hidden = yes;
        slots[k].style.background = yes ? COLS[k] : "";
        c.setMood(p, yes ? "happy" : "calm");
        if (people.every(inRoom)) return;
        c.say(p, yes ? LINES[k] : "Is the meeting in there?");
      },
      isSolved: () => people.every(inRoom),
      onSolved() {
        wb.classList.add("s4-done");
        people.forEach(p => { c.setMood(p, "happy"); c.setNeed(p, null); });
        c.say(people[1], "It all fits!", 1800);
        return 2800;
      },
      hintTarget: () => people.find(p => !inRoom(p)),
      autoSolve() { people.filter(p => !inRoom(p)).forEach(p => c.dropInto(p, "room")); }
    };
  }

  // ----- 4. Kitchen + dining tables: feed the hungry, pair by interest -----
  function buildKitchen(c) {
    // Counter along the back wall, with mince pies and a mug
    c.box("s4-counter s4-furn", 3, 14, 60, 10);
    c.prop("hob", 46, 15.5, 12, 6).style.zIndex = "4";
    c.prop("pies", 8, 15, 22, 8).style.zIndex = "4";
    c.prop("mug", 33, 15, 9, 7).style.zIndex = "4";
    const fridge = c.box("s4-furn", 66, 14, 16, 12);
    fridge.style.cssText += "background:#e9eef2;border-radius:4px;box-shadow:0 calc(var(--u)*1.6px) 0 #b7c0c9;z-index:3;";
    const tiles = c.box("s4-furn", 0, 14, 64, 32);
    tiles.style.cssText += "background:repeating-conic-gradient(#e6ddd0 0 25%, #f1ebe2 0 50%) 0 0/calc(var(--u)*6px) calc(var(--u)*6px);z-index:0;";
    c.zone({ id: "kitchen", x: 0, y: 14, w: 64, h: 33, spots: [[18, 38], [42, 38]] });

    // Two café tables, two seats each (pair A on the left, pair B on the right)
    c.box("s4-table s4-round s4-furn", 18, 63, 16, 12);
    c.box("s4-table s4-round s4-furn", 66, 63, 16, 12);
    const SEATS = { A1: 12, A2: 40, B1: 60, B2: 88 };
    Object.keys(SEATS).forEach(id => c.zone({ id, x: SEATS[id] - 8, y: 60, w: 16, h: 20, spots: [[SEATS[id], 73]], cap: 1, swap: true, chair: true }));
    const links = { A: c.box("s4-link", 14, 53, 24, 6), B: c.box("s4-link", 62, 53, 24, 6) };
    c.prop("plant", 84, 30, 13, 12).style.zIndex = "50";

    // Hungry people show their interest after eating. Start seated in the wrong pairs.
    const h1 = c.person({ who: "quiet2", mood: "sad", need: "food", zone: "A1", data: { hungry: true, interest: "chat" } });
    const x = c.person({ who: "team1", need: "idea", zone: "A2", data: { interest: "idea" } });
    const y = c.person({ who: "caller", need: "chat", zone: "B1", data: { interest: "chat" } });
    const h2 = c.person({ who: "team4", mood: "sad", need: "food", zone: "B2", data: { hungry: true, interest: "idea" } });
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
          links[pair].innerHTML = icon(i) + icon("chat").replace(ICON_BODY.chat, '<path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/>') + icon(i);
          c.setMood(seated(pair + "1"), "happy"); c.setMood(seated(pair + "2"), "happy");
        }
      });
    }
    function feed(p) {
      if (!p.data.hungry) return;
      p.data.hungry = false;
      c.setNeed(p, p.data.interest);
      c.setMood(p, "happy");
    }

    return {
      onMove(p, z) {
        const id = z ? z.id : null;
        if (id === "kitchen") {
          if (p.data.hungry) {
            c.say(p, "Mince pie!");
            c.later(() => { feed(p); updateLinks(); c.check(); }, 500);
          } else c.say(p, "Just browsing.");
        } else if (id) {
          updateLinks();
          const st = pairState(id[0]);
          if (p.data.hungry) c.say(p, "Can't chat… need pie.");
          else if (st === "mismatch") { c.say(p, "Um… so…"); c.setMood(p, "wow"); }
        } else {
          updateLinks();
          c.say(p, p.data.hungry ? "So hungry…" : "Where do I sit?");
        }
      },
      isSolved: () => all.every(p => !p.data.hungry) && pairState("A") === "match" && pairState("B") === "match",
      onSolved() { return 2800; },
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
    const banner = c.box("s4-paper", 34, 3, 60, 9, "Workshop tonight");
    banner.style.cssText += "display:grid;place-items:center;font-size:max(14px, calc(var(--u)*3.6px));font-weight:900;z-index:6;";
    c.prop("flipchart", 40, 16, 20, 11).style.zIndex = "5";
    c.box("s4-rug s4-furn", 8, 34, 84, 50);
    c.prop("lamp", 3, 22, 14, 12).style.zIndex = "5";
    c.prop("lamp", 83, 76, 14, 12).style.zIndex = "5";

    // Six seats in a ring; the bottom-left one (k=1) is empty.
    const RING = [[66, 78], [34, 78], [16, 60], [34, 43], [66, 43], [84, 60]];
    RING.forEach(([sx, sy], k) =>
      c.zone({ id: "seat" + k, x: sx - 10, y: sy - 13, w: 20, h: 17, spots: [[sx, sy]], cap: 1, chair: true }));
    // Everyone you helped today turns up.
    const WHO = ["staff", null, "quiet1", "team2", "caller", "quiet2"];
    const crowd = [];
    WHO.forEach((w, k) => { if (w) crowd.push(c.person({ who: w, need: "idea", zone: "seat" + k })); });

    const sam = c.person({ who: "sam", x: -12, y: 90, need: "idea", lanyard: "Visitor" });
    const seatedSam = () => sam.zone && sam.zone.id.indexOf("seat") === 0;

    return {
      onEnter() {
        c.later(() => c.walkTo(sam, 12, 90, () => c.say(sam, "Hi! Is this the workshop?")), 50);
      },
      onMove(p, z) {
        if (p === sam && !z) c.say(sam, "Where do I go?");
        else if (p !== sam && !z) c.say(p, "Stretching my legs.");
      },
      onBlocked(p, z, other) {
        if (other) c.say(other, "This seat's taken!");
        if (p === sam) c.setMood(sam, "wow");
      },
      isSolved: seatedSam,
      onSolved() {
        sam.lanyardEl.textContent = "★ " + NAME;
        sam.lanyardEl.classList.add("s4-star");
        c.setMood(sam, "happy");
        crowd.forEach((p, k) => c.later(() => { c.setMood(p, "happy"); c.say(p, "Hi" + (GIVEN ? " " + GIVEN : "") + "!", 1800); }, 150 * k));
        return 3400;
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
