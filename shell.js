/*
  THE ENVELOPE — you don't need to edit this file.
  It reads card.config.js and the link (?to=…&from=…&msg=…), runs the screens,
  and hands the game box to startGame() in game.js.
*/
{
  const C = window.CARD || {};
  const d = C.defaults || {};
  const ch = C.charity || {};
  const q = new URLSearchParams(location.search);
  const pick = (k, fallback) => (q.get(k) || "").trim().slice(0, 500) || fallback;

  const to = pick("to", d.to || "you");
  const from = pick("from", d.from || "a friend");
  const msg = pick("msg", d.message || "");

  // Colours from the config
  for (const [k, v] of Object.entries(C.colours || {})) {
    document.documentElement.style.setProperty("--" + k, v);
  }

  // Fill text (always as text, never as HTML)
  const fill = (sel, text) => document.querySelectorAll(sel).forEach(el => { el.textContent = text; });
  fill("[data-to]", to);
  fill("[data-from]", from);
  fill("[data-msg]", msg);
  fill("[data-charity]", ch.name || "their chosen charity");
  fill("[data-why]", ch.why || "");
  document.title = "A card for " + to;

  const $ = sel => document.querySelector(sel);

  function show(name) {
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
    const f = document.querySelector('[data-panel="' + name + '"] [data-focus]');
    if (f) f.focus({ preventScroll: true });
  }

  // 1 → 2: open the envelope
  $("#seal").addEventListener("click", () => {
    $("#env").classList.add("open");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => show("letter"), reduce ? 0 : 900);
  });

  // 2 → 3: start the game
  const stage = $("#stage");
  let stopGame = null;
  let finished = false;

  function halt() {
    if (typeof stopGame === "function") { try { stopGame(); } catch (e) { console.error(e); } }
    stopGame = null;
  }

  function startCard() {
    halt();
    finished = false;
    stage.innerHTML = "";
    show("game");
    if (typeof window.startGame !== "function") {
      const p = document.createElement("p");
      p.className = "err";
      p.textContent = "No game found. game.js needs a function called startGame(stage, cardComplete).";
      stage.append(p);
      return;
    }
    try {
      stopGame = window.startGame(stage, cardComplete);
    } catch (e) {
      console.error(e);
      const p = document.createElement("p");
      p.className = "err";
      p.textContent = "The game hit an error: " + e.message;
      stage.append(p);
    }
  }

  // 3 → 4: the game calls this when it ends
  function cardComplete() {
    if (finished) return;
    finished = true;
    halt();
    setTimeout(() => show("reveal"), 400);
  }
  window.cardComplete = cardComplete;

  $("#play").addEventListener("click", startCard);
  $("#again").addEventListener("click", startCard);
  $("#skip").addEventListener("click", cardComplete);

  // Reveal screen links
  const donate = $("#donate");
  const note = $("#donate-note");
  if (ch.url) {
    donate.href = ch.url;
    donate.textContent = ch.button || "Give to " + (ch.name || "the charity");
    if (ch.note) note.textContent = ch.note;
  } else { donate.hidden = true; note.hidden = true; $("#nolink").hidden = false; }

  const mine = $("#mine");
  if (C.templateUrl) mine.href = C.templateUrl; else mine.hidden = true;

  const credit = $("#credit");
  if (C.credit && C.credit.text) {
    credit.textContent = C.credit.text;
    if (C.credit.url) credit.href = C.credit.url; else credit.removeAttribute("target");
  } else credit.hidden = true;
}
