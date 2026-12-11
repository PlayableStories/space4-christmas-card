/*
  EXAMPLE SETTINGS: Tidy the Shelf, made for The People's Letters,
  a worker-owned co-operative bookshop in Bethnal Green.
  The real card: https://playablestories.github.io/peoples-letter/
*/
window.CARD = {
  // The charity your card points to. "url" should be the charity's OWN donation page
  // (for example their JustGiving or website donate page). Leave it "" until you have one.
  charity: {
    name: "The People's Letters",
    url: "https://peoplesletters.org/",
    why: "A worker-owned co-operative bookshop and community hub in Bethnal Green, built on diversity and collective care. They're aiming to sell 2,000 books before the year ends, and they've already sold over 1,000. Would you join them?",
    // Optional: the button's text and the small print under it.
    // Leave "" for "Give to <name>" and "Opens the charity's own donation page…".
    button: "Buy a book",
    note: "Opens The People's Letters website. Every book you buy is a little gift to the shop, whenever you feel like it."
  },

  // Used when the link doesn't say who the card is to / from.
  // (Make personalised links with make-link.html.)
  defaults: {
    to: "you",
    from: "a friend",
    message: "Merry Christmas! I made you a little game instead of a card.\nPlay it to the end — there's something waiting for you."
  },

  // Colours of the card. Any CSS colour works.
  colours: {
    ground: "#1d3b2a",   // the table the envelope sits on
    envelope: "#fbfaf7", // the white envelope
    accent: "#c41e3a",   // wax seal and buttons
    ink: "#1f1f1f"       // writing on paper
  },

  // Link to the template people can fork to make their own card. Leave "" to hide the link.
  templateUrl: "https://github.com/PlayableStories/PlayableWishes",

  // Small credit line on the last screen. Leave text "" to hide it.
  credit: { text: "Made at Playable Stories", url: "https://github.com/PlayableStories" }
};
