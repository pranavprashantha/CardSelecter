// app.js — front end logic for the Card Choice demo.
// Shows one screen at a time and asks the backend which card to use.

// ---------- App state ----------
let preference = "cashback";       // "cashback" or "points" (set on the Preferences screen)
let stores = [];                   // every store, from GET /api/stores
let shortcutIds = ["campus-cafe", "corner-market-cafe", "online-shop"]; // stores on Home, in order
let recentIds = [];                // stores looked up recently (newest first)
let locations = [];                // pretend locations for the demo, from GET /api/locations
let locationIndex = 0;             // which pretend location we are at
let nearbyResult = null;           // the answer for the store we are standing at
let selectedStoreId = "";          // the shortcut row shown in blue
let editing = false;               // true while editing shortcuts
let lookupMode = "compare";        // "compare" = look up a store, "add" = add a shortcut
let lastResult = null;             // the last answer from POST /api/recommend
let compareBackTo = "screen-home"; // where the back arrow on the comparison screen goes
let payTimer = null;               // timer for the pretend payment

// ---------- Icons ----------
const CUP_ICON =
  '<svg viewBox="0 0 32 32" width="34" height="34">' +
  '<path d="M11 3c-1 1.5 1 2.5 0 4M15 3c-1 1.5 1 2.5 0 4M19 3c-1 1.5 1 2.5 0 4" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
  '<path d="M5 11h20v8a7 7 0 0 1-7 7h-6a7 7 0 0 1-7-7z" fill="currentColor"/>' +
  '<path d="M25 13h1.5a3.5 3.5 0 0 1 0 7H24" stroke="currentColor" stroke-width="2.4" fill="none"/>' +
  '</svg>';

const CART_ICON =
  '<svg viewBox="0 0 32 32" width="34" height="34">' +
  '<path d="M2 5h4l3 14h15l3-10H8" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>' +
  '<path d="M8 9h19l-3 10H10z" fill="currentColor"/>' +
  '<circle cx="11" cy="25" r="2.3" fill="currentColor"/><circle cx="22" cy="25" r="2.3" fill="currentColor"/>' +
  '</svg>';

const BAG_ICON =
  '<svg viewBox="0 0 32 32" width="32" height="32">' +
  '<path d="M11 11V9a5 5 0 0 1 10 0v2" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
  '<path d="M6 11h20l-1.5 16h-17z" fill="currentColor"/>' +
  '</svg>';

const FUEL_ICON =
  '<svg viewBox="0 0 32 32" width="32" height="32">' +
  '<rect x="6" y="4" width="14" height="24" rx="2" fill="currentColor"/>' +
  '<rect x="9" y="7" width="8" height="6" rx="1" fill="#FFFFFF"/>' +
  '<path d="M20 12h3a2 2 0 0 1 2 2v8a2 2 0 0 0 4 0V11l-3-4" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
  '</svg>';

const PIN_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16">' +
  '<path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z" fill="currentColor"/>' +
  '<circle cx="12" cy="9" r="2.6" fill="#FFFFFF"/>' +
  '</svg>';

const WARNING_ICON =
  '<svg viewBox="0 0 24 24" width="26" height="26">' +
  '<path d="M12 2L1 21h22z" fill="#111111"/>' +
  '<path d="M12 9v5" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>' +
  '<circle cx="12" cy="17.3" r="1.3" fill="#FFFFFF"/>' +
  '</svg>';

const CHECK_ICON =
  '<svg viewBox="0 0 24 24" width="24" height="24">' +
  '<circle cx="12" cy="12" r="11" fill="#FFFFFF"/>' +
  '<path d="M7 12.5l3.2 3.2L17 9" stroke="#0A45E0" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
  '</svg>';

const CONTACTLESS_ICON =
  '<svg viewBox="0 0 48 48" width="56" height="56">' +
  '<path d="M16 14c4 6 4 14 0 20M23 10c6 8 6 20 0 28M30 6c8 10 8 26 0 36" stroke="currentColor" stroke-width="3.2" fill="none" stroke-linecap="round"/>' +
  '</svg>';

const BIG_CHECK_ICON =
  '<svg viewBox="0 0 48 48" width="56" height="56">' +
  '<circle cx="24" cy="24" r="22" fill="#0A45E0"/>' +
  '<path d="M14 25l7 7 13-14" stroke="#FFFFFF" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
  '</svg>';

// ---------- Helpers ----------

// Show one screen and hide all the others.
function showScreen(id) {
  const screens = document.querySelectorAll(".screen");
  for (let i = 0; i < screens.length; i++) {
    if (screens[i].id === id) {
      screens[i].classList.remove("hidden");
      screens[i].scrollTop = 0;
    } else {
      screens[i].classList.add("hidden");
    }
  }
}

// Pick the icon for a store.
function iconFor(store) {
  if (store.icon === "cart") {
    return CART_ICON;
  }
  if (store.icon === "bag") {
    return BAG_ICON;
  }
  if (store.icon === "fuel") {
    return FUEL_ICON;
  }
  return CUP_ICON;
}

// Find a store in our list by id.
function findStore(id) {
  for (let i = 0; i < stores.length; i++) {
    if (stores[i].id === id) {
      return stores[i];
    }
  }
  return null;
}

// Is this store on the Home screen?
function isShortcut(id) {
  return shortcutIds.indexOf(id) !== -1;
}

// Make the little card picture used in lists.
function miniCardHtml(color) {
  return '<div class="mini-card" style="background:' + color + '"><div class="mini-chip"></div></div>';
}

// Ask the backend which card to use at a store.
// Pass a storeId for a known store, or a name for a store we don't know.
async function getRecommendation(storeId, storeName) {
  const response = await fetch("/api/recommend", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: storeId, storeName: storeName, preference: preference })
  });
  return await response.json();
}

// ---------- Screen 1: Home ----------

// Build one row per shortcut.
function renderStoreList() {
  const list = document.getElementById("store-list");
  list.innerHTML = "";

  for (let i = 0; i < shortcutIds.length; i++) {
    const store = findStore(shortcutIds[i]);
    if (store === null) {
      continue;
    }

    const row = document.createElement("div");
    row.className = "row";
    if (store.id === selectedStoreId && !editing) {
      row.className = "row selected";
    }

    // While editing, each row gets a remove button and a move-up button.
    let removeButton = "";
    let upButton = "";
    if (editing) {
      row.className = "row editing";
      removeButton = '<button class="remove-button" aria-label="Remove ' + store.name + '">−</button>';
      if (i > 0) {
        upButton = '<button class="move-button" aria-label="Move ' + store.name + ' up">↑</button>';
      }
    }

    row.innerHTML =
      removeButton +
      '<span class="row-icon">' + iconFor(store) + "</span>" +
      '<span class="row-text">' +
      '<span class="row-title">' + store.name + "</span>" +
      '<span class="row-sub">Check rewards</span>' +
      "</span>" +
      upButton;

    if (editing) {
      row.querySelector(".remove-button").addEventListener("click", function () {
        shortcutIds.splice(i, 1);
        renderStoreList();
        renderNearby();
      });
      if (i > 0) {
        row.querySelector(".move-button").addEventListener("click", function () {
          // Swap this shortcut with the one above it.
          const above = shortcutIds[i - 1];
          shortcutIds[i - 1] = shortcutIds[i];
          shortcutIds[i] = above;
          renderStoreList();
        });
      }
    } else {
      row.setAttribute("role", "button");
      row.setAttribute("tabindex", "0");
      row.addEventListener("click", function () {
        openStore(store.id);
      });
    }

    list.appendChild(row);
  }

  if (shortcutIds.length === 0 && !editing) {
    list.innerHTML = '<p class="helper">No shortcuts yet. Tap Edit to add the stores you visit often.</p>';
  }
}

// Turn edit mode on or off.
function setEditing(on) {
  editing = on;
  document.getElementById("edit-button").textContent = editing ? "Done" : "Edit";
  if (editing) {
    document.getElementById("add-shortcut").classList.remove("hidden");
  } else {
    document.getElementById("add-shortcut").classList.add("hidden");
  }
  renderStoreList();
}

// Tapping a store row: highlight it, ask the backend, then show the suggested card.
async function openStore(storeId) {
  selectedStoreId = storeId;
  renderStoreList();

  const result = await getRecommendation(storeId);
  lastResult = result;
  showSuggested(result);
}

// ---------- "Near you" card on Home ----------

// Ask the backend which store we are standing at, then get its answer.
async function checkNearby() {
  const here = locations[locationIndex];
  nearbyResult = null;

  if (here) {
    const response = await fetch("/api/nearby?lat=" + here.lat + "&lng=" + here.lng);
    const answer = await response.json();
    if (answer.store !== null) {
      nearbyResult = await getRecommendation(answer.store.id);
    }
  }
  renderNearby();
}

// Draw the "Near you" card (or hide it if we are not at a store).
function renderNearby() {
  const box = document.getElementById("nearby");
  if (nearbyResult === null) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }

  const result = nearbyResult;
  const card = result.suggested;

  let warning = "";
  if (!result.status.verified) {
    warning = '<span class="nearby-warning">⚠ Category not verified</span>';
  }

  let addButton = "";
  if (!isShortcut(result.store.id)) {
    addButton = '<button class="text-button nearby-add" id="nearby-add">+ Add to shortcuts</button>';
  }

  box.innerHTML =
    '<button class="nearby-card" id="nearby-open">' +
    '<span class="nearby-top">' + PIN_ICON + " Near you · " + result.store.name + "</span>" +
    '<span class="nearby-main">' +
    miniCardHtml(card.color) +
    '<span class="nearby-text">' +
    '<span class="nearby-answer">Use ' + card.name + "</span>" +
    '<span class="nearby-rate"><b>' + card.rateLabel + "</b> " + card.rateText + "</span>" +
    warning +
    "</span>" +
    "</span>" +
    "</button>" +
    addButton;
  box.classList.remove("hidden");

  document.getElementById("nearby-open").addEventListener("click", function () {
    lastResult = result;
    showSuggested(result);
  });

  if (addButton !== "") {
    document.getElementById("nearby-add").addEventListener("click", function () {
      shortcutIds.push(result.store.id);
      renderStoreList();
      renderNearby();
    });
  }
}

// ---------- Screen 2: Suggested card ----------

function showSuggested(result) {
  document.getElementById("suggest-store").textContent = result.store.name;

  // Status bar: gray warning if not verified, blue if confirmed.
  const pill = document.getElementById("suggest-status");
  if (result.status.verified) {
    pill.className = "status-pill ok";
    pill.innerHTML = CHECK_ICON + "<span>" + result.status.text + "</span>";
  } else {
    pill.className = "status-pill warning";
    pill.innerHTML = WARNING_ICON + "<span>" + result.status.text + "</span>";
  }

  // Big card (always the dark style from the mockup)
  document.getElementById("suggest-card-name").textContent = result.suggested.name;
  document.getElementById("suggest-rate").textContent = result.suggested.bigLabel;
  document.getElementById("suggest-unit").textContent = result.suggested.unitShort;
  document.getElementById("suggest-last4").textContent = "•••• " + result.suggested.last4;

  // Reason and info box
  document.getElementById("suggest-reason").textContent = result.reason;
  const noteBox = document.getElementById("suggest-note-box");
  if (result.note === "") {
    noteBox.classList.add("hidden");
  } else {
    noteBox.classList.remove("hidden");
    document.getElementById("suggest-note").textContent = result.note;
  }

  document.getElementById("suggest-pay").textContent = "Pay with " + result.suggested.name;

  showScreen("screen-suggest");
}

// ---------- Screen 3: Choose a store (search) ----------

// Open the search screen. mode is "compare" or "add".
function openLookup(mode) {
  lookupMode = mode;
  if (mode === "add") {
    document.getElementById("lookup-title").textContent = "Add a shortcut";
  } else {
    document.getElementById("lookup-title").textContent = "Choose a store";
  }
  document.getElementById("store-search").value = "";
  showScreen("screen-lookup");
  showSearchResults();
}

// Show results for whatever is typed in the search box.
async function showSearchResults() {
  const text = document.getElementById("store-search").value.trim();
  const label = document.getElementById("results-label");
  let results = [];

  if (text === "") {
    // Nothing typed: show recent stores, or every store if there are no recents.
    if (recentIds.length > 0 && lookupMode === "compare") {
      label.textContent = "Recent";
      for (let i = 0; i < recentIds.length; i++) {
        results.push(findStore(recentIds[i]));
      }
    } else {
      label.textContent = "All stores";
      results = stores;
    }
  } else {
    label.textContent = "Results";
    const response = await fetch("/api/stores?q=" + encodeURIComponent(text));
    results = await response.json();

    // If the user kept typing while we waited, a newer search will draw the list.
    if (document.getElementById("store-search").value.trim() !== text) {
      return;
    }
  }

  const list = document.getElementById("search-results");
  list.innerHTML = "";

  for (let i = 0; i < results.length; i++) {
    const store = results[i];

    let sub = store.categoryLabel;
    if (store.status === "unverified") {
      sub = "Category not verified";
    }
    if (lookupMode === "add" && isShortcut(store.id)) {
      sub = "Already a shortcut";
    }

    const row = document.createElement("button");
    row.className = "result-row";
    row.innerHTML =
      '<span class="result-icon">' + iconFor(store) + "</span>" +
      '<span class="row-text">' +
      '<span class="result-title">' + store.name + "</span>" +
      '<span class="result-sub">' + sub + "</span>" +
      "</span>";
    row.addEventListener("click", function () {
      pickStore(store.id);
    });
    list.appendChild(row);
  }

  // Nothing matched: still give an answer (a safe flat rate) for an unknown store.
  if (results.length === 0) {
    if (lookupMode === "add") {
      list.innerHTML = '<p class="helper">No stores found.</p>';
    } else {
      const row = document.createElement("button");
      row.className = "result-row";
      row.innerHTML =
        '<span class="result-icon">?</span>' +
        '<span class="row-text">' +
        '<span class="result-title">Use "' + text + '" anyway</span>' +
        '<span class="result-sub">We\'ll suggest a flat-rate card</span>' +
        "</span>";
      row.addEventListener("click", async function () {
        const result = await getRecommendation(null, text);
        lastResult = result;
        showComparison(result, "screen-lookup");
      });
      list.appendChild(row);
    }
  }
}

// Tapping a search result.
async function pickStore(storeId) {
  if (lookupMode === "add") {
    if (!isShortcut(storeId)) {
      shortcutIds.push(storeId);
    }
    renderStoreList();
    renderNearby();
    showScreen("screen-home");
    return;
  }

  // Remember it as a recent store (newest first, no repeats, at most 4).
  const oldSpot = recentIds.indexOf(storeId);
  if (oldSpot !== -1) {
    recentIds.splice(oldSpot, 1);
  }
  recentIds.unshift(storeId);
  if (recentIds.length > 4) {
    recentIds.pop();
  }

  const result = await getRecommendation(storeId);
  lastResult = result;
  showComparison(result, "screen-lookup");
}

// ---------- Screen 4: Card comparison ----------

function showComparison(result, backTo) {
  compareBackTo = backTo;

  document.getElementById("compare-store").textContent = result.store.name;

  // Category chip
  const chip = document.getElementById("compare-chip");
  chip.textContent = result.status.chip;
  if (result.status.verified) {
    chip.className = "chip";
  } else {
    chip.className = "chip warning";
  }

  // Card list. The first card is the best one (the backend sorts them).
  // Tapping any card opens the pay sheet for that card.
  const list = document.getElementById("compare-list");
  list.innerHTML = "";
  for (let i = 0; i < result.allCards.length; i++) {
    const card = result.allCards[i];

    const row = document.createElement("button");
    row.className = "card-row";
    let tag = "";
    if (card.id === result.suggested.id) {
      row.className = "card-row best";
      tag = '<span class="best-tag">Best</span>';
    }

    row.innerHTML =
      miniCardHtml(card.color) +
      "<span>" +
      '<span class="card-row-name">' + card.name + tag + "</span>" +
      '<span class="card-row-rate"><b>' + card.rateLabel + "</b> " + card.rateText + "</span>" +
      '<span class="card-row-last4">•••• ' + card.last4 + "</span>" +
      "</span>";
    row.addEventListener("click", function () {
      openPaySheet(card);
    });

    list.appendChild(row);
  }

  // Status box
  const box = document.getElementById("compare-status");
  const icon = document.getElementById("compare-status-icon");
  document.getElementById("compare-status-text").textContent = result.status.text;
  if (result.status.verified) {
    box.className = "status-box";
    icon.textContent = "!";
  } else {
    box.className = "status-box warning";
    icon.textContent = "?";
  }

  // "Why this card?" text starts hidden.
  const why = document.getElementById("why-text");
  why.classList.add("hidden");
  why.innerHTML =
    "<b>" + result.suggested.name + ":</b> " + result.reason +
    (result.note !== "" ? " " + result.note + "." : "");

  // "+ Add to shortcuts" only for known stores that aren't shortcuts yet.
  const addLink = document.getElementById("compare-add");
  addLink.textContent = "+ Add to shortcuts";
  if (result.store.id !== null && !isShortcut(result.store.id)) {
    addLink.classList.remove("hidden");
  } else {
    addLink.classList.add("hidden");
  }

  document.getElementById("compare-pay").textContent = "Pay with " + result.suggested.name;

  showScreen("screen-compare");
}

// ---------- Pay sheet ----------

// Show the pay sheet for a card. The payment is pretend: after a short wait it says "Paid".
function openPaySheet(card) {
  document.getElementById("pay-title").textContent = "Pay with " + card.name;
  document.getElementById("pay-card-name").textContent = card.name;
  document.getElementById("pay-card-last4").textContent = "•••• " + card.last4;

  const status = document.getElementById("pay-status");
  status.className = "pay-status waiting";
  status.innerHTML = CONTACTLESS_ICON + "<span>Hold near reader</span>";
  document.getElementById("pay-done").classList.add("hidden");
  document.getElementById("pay-cancel").classList.remove("hidden");
  document.getElementById("pay-sheet").classList.remove("hidden");

  clearTimeout(payTimer);
  payTimer = setTimeout(function () {
    status.className = "pay-status done";
    status.innerHTML = BIG_CHECK_ICON + "<span>Paid with " + card.name + " •••• " + card.last4 + "</span>";
    document.getElementById("pay-done").classList.remove("hidden");
    document.getElementById("pay-cancel").classList.add("hidden");
  }, 2500);
}

function closePaySheet() {
  clearTimeout(payTimer);
  document.getElementById("pay-sheet").classList.add("hidden");
}

// ---------- Screen 5: Preferences ----------

function setPreference(newPreference) {
  preference = newPreference;

  const cashRow = document.getElementById("pref-cashback");
  const pointsRow = document.getElementById("pref-points");
  if (preference === "points") {
    pointsRow.classList.add("selected");
    cashRow.classList.remove("selected");
    document.getElementById("goal-chip").textContent = "Goal: Travel points";
  } else {
    cashRow.classList.add("selected");
    pointsRow.classList.remove("selected");
    document.getElementById("goal-chip").textContent = "Goal: Cash back";
  }

  // The "Near you" answer depends on the goal, so ask again.
  checkNearby();
}

// Fill the pretend-location dropdown.
function renderLocationSelect() {
  const select = document.getElementById("location-select");
  select.innerHTML = "";
  for (let i = 0; i < locations.length; i++) {
    const option = document.createElement("option");
    option.value = i;
    option.textContent = locations[i].label;
    select.appendChild(option);
  }
  select.value = locationIndex;
}

// ---------- Screen 6: My cards ----------

async function loadMyCards() {
  const response = await fetch("/api/cards");
  const cards = await response.json();

  const list = document.getElementById("my-cards-list");
  list.innerHTML = "";
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];

    let rulesHtml = "";
    for (let j = 0; j < card.rules.length; j++) {
      rulesHtml += "<li>" + card.rules[j] + "</li>";
    }

    const box = document.createElement("div");
    box.className = "my-card";
    box.innerHTML =
      '<div class="my-card-top">' +
      miniCardHtml(card.color) +
      "<div>" +
      '<div class="my-card-name">' + card.name + "</div>" +
      '<div class="card-row-last4">•••• ' + card.last4 + "</div>" +
      "</div>" +
      "</div>" +
      "<ul>" + rulesHtml + "</ul>" +
      '<p class="my-card-date">Updated ' + card.updated + " · Sample study data</p>";
    list.appendChild(box);
  }
}

// ---------- Button wiring ----------

// Every back arrow with data-back goes to that screen.
const backButtons = document.querySelectorAll("[data-back]");
for (let i = 0; i < backButtons.length; i++) {
  backButtons[i].addEventListener("click", function () {
    showScreen(backButtons[i].getAttribute("data-back"));
  });
}

// The comparison screen goes back to whichever screen opened it.
document.getElementById("compare-back").addEventListener("click", function () {
  showScreen(compareBackTo);
});

document.getElementById("open-lookup").addEventListener("click", function (event) {
  event.preventDefault();
  openLookup("compare");
});

document.getElementById("edit-button").addEventListener("click", function () {
  setEditing(!editing);
});

document.getElementById("add-shortcut").addEventListener("click", function () {
  openLookup("add");
});

document.getElementById("store-search").addEventListener("input", function () {
  showSearchResults();
});

document.getElementById("see-other-cards").addEventListener("click", function (event) {
  event.preventDefault();
  showComparison(lastResult, "screen-suggest");
});

document.getElementById("why-link").addEventListener("click", function (event) {
  event.preventDefault();
  document.getElementById("why-text").classList.toggle("hidden");
});

document.getElementById("compare-add").addEventListener("click", function (event) {
  event.preventDefault();
  if (!isShortcut(lastResult.store.id)) {
    shortcutIds.push(lastResult.store.id);
  }
  this.textContent = "✓ Added to shortcuts";
  renderStoreList();
  renderNearby();
});

// Pay buttons
document.getElementById("suggest-pay").addEventListener("click", function () {
  openPaySheet(lastResult.suggested);
});
document.getElementById("compare-pay").addEventListener("click", function () {
  openPaySheet(lastResult.suggested);
});
document.getElementById("pay-cancel").addEventListener("click", closePaySheet);
document.getElementById("pay-done").addEventListener("click", closePaySheet);

function openPreferences() {
  showScreen("screen-prefs");
}

document.getElementById("open-prefs").addEventListener("click", openPreferences);
document.getElementById("goal-chip").addEventListener("click", openPreferences);

document.getElementById("open-cards").addEventListener("click", function () {
  showScreen("screen-cards");
});

document.getElementById("pref-cashback").addEventListener("click", function () {
  setPreference("cashback");
});

document.getElementById("pref-points").addEventListener("click", function () {
  setPreference("points");
});

document.getElementById("location-select").addEventListener("change", function () {
  locationIndex = parseInt(this.value);
  checkNearby();
});

// ---------- Start ----------

async function start() {
  const storesResponse = await fetch("/api/stores");
  stores = await storesResponse.json();

  const locationsResponse = await fetch("/api/locations");
  locations = await locationsResponse.json();

  renderStoreList();
  renderLocationSelect();
  setPreference("cashback"); // this also checks which store we are near
  loadMyCards();
}

start();
