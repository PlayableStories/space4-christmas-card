Put your game's images, sounds and fonts here. Refer to them as assets/filename.

## Swapping placeholder art for real drawings

The game draws everything in code as placeholder shapes. To use hand-drawn
or AI-generated art, add images here and fill in the `ART` settings at the
top of `game.js`. Anything you leave empty keeps its placeholder.

### Rooms: `ART.rooms`
One top-down (2.5D, seen from slightly above) drawing per room, with the
furniture but **no people**. Portrait, about 4:5, e.g. 1040 × 1320 px.
When a room image is set, the placeholder furniture for that room is hidden;
people, speech bubbles and fairy lights still sit on top.

Keep the furniture roughly where the placeholders are, because the seats and
drop areas are positioned in `game.js` (as % of the room). Take a screenshot
of the placeholder room and draw over it, and everything will line up.

    rooms/doorway.png   rooms/cowork.png   rooms/meeting.png
    rooms/kitchen.png   rooms/workshop.png

### People: `ART.people`
One drawing per character in `CAST` (staff, sam, quiet1, quiet2, caller,
team1–4), feet at the bottom centre, transparent background, e.g.
400 × 480 px PNG. Optionally one image per mood:

    sam: { calm: "assets/people/sam.png", happy: "assets/people/sam-happy.png",
           sad: "assets/people/sam-sad.png" }

Moods used: calm, happy, sad, loud, wow.
