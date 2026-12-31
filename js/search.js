// Searching for a city and choosing one (Features 1 to 3).
import { state, currentTrip, openTrip } from "./state.js";
import { searchCities } from "./api.js";
import { findFamous } from "./famous.js";
import { showScreen, copyTemplate, noticeCard, loadingCards } from "./ui.js";
import { placeText, numberText, coordinatesText, isSamePlace } from "./utils.js";
import { loadWeather } from "./weather.js";
import { followCity } from "./currency.js";

const form = document.querySelector("#search-form");
const input = document.querySelector("#search-input");
const summary = document.querySelector("#search-summary");
const list = document.querySelector("#results");
let typingTimer;

// ---------- When to search ----------

// Debounce: every key press cancels the timer and starts it again.
// So the search only runs once nobody has typed for 400 milliseconds.
input.addEventListener("input", () => {
  clearTimeout(typingTimer);
  typingTimer = setTimeout(search, 400);
});

// The Enter key searches at once. preventDefault stops the browser from reloading the page.
form.addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(typingTimer);
  search();
});

// ---------- Searching ----------

async function search() {
  const text = input.value.trim();
  state.search = { status: "idle", text: text, results: [], message: "" };
  showScreen("search");

  if (text.length < 2) {
    drawSearch();
    return;
  }

  state.search.status = "loading";
  drawSearch();

  try {
    const places = await findPlaces(text);
    if (state.search.text !== text) return;   // too late: another search has started since
    state.search.results = places;
    state.search.status = "success";
  } catch (error) {
    if (state.search.text !== text) return;
    state.search.status = "error";
  }
  drawSearch();
}

// All places with this name. Famous places come first. A city that is also in that list is not shown twice.
export async function findPlaces(text) {
  const famous = findFamous(text);
  const cities = await searchCities(text);
  const others = cities.filter((city) => !famous.some((place) =>
    place.name === city.name && place.country === city.country && Math.abs(place.latitude - city.latitude) < 1));
  return [...famous, ...others];
}

// ---------- Drawing the results ----------

// Draws the Search screen from state.search. replaceChildren removes the old cards first.
export function drawSearch() {
  const { status, text, results, message } = state.search;

  if (status === "loading") {
    summary.textContent = "Searching destinations…";
    list.replaceChildren(...loadingCards(3));
  } else if (status === "error") {
    summary.textContent = "The search didn't work";
    list.replaceChildren(noticeCard("No answer from the city search", "Check your internet connection, then try again.", "retry", "Try again"));
  } else if (status === "success" && results.length === 0) {
    summary.textContent = "No destinations found";
    list.replaceChildren(noticeCard(`Nothing matches “${text}”`, "Check the spelling, or try the nearest big city."));
  } else if (status === "success") {
    summary.textContent = results.length === 1 ? `1 place matches “${text}”` : `${results.length} places match “${text}”`;
    list.replaceChildren(...results.map(resultCard));
  } else {
    const line = message || "Type a city in the box above";
    summary.textContent = text.length === 1 ? "Type at least two letters" : line;
    list.replaceChildren();
  }
}

// textContent shows the text exactly as it is, so a name can never act as HTML
function resultCard(city) {
  const card = copyTemplate("result-card");
  card.dataset.id = city.id;
  card.querySelector("h2").textContent = city.name;

  const population = city.population === null ? "" : `. Population ${numberText(city.population)}`;
  card.querySelector("p").textContent = kindText(city) + population;

  // A city can't be compared with itself
  const isHere = state.destination !== null && isSamePlace(city, state.destination);
  card.querySelector("[data-action=compare]").hidden = isHere;
  return card;
}

// "Mountain in Nepal", or just "Country" for a country, or just the place for a town
function kindText(city) {
  const place = placeText(city);
  if (city.kind === "") return place;
  return place === "" || place === city.name ? city.kind : `${city.kind} in ${place}`;
}

// One listener for all cards, also for the ones that don't exist yet (event delegation)
list.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.dataset.action === "retry") search();

  if (button.dataset.action === "choose") {
    const id = Number(button.closest(".result").dataset.id);   // data attributes are text
    chooseCity(state.search.results.find((city) => city.id === id));
  }
});

// ---------- Choosing a city ----------

export function chooseCity(city) {
  resetSearch("");

  // A new city shows its own weather, not a scene that was being previewed
  state.preview = "";
  document.querySelector("#look-select").value = "";

  showCity(city);
  showScreen("dashboard");
}

// Empties the Search screen. A message takes the place of the usual line there.
export function resetSearch(message) {
  clearTimeout(typingTimer);   // a search that is still waiting is no longer needed
  state.search = { status: "idle", text: "", results: [], message: message };
  input.value = "";
  drawSearch();
}

// Changes the city, but stays on the screen that is open. A trip opens with it:
// the one with this tripId, or else a trip that goes to this city, or else none.
// The visitor's own city is where they are, not where they want to go. So the open trip stays open.
export function showCity(city, tripId) {
  const openId = city.isHere ? currentTrip()?.id : undefined;
  const trip = state.trips.find((one) => isSamePlace(one.destination, city));
  state.destination = city;
  openTrip(tripId ?? openId ?? trip?.id ?? null);
  drawDestination();
  loadWeather();      // both requests start now. Neither waits for the other.
  followCity(city);
}

// Writes the chosen city on the dashboard and in the header
function drawDestination() {
  const city = state.destination;

  const name = document.querySelector("#city-name");
  name.textContent = city.name;
  name.style.setProperty("--letters", city.name.length);   // long names get smaller lettering

  document.querySelector("#city-region").textContent = placeText(city);
  document.querySelector("#here-button").hidden = city.isHere === true;
  document.querySelector("#coordinates").textContent = coordinatesText(city);
  document.querySelector("#timezone").textContent = city.timezone.replaceAll("_", " ");

  const population = document.querySelector("#population");
  population.closest("li").hidden = city.population === null;
  if (city.population !== null) population.textContent = numberText(city.population);

  document.querySelectorAll(".next-halt").forEach((label) => {
    label.textContent = `${city.isHere ? "You are here" : "Next halt"}: ${city.name}`;
  });
}
