// Starts the app and handles the buttons, the theme and the settings.
import { save } from "./storage.js";   // comes first: it fills the state with the saved data
import { state, favouritesChanged, openTrip, tripChanged } from "./state.js";
import { showScreen, showToast } from "./ui.js";
import { showLook, pickLook } from "./scene.js";
import { countText, timeIn } from "./utils.js";
import { drawSearch } from "./search.js";
import { drawWeather, drawTime, drawScene } from "./weather.js";
import { drawCurrency } from "./currency.js";
import { showFirstCity } from "./location.js";
import "./itinerary.js";   // these four only listen to clicks and to our own events
import "./trips.js";
import "./favourites.js";
import "./compare.js";
import "./world.js";
import "./travel.js";

const app = document.querySelector(".app");

// ---------- Theme ----------

// "auto" lets the weather decide. "light" and "dark" override it.
function chooseTheme(theme) {
  state.theme = theme;
  save("theme", theme);
  drawTheme();
}

function drawTheme() {
  if (state.theme === "auto") {
    app.removeAttribute("data-theme");
  } else {
    app.dataset.theme = state.theme;
  }

  document.querySelectorAll("[data-theme-choice]").forEach((button) => {
    button.setAttribute("aria-pressed", button.dataset.themeChoice === state.theme);
  });
}

// ---------- Clicks ----------

// One listener for the whole page. It finds the button that was clicked
// and checks which data attribute it has.
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.dataset.go) showScreen(button.dataset.go);
  if (button.dataset.themeChoice) chooseTheme(button.dataset.themeChoice);
  if ("close" in button.dataset) button.closest("dialog").close();
});

// The header button switches to the opposite of what is on screen now
document.querySelector("#theme-button").addEventListener("click", () => {
  const isDark = getComputedStyle(app).colorScheme === "dark";
  chooseTheme(isDark ? "light" : "dark");
});

// Browsers let you drag links and marked text around. On this page that would only be an accident.
document.addEventListener("dragstart", (event) => event.preventDefault());

document.querySelector("#look-select").addEventListener("change", (event) => {
  state.preview = event.target.value;
  drawScene();
});

// ---------- Saved data ----------

const deleteButton = document.querySelector("#delete-button");

document.addEventListener("tripchange", drawSavedData);
document.addEventListener("favouritechange", drawSavedData);

function drawSavedData() {
  const { trips, favourites, homeCity } = state;
  document.querySelector("#saved-data").textContent =
    `${countText(trips.length, "trip")} and ${countText(favourites.length, "favourite")} on this device.` +
    (homeCity ? ` Your trips start in ${homeCity.name}.` : "");
  deleteButton.disabled = trips.length + favourites.length === 0 && homeCity === null;
}

deleteButton.addEventListener("click", () => {
  const { trips, favourites, tripId, homeCity } = state;   // kept for Undo
  replaceData([], [], null, null);
  showToast("All trips and favourites deleted", () => replaceData(trips, favourites, tripId, homeCity));
});

function replaceData(trips, favourites, tripId, homeCity) {
  state.homeCity = homeCity;
  save("home", homeCity);
  state.trips = trips;
  state.favourites = favourites;
  openTrip(tripId);        // sends "tripchange"
  favouritesChanged();
}

// ---------- Start ----------

drawTheme();
tripChanged();         // draws everything about trips
favouritesChanged();   // and about favourites
// Until the weather arrives, guess: a clear day of 20 degrees from 6 to 6, and night after that.
// Without a time zone, timeIn gives the visitor's own clock.
showLook(pickLook("sunny", 20, timeIn(), "06:00", "18:00"));
drawSearch();
drawWeather();
drawCurrency();
showFirstCity();
setInterval(drawTime, 10000);   // every 10 seconds, so the clock is never far behind

window.hasStarted = true;   // everything above worked (see repair.js)
