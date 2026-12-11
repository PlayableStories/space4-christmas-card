# Rules for AI coding agents

This repo is a Christmas card that is a small browser game.
The envelope is finished. The person you're helping is making the
game inside it.

## Only edit these
- game.js: the game
- card.config.js: charity (including the button text and small
  print: charity.button, charity.note), message, colours
- assets/: images, sounds, fonts the game uses, and preview.jpg,
  the link-preview picture

Do not edit index.html, shell.js, style.css or make-link.html
unless the person explicitly asks. Two exceptions: you may add a
library's <script> tag to index.html, as described under Constraints,
and you may change the link-preview tags (marked LINK PREVIEW) at the
top of index.html and make-link.html, as described in TECHNICAL.md.

## The contract
game.js must define a global function startGame(stage, cardComplete).
- Draw everything inside `stage` (a positioned box). Never touch
  elements outside it.
- Call cardComplete() once, when the player reaches the end.
- Optionally return a function that stops timers, animation loops
  and sounds.
- Put the game's CSS in a <style> element appended to stage, with
  class names prefixed so nothing leaks.

For a working example, read examples/light-the-tree/game.js.
For a richer one (tap-to-move, scoring rules, decorations), read
examples/tidy-the-shelf/game.js.

## Constraints
- No build step: no npm, bundlers, frameworks or TypeScript.
  The site is served as plain files on GitHub Pages.
- Plain JavaScript in a classic script, not ES modules.
- A library is fine only as one <script> tag from cdnjs.cloudflare.com
  or cdn.jsdelivr.net, pinned to an exact version, added to
  index.html just before game.js. Say so when you add one.
- Phone first: taps and pointer events, no keyboard required.
  Read stage.clientWidth/clientHeight and handle resize.
- About 1–2 minutes to play. There must always be a way to reach
  the end.
- Asset paths are relative, e.g. "assets/book.png".

## Testing
- Quick check: open index.html in a browser.
- If the game loads files from assets/ with fetch, or anything fails
  over file://, run: python3 -m http.server 8000
  then open http://localhost:8000/?to=Sam&from=Ali
- Before finishing, check that the whole flow works: envelope,
  letter, game, thank-you screen.

## Working style
Before writing code, agree with the person on: the charity, the
feeling the player should have, the mechanic, and how the game ends.
Build the smallest playable version first, then improve it.
The person may not be technical. Explain what you're doing in plain
words, and when you've finished, tell them how to save their work
(merge the pull request, or push to main).
