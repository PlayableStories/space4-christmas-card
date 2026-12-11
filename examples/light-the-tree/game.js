/*
  EXAMPLE GAME: Light the Tree
  Tap the five grey baubles to light them. When all five glow, a star
  appears on top and the card moves on to the thank-you screen.
  It follows the contract in AGENTS.md: startGame(stage, cardComplete).
*/

function startGame(stage, cardComplete) {
  // ===== THE GAME STARTS HERE =====
  // The envelope calls startGame when the player taps "Play your card".
  // Everything is drawn inside `stage`; nothing outside it is touched.
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COLOURS = ["#ffb703", "#ff7b54", "#ffd166", "#f4845f", "#ffc857"];
  const SPOTS = [[150, 125], [115, 195], [188, 205], [100, 290], [205, 295]];
  const TOTAL = SPOTS.length;

  // Styles live in the stage, and every class starts with "ltt-" so nothing leaks.
  const style = document.createElement("style");
  style.textContent = `
    .ltt-root { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center;
      background:linear-gradient(#0f2a1d, #1d3b2a); color:#fff; font:700 18px/1.3 Nunito, system-ui, sans-serif; }
    .ltt-count { margin:14px 0 0; padding:6px 16px; border-radius:999px; background:rgba(255,255,255,.14); }
    .ltt-svg { flex:1; width:100%; min-height:0; touch-action:manipulation; }
    .ltt-bauble { cursor:pointer; -webkit-tap-highlight-color:transparent; outline:none; }
    .ltt-bauble:focus-visible .ltt-ball { stroke:#fff; stroke-width:4; }
    .ltt-ball { fill:#9a9a9a; stroke:#6e6e6e; stroke-width:2; transform-box:fill-box; transform-origin:center; transition:opacity .4s; }
    .ltt-lit .ltt-ball { stroke:#fff3c4; }
    .ltt-lit.ltt-pop .ltt-ball { animation:ltt-pop .35s ease-out; }
    .ltt-dim .ltt-ball { opacity:.6; }
    .ltt-star { opacity:0; transform:scale(.4); transform-box:fill-box; transform-origin:center; transition:opacity .6s, transform .6s; }
    .ltt-star.ltt-on { opacity:1; transform:scale(1); }
    @keyframes ltt-pop { 50% { transform:scale(1.35); } }
  `;

  // A five-pointed star for the top of the tree.
  const star = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 10 : 24, a = -Math.PI / 2 + i * Math.PI / 5;
    star.push((150 + r * Math.cos(a)).toFixed(1) + "," + (42 + r * Math.sin(a)).toFixed(1));
  }

  // The SVG scales to any stage size through its viewBox, so resizing needs no extra code.
  const root = document.createElement("div");
  root.className = "ltt-root";
  root.innerHTML = `
    <p class="ltt-count" aria-live="polite">0 of ${TOTAL} lit</p>
    <svg class="ltt-svg" viewBox="0 0 300 380" preserveAspectRatio="xMidYMid meet" role="img" aria-label="A Christmas tree">
      <defs><filter id="ltt-glow" x="-1" y="-1" width="3" height="3">
        <feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter></defs>
      <rect x="132" y="318" width="36" height="42" rx="4" fill="#6b4226"/>
      <polygon points="150,180 45,325 255,325" fill="#1f7a3f"/>
      <polygon points="150,110 70,235 230,235" fill="#249049"/>
      <polygon points="150,55 95,155 205,155" fill="#2aa354"/>
      <polygon class="ltt-star" points="${star.join(" ")}" fill="#ffd54a" filter="url(#ltt-glow)"/>
      ${SPOTS.map(([x, y], i) => `
        <g class="ltt-bauble" data-i="${i}" tabindex="0" role="button" aria-label="Bauble ${i + 1}, not lit">
          <circle cx="${x}" cy="${y}" r="27" fill="transparent"/>
          <rect x="${x - 4}" y="${y - 20}" width="8" height="6" rx="1" fill="#c9b27c"/>
          <circle class="ltt-ball" cx="${x}" cy="${y}" r="15"/>
        </g>`).join("")}
    </svg>`;
  stage.append(style, root);

  const count = root.querySelector(".ltt-count");
  const baubles = [...root.querySelectorAll(".ltt-bauble")];
  let lit = 0;
  let finishTimer = null;

  function light(g) {
    if (g.classList.contains("ltt-lit") || lit === TOTAL) return;
    const ball = g.querySelector(".ltt-ball");
    ball.style.fill = COLOURS[g.dataset.i];
    ball.setAttribute("filter", "url(#ltt-glow)");
    g.classList.add("ltt-lit");
    if (!reduceMotion) g.classList.add("ltt-pop");
    g.setAttribute("aria-label", "Bauble " + (+g.dataset.i + 1) + ", lit");
    lit++;
    count.textContent = lit + " of " + TOTAL + " lit";
    if (lit === TOTAL) {
      // ===== THE GAME ENDS HERE =====
      // All baubles lit: show the star, then hand over to the thank-you screen.
      root.querySelector(".ltt-star").classList.add("ltt-on");
      count.textContent = "All " + TOTAL + " lit!";
      finishTimer = setTimeout(cardComplete, 1200);
    }
  }

  baubles.forEach(g => {
    g.addEventListener("click", () => light(g));
    // Taps are all the game needs; Enter and Space are a bonus for keyboard users.
    g.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); light(g); }
    });
  });

  // Twinkle: one interval dims a random lit bauble for a moment.
  // Skipped under prefers-reduced-motion.
  const twinkle = reduceMotion ? null : setInterval(() => {
    const on = baubles.filter(g => g.classList.contains("ltt-lit"));
    on.forEach(g => g.classList.remove("ltt-dim"));
    if (on.length) on[Math.floor(Math.random() * on.length)].classList.add("ltt-dim");
  }, 450);

  // ===== THE STOP FUNCTION =====
  // The envelope calls this when the game ends, is skipped or restarts.
  // It clears the twinkle interval and the pending finish timer.
  return function stopGame() {
    clearInterval(twinkle);
    clearTimeout(finishTimer);
  };
}
