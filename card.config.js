/*
  CARD SETTINGS — change these to make the card yours.
  This file and game.js are the only two files you need to touch.
*/
window.CARD = {
  // The charity your card points to. "url" should be the charity's OWN donation page
  // (for example their JustGiving or website donate page). Leave it "" until you have one.
  charity: {
    // Space4 uses this end screen for a WhatsApp contact button, not a charity.
    // (The events link is in the game's finale: space4.eventsUrl below.)
    name: "Space4",
    url: "https://wa.me/447756531666", // the thank-you screen button opens WhatsApp
    why: "There\u2019s always a seat for you here.",
    // Optional: the button's text (e.g. "Buy a book") and the small print under it.
    // Leave "" for "Give to <name>" and "Opens the charity's own donation page…".
    button: "More details? Chat or call us on WhatsApp",
    note: "Opens WhatsApp."
  },

  // Used when the link doesn't say who the card is to / from.
  // (Make personalised links with make-link.html.)
  defaults: {
    to: "friend", // the letter reads "Dear friend," when the link has no name
    from: "Space4",
    message: "Some Christmas cards are made to be read.\nThis one is made to be played.\n\nA little festive fun from all of us at Space4."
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
    eventsUrl: "https://space4.tech/events/"
  },

  // Link to the template people can fork to make their own card. Leave "" to hide the link.
  templateUrl: "https://github.com/PlayableStories/PlayableWishes",

  // Small credit line on the last screen. Leave text "" to hide it.
  credit: { text: "Made at Playable Stories", url: "https://github.com/PlayableStories" }
};
