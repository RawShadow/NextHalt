// Keeps the user's data in this browser, so it is still there after a refresh (Feature 11).
// LocalStorage only stores text. JSON turns our lists and objects into text, and back again.
import { state, favouritesChanged, tripChanged } from "./state.js";
import { currencies } from "./countries.js";
import { isCity, isFavourite, isTrip } from "./validation.js";
import { showToast } from "./ui.js";

// All projects on the same web address share one storage, so our names start with "nexthalt-"
const prefix = "nexthalt-";

// ---------- Writing ----------

export function save(name, value) {
  try {
    localStorage.setItem(prefix + name, JSON.stringify(value));
  } catch (error) {
    showToast("Your browser could not save this. Its storage is full or switched off.");
  }
}

// Every change to a trip or a favourite saves itself
document.addEventListener("tripchange", () => {
  save("trips", state.trips);
  save("last-trip", state.tripId);
});
document.addEventListener("favouritechange", () => save("favourites", state.favourites));

// ---------- Reading ----------

let isDamaged = false;   // true when something could not be used

// The saved text, or null when there is none. Some browsers switch LocalStorage off,
// and then even asking for it fails.
function textOf(name) {
  try {
    return localStorage.getItem(prefix + name);
  } catch (error) {
    return null;
  }
}

// Reads one entry. The fallback is for the first visit, and for an entry that is damaged.
function load(name, isFine, fallback) {
  const text = textOf(name);
  if (text === null) return fallback;

  try {
    const value = JSON.parse(text);   // fails when the text is not JSON
    if (isFine(value)) return value;
  } catch (error) {
    // nothing to do here: the lines below handle both kinds of damage
  }
  isDamaged = true;
  return fallback;
}

// Reads a list. One damaged item is left out, and the others stay.
function loadList(name, isFine) {
  const all = load(name, Array.isArray, []);
  const good = all.filter(isFine);
  if (good.length < all.length) isDamaged = true;
  return good;
}

// Trips from before the page asked for the number of travellers are for one person
const loadTrips = () => loadList("trips", isTrip).map((trip) => ({ people: 1, ...trip }));

// This runs once, before anything is drawn (see the first import in app.js).
// Each kind of data is an entry of its own, so damage in one doesn't touch the others.
state.trips = loadTrips();
state.favourites = loadList("favourites", isFavourite);
state.tripId = load("last-trip", (id) => id === null || typeof id === "string", null);
state.theme = load("theme", (theme) => ["auto", "light", "dark"].includes(theme), "auto");
state.homeCurrency = load("currency", (code) => currencies.includes(code), "INR");
state.homeCity = load("home", (city) => city === null || isCity(city), null);

if (isDamaged) showToast("Some saved data was damaged and had to be left out");

// ---------- Other tabs ----------

// The same page is open in another tab and has saved something. The browser tells us with this event.
// Without it, the next change here would overwrite the change that was made there.
window.addEventListener("storage", (event) => {
  if (event.key === prefix + "trips") {
    state.trips = loadTrips();
    tripChanged();
  }
  if (event.key === prefix + "favourites") {
    state.favourites = loadList("favourites", isFavourite);
    favouritesChanged();
  }
});
