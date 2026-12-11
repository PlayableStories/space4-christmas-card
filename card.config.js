/*
  CARD SETTINGS — change these to make the card yours.
  This file and game.js are the only two files you need to touch.
*/
window.CARD = {
  // The charity your card points to. "url" should be the charity's OWN donation page
  // (for example their JustGiving or website donate page). Leave it "" until you have one.
  charity: {
    // PLACEHOLDER: Space4 uses this end screen for its events page, not a charity.
    name: "Space4",
    url: "https://example.com/space4-events", // PLACEHOLDER: same as space4.eventsUrl below
    why: "PLACEHOLDER: A co-working space where people actually say hello. Come and meet us.",
    // Optional: the button's text (e.g. "Buy a book") and the small print under it.
    // Leave "" for "Give to <name>" and "Opens the charity's own donation page…".
    button: "Come and join us at an event",
    note: "Opens the Space4 events page."
  },

  // Used when the link doesn't say who the card is to / from.
  // (Make personalised links with make-link.html.)
  defaults: {
    to: "you",
    from: "Space4",
    message: "PLACEHOLDER: Merry Christmas from all of us at Space4!\nThere's a seat with your name on it. Play to the end to find it."
  },

  // Colours of the card. Any CSS colour works.
  colours: {
    ground: "#1d3b2a",   // the table the envelope sits on
    envelope: "#fbfaf7", // the white envelope
    accent: "#c41e3a",   // wax seal and buttons
    ink: "#1f1f1f"       // writing on paper
  },

  // Space4 game settings.
  // CHANGE THIS: the "Come and join us at an event" button in the game's finale links here.
  space4: {
    eventsUrl: "https://example.com/space4-events" // PLACEHOLDER
  },

  // Link to the template people can fork to make their own card. Leave "" to hide the link.
  templateUrl: "https://github.com/PlayableStories/PlayableWishes",

  // Small credit line on the last screen. Leave text "" to hide it.
  credit: { text: "Made at Playable Stories", url: "https://github.com/PlayableStories" }
};
