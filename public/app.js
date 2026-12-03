// app.js — front end logic for the Card Choice demo.
// Shows one screen at a time and asks the backend which card to use.

// ---------- App state ----------
let preference = "cashback";      // "cashback" or "points" (set on the Preferences screen)
let stores = [];                  // filled from GET /api/stores
let lastResult = null;            // the last answer from POST /api/recommend
let compareBackTo = "screen-home"; // where the back arrow on the comparison screen goes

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

// Make the little card picture used in lists.
function miniCardHtml(color) {
  return '<div class="mini-card" style="background:' + color + '"><div class="mini-chip"></div></div>';
}

// Ask the backend which card to use at a store.
async function getRecommendation(storeId) {
  const response = await fetch("/api/recommend", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: storeId, preference: preference })
  });
  return await response.json();
}

// ---------- Screen 1: Home ----------

// Build one row per store.
function renderStoreList() {
  const list = document.getElementById("store-list");
  list.innerHTML = "";

  for (let i = 0; i < stores.length; i++) {
    const store = stores[i];

    let icon = CUP_ICON;
    if (store.icon === "cart") {
      icon = CART_ICON;
    }

    const row = document.createElement("button");
    row.className = "row";
    row.innerHTML =
      '<span class="row-icon">' + icon + "</span>" +
      '<span class="row-text">' +
      '<span class="row-title">' + store.name + "</span>" +
      '<span class="row-sub">Check rewards</span>' +
      "</span>";

    row.addEventListener("click", function () {
      openStore(store.id, row);
    });

    list.appendChild(row);
  }
}

// Tapping a store row: highlight it, ask the backend, then show the suggested card.
async function openStore(storeId, row) {
  const rows = document.querySelectorAll("#store-list .row");
  for (let i = 0; i < rows.length; i++) {
    rows[i].classList.remove("selected");
  }
  row.classList.add("selected");

  const result = await getRecommendation(storeId);
  lastResult = result;
  showSuggested(result);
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

  // Reason and info box
  document.getElementById("suggest-reason").textContent = result.reason;
  const noteBox = document.getElementById("suggest-note-box");
  if (result.note === "") {
    noteBox.classList.add("hidden");
  } else {
    noteBox.classList.remove("hidden");
    document.getElementById("suggest-note").textContent = result.note;
  }

  showScreen("screen-suggest");
}

// ---------- Screen 3: Choose a store ----------

function renderStoreSelect() {
  const select = document.getElementById("store-select");
  select.innerHTML = "";
  for (let i = 0; i < stores.length; i++) {
    const option = document.createElement("option");
    option.value = stores[i].id;
    option.textContent = stores[i].name;
    select.appendChild(option);
  }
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
  const list = document.getElementById("compare-list");
  list.innerHTML = "";
  for (let i = 0; i < result.allCards.length; i++) {
    const card = result.allCards[i];

    const row = document.createElement("div");
    row.className = "card-row";
    let tag = "";
    if (card.id === result.suggested.id) {
      row.className = "card-row best";
      tag = '<span class="best-tag">Best</span>';
    }

    row.innerHTML =
      miniCardHtml(card.color) +
      "<div>" +
      '<div class="card-row-name">' + card.name + tag + "</div>" +
      '<div class="card-row-rate"><b>' + card.rateLabel + "</b> " + card.rateText + "</div>" +
      "</div>";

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

  showScreen("screen-compare");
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
      '<div class="my-card-name">' + card.name + "</div>" +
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
  showScreen("screen-lookup");
});

document.getElementById("see-other-cards").addEventListener("click", function (event) {
  event.preventDefault();
  showComparison(lastResult, "screen-suggest");
});

document.getElementById("compare-button").addEventListener("click", async function () {
  const storeId = document.getElementById("store-select").value;
  const result = await getRecommendation(storeId);
  lastResult = result;
  showComparison(result, "screen-lookup");
});

document.getElementById("why-link").addEventListener("click", function (event) {
  event.preventDefault();
  document.getElementById("why-text").classList.toggle("hidden");
});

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

// ---------- Start ----------

async function start() {
  const response = await fetch("/api/stores");
  stores = await response.json();
  renderStoreList();
  renderStoreSelect();
  setPreference("cashback");
  loadMyCards();
}

start();
