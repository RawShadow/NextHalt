// Two cities side by side (Feature 9): the one on the dashboard, and another one.
import { state, currentTrip } from "./state.js";
import { getRate, getWeather } from "./api.js";
import { currencyOf } from "./countries.js";
import { chooseCity, resetSearch } from "./search.js";
import { conditionOf, lookOf } from "./weather.js";
import { drawCard } from "./scene.js";
import { copyTemplate, showScreen } from "./ui.js";
import { coordinatesText, degreesText, isSamePlace, moneyText, percentText, placeText, timeIn } from "./utils.js";

const cards = document.querySelector("#compare-cards");

// ---------- The buttons ----------

document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const { go, action, index } = button.dataset;

  if (go === "compare") loadBoth();   // app.js shows the screen
  if (action === "retry-side") loadSide(index, state.sides[index].city);
  if (action === "choose-side") chooseSide(index);
  if (action === "compare-favourite") compareWith(state.favourites[index]);
  if (action === "compare-other") compareWith(null);
  if (action === "find-city") document.querySelector("#search-input").focus();

  // The second button on a search result
  if (action === "compare") {
    const id = Number(button.closest(".result").dataset.id);
    compareWith(state.search.results.find((city) => city.id === id));
    resetSearch("");
  }
});

// The refresh button in the header
document.querySelector("#refresh-button").addEventListener("click", () => {
  if (state.screen === "compare") loadBoth();
});

// This event is also sent when the dashboard gets another city
document.addEventListener("tripchange", () => {
  if (state.screen === "compare" && state.sides[0].city !== state.destination) loadBoth();
});

function compareWith(city) {
  state.otherCity = city;
  showScreen("compare");
  loadBoth();
}

// The visitor has decided. The left city is on the dashboard already. The right one goes there,
// and then the old city takes its place in the comparison.
function chooseSide(index) {
  if (index === "0") {   // data attributes are text
    showScreen("dashboard");
  } else {
    const oldCity = state.destination;
    chooseCity(state.otherCity);
    state.otherCity = oldCity;
  }
}

// ---------- Loading ----------

// Starts both cities at the same time. There is no await here, so a slow city never holds up the other one.
function loadBoth() {
  if (state.destination === null) return;   // the page is still finding out where the visitor is
  if (state.otherCity !== null && isSamePlace(state.otherCity, state.destination)) state.otherCity = null;
  loadSide(0, state.destination);
  loadSide(1, state.otherCity);
}

// Each side has its own status, so one city can show its weather while the other shows an error
async function loadSide(index, city) {
  const side = { city: city, status: city === null ? "empty" : "loading" };
  state.sides[index] = side;
  drawSide(index);
  if (city === null) return;

  try {
    // The weather and the money also start together. Promise.all waits until both are there.
    const [weather, money] = await Promise.all([getWeather(city), getMoney(city)]);
    side.weather = weather;
    side.money = money;
    side.status = "success";
  } catch (error) {
    side.status = "error";
  }
  if (state.sides[index] === side) drawSide(index);   // otherwise another city was chosen since
}

// The money to compare: the budget of the open trip, or 10,000 in the home currency
function budget() {
  const trip = currentTrip();
  return trip ? { amount: trip.budget, currency: trip.currency } : { amount: 10000, currency: state.homeCurrency };
}

// What that money is worth in a city, as text. A missing rate must not hide the weather,
// so an error becomes a text too.
async function getMoney(city) {
  const { amount, currency } = budget();
  const local = currencyOf(city.countryCode);
  if (local === undefined) return "No currency";
  if (local === currency) return "Same currency";

  try {
    const { rate } = await getRate(currency, local);
    return moneyText(amount * rate, local);
  } catch (error) {
    return "No rate right now";
  }
}

// ---------- Drawing ----------

function drawSide(index) {
  const side = state.sides[index];
  const card = side.status === "empty" ? emptyCard() : sideCard(side, index);
  cards.children[index].replaceWith(card);
}

// One card for all states: whatever is not there yet is a dot or a dash
function sideCard({ city, status, weather, money }, index) {
  const card = copyTemplate("compare-card");
  const write = (selector, text) => (card.querySelector(selector).textContent = text);
  const loaded = status === "success";
  const missing = status === "loading" ? "…" : "–";

  // Until the weather is known, the card shows the same scene as the page
  card.dataset.weather = loaded ? lookOf(weather, city) : state.look;
  drawCard(card);

  // The longest word decides how big the name can be
  write("h2", city.name);
  const longest = Math.max(...city.name.split(" ").map((word) => word.length));
  card.querySelector("h2").style.setProperty("--letters", longest);
  write(".place", placeText(city));

  // These three don't need the internet
  write(".local-time", timeIn(city.timezone));
  card.querySelector(".local-time").dataset.zone = city.timezone;
  write(".zone", city.timezone.replaceAll("_", " "));
  write(".position", coordinatesText(city));

  write(".temperature", loaded ? degreesText(weather.temperature) : missing);
  write(".rain-chance", loaded ? percentText(weather.rainChance) : missing);
  write(".week-range", loaded ? weekText(weather.days) : missing);
  write(".rate-label", `${moneyText(budget().amount, budget().currency)} becomes`);
  write(".rate", loaded ? money : missing);

  if (loaded) write(".condition", conditionOf(weather.code).label);
  if (status === "loading") write(".condition", "Loading weather…");
  if (status === "error") write(".condition", "Weather information could not be loaded");

  // One button on each side, so the rows of both cards stay in line
  const button = card.querySelector(".side-button");
  button.dataset.index = index;
  button.dataset.action = status === "error" ? "retry-side" : "choose-side";
  button.textContent = status === "error" ? "Try again" : `Choose ${city.name}`;
  card.querySelector("[data-action=compare-other]").hidden = index === 0;   // the left city changes on the dashboard
  return card;
}

// "−2° to 15°": from the coldest night to the warmest day of the week
function weekText(days) {
  const coldest = Math.min(...days.map((day) => day.low));
  const warmest = Math.max(...days.map((day) => day.high));
  return `${degreesText(coldest)} to ${degreesText(warmest)}`;
}

// Nothing to compare with yet. The favourites are one click away.
function emptyCard() {
  const card = copyTemplate("compare-empty");
  card.querySelector("h2").textContent = `Compare ${state.destination.name} with another city`;

  const picks = state.favourites.filter((city) => !isSamePlace(city, state.destination));
  card.querySelector(".pick-line").hidden = picks.length === 0;
  picks.forEach((city) => {
    const pick = document.createElement("button");
    pick.className = "pill";
    pick.dataset.action = "compare-favourite";
    pick.dataset.index = state.favourites.indexOf(city);
    pick.textContent = city.name;
    card.querySelector(".picks").append(pick);
  });
  return card;
}

// The clocks go on, like the one on the dashboard
setInterval(() => {
  cards.querySelectorAll(".local-time").forEach((clock) => (clock.textContent = timeIn(clock.dataset.zone)));
}, 10000);
