// server.js
// A small Express server for the Card Choice demo.
// It serves the front end from public/ and answers a few API requests
// using the preset data in data.json.

const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;

// Read the preset data one time when the server starts.
const data = JSON.parse(fs.readFileSync(path.join(__dirname, "data.json"), "utf8"));

// Let Express read JSON request bodies.
app.use(express.json());

// Serve index.html, style.css and app.js.
app.use(express.static(path.join(__dirname, "public")));

// ---------- Helper functions ----------

// Find a card by its id ("A", "B" or "C").
function findCard(id) {
  for (let i = 0; i < data.cards.length; i++) {
    if (data.cards[i].id === id) {
      return data.cards[i];
    }
  }
  return null;
}

// Find a store by its id (for example "campus-cafe").
function findStore(id) {
  for (let i = 0; i < data.stores.length; i++) {
    if (data.stores[i].id === id) {
      return data.stores[i];
    }
  }
  return null;
}

// Build the status info for a store (used by the warning bar, chip and status box).
function getStatus(store) {
  if (store.status === "unverified") {
    return {
      verified: false,
      text: "Category not verified",
      chip: "Category not verified"
    };
  }
  return {
    verified: true,
    text: store.categoryLabel + " confirmed",
    chip: store.categoryLabel + " · Checked by app"
  };
}

// Work out what one card earns at one store.
// Returns the card plus: rate (a number), rateLabel ("3%"), rateText ("cash back on dining"),
// bigLabel and unitShort (the big number and small words on the suggested card).
function cardAtStore(card, store) {
  const isDining = store.status === "confirmed" && store.category === "dining";
  const isFlat = card.diningRate === card.otherRate;

  // Only count the dining rate when the app has confirmed it is dining.
  let rate = card.otherRate;
  if (isDining) {
    rate = card.diningRate;
  }

  let rateLabel = "";  // used in the comparison list
  let bigLabel = "";   // the big number on the suggested card
  let rateText = "";
  let unitShort = "";

  if (card.type === "points") {
    rateLabel = rate + " points";
    bigLabel = rate + "x";
    rateText = "per dollar on all purchases";
    unitShort = "travel points";
  } else {
    rateLabel = rate + "%";
    bigLabel = rate + "%";
    unitShort = "cash back";
    if (isFlat) {
      rateText = "cash back on all purchases";
    } else if (isDining) {
      rateText = "cash back on dining";
    } else if (store.status === "unverified") {
      // Never promise the dining bonus when the category is not verified.
      rateText = "cash back · 3% only if it counts as dining";
    } else {
      rateText = "cash back on this purchase";
    }
  }

  return {
    id: card.id,
    name: card.name,
    last4: card.last4,
    type: card.type,
    color: card.color,
    rate: rate,
    rateLabel: rateLabel,
    bigLabel: bigLabel,
    rateText: rateText,
    unitShort: unitShort
  };
}

// ---------- API routes ----------

// All cards.
app.get("/api/cards", function (req, res) {
  res.json(data.cards);
});

// Make text easy to compare: lowercase and without accents ("Café" -> "cafe").
function simplify(text) {
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

// All stores, or only the ones that match a search.
// Example: GET /api/stores?q=cafe
app.get("/api/stores", function (req, res) {
  let search = "";
  if (req.query.q) {
    search = simplify(req.query.q.trim());
  }

  if (search === "") {
    res.json(data.stores);
    return;
  }

  // Keep stores whose name or category has the search text in it.
  const matches = [];
  for (let i = 0; i < data.stores.length; i++) {
    const store = data.stores[i];
    const name = simplify(store.name);
    const category = simplify(store.categoryLabel);
    if (name.includes(search) || category.includes(search)) {
      matches.push(store);
    }
  }
  res.json(matches);
});

// Rough distance in meters between two points.
// Good enough for "is the user standing at this store?".
function distanceInMeters(lat1, lng1, lat2, lng2) {
  const metersPerDegree = 111000;
  const dLat = (lat2 - lat1) * metersPerDegree;
  const dLng = (lng2 - lng1) * metersPerDegree * Math.cos((lat1 * Math.PI) / 180);
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

// The store the user is standing at, if any.
// Example: GET /api/nearby?lat=30.6152&lng=-96.3405
// A real app would send the phone's GPS location here.
app.get("/api/nearby", function (req, res) {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const maxDistance = 100; // meters

  let closest = null;
  let closestDistance = maxDistance;

  for (let i = 0; i < data.stores.length; i++) {
    const store = data.stores[i];
    // Online stores have no location.
    if (store.lat === undefined) {
      continue;
    }
    const d = distanceInMeters(lat, lng, store.lat, store.lng);
    if (d <= closestDistance) {
      closest = store;
      closestDistance = d;
    }
  }

  res.json({ store: closest });
});

// Pretend locations for the demo (picked on the Preferences screen).
app.get("/api/locations", function (req, res) {
  res.json(data.demoLocations);
});

// Suggest a card for a store.
// Body: { storeId, preference } where preference is "cashback" or "points".
// For a store we don't know, send { storeName } instead of storeId.
app.post("/api/recommend", function (req, res) {
  const storeId = req.body.storeId;
  let preference = req.body.preference;
  if (preference !== "points") {
    preference = "cashback";
  }

  let store = findStore(storeId);
  let unknownStore = false;

  if (store === null) {
    if (!req.body.storeName) {
      res.status(404).json({ error: "Store not found" });
      return;
    }
    // A store that isn't in our list: we can't check its category.
    unknownStore = true;
    store = {
      id: null,
      name: req.body.storeName,
      icon: "bag",
      category: "unknown",
      categoryLabel: "Unknown",
      status: "unverified"
    };
  }

  // The recommendation rules (same order as in CLAUDE.md).
  let suggestedId = "";
  let reason = "";
  let note = "";

  if (preference === "points") {
    // Rule 1: the user wants travel points.
    suggestedId = "C";
    reason = "Earns travel points, which matches your goal.";
    note = "Points value in dollars isn't shown";
  } else if (store.status === "confirmed" && store.category === "dining") {
    // Rule 2: dining is confirmed, so Card A's 3% applies.
    suggestedId = "A";
    reason = "Dining confirmed by the app.";
    note = "Card A's 3% bonus applies to confirmed dining";
  } else if (store.status === "unverified") {
    // Rule 3: we can't be sure it is dining, so pick the safe flat rate.
    suggestedId = "B";
    reason = "A flat rate without a category bonus.";
    note = "Suggested while category is unverified";
    if (unknownStore) {
      note = "This store isn't in our list, so we picked a flat rate";
    }
  } else {
    // Rule 4: not dining, so 1.5% beats Card A's 1%.
    suggestedId = "B";
    reason = "1.5% on everything beats Card A's 1% here.";
    note = "No dining bonus applies to this purchase";
  }

  // Work out every card's rate at this store.
  const allCards = [];
  for (let i = 0; i < data.cards.length; i++) {
    allCards.push(cardAtStore(data.cards[i], store));
  }

  // Sort best first: the suggested card on top, then cash back cards by rate,
  // then points cards (we can't compare points to dollars).
  function score(c) {
    if (c.id === suggestedId) {
      return 1000;
    }
    if (c.type === "points") {
      return 0;
    }
    return c.rate;
  }
  allCards.sort(function (a, b) {
    return score(b) - score(a);
  });

  res.json({
    store: store,
    status: getStatus(store),
    suggested: cardAtStore(findCard(suggestedId), store),
    reason: reason,
    note: note,
    allCards: allCards
  });
});

// Start the server. "0.0.0.0" lets a phone on the same Wi-Fi connect.
app.listen(PORT, "0.0.0.0", function () {
  console.log("Card Choice demo running at http://localhost:" + PORT);
});
