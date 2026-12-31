// The weather of the chosen city: loading it, drawing it and setting the scene (Feature 4).
import { state, currentFavourite, currentTrip, favouritesChanged, tripChanged } from "./state.js";
import { getWeather } from "./api.js";
import { copyTemplate, loadingCards, noticeCard } from "./ui.js";
import { degreesText, isSamePlace, percentText, timeIn, weekday } from "./utils.js";
import { pickLook, showDaylight, showLook, showTrain } from "./scene.js";

const week = document.querySelector("#week");
const refreshButton = document.querySelector("#refresh-button");

// Open-Meteo describes the weather with a number, called a WMO code.
// Each code gets a readable label and one of the page's looks.
// \u00AD is an invisible place where a long word may break.
const conditions = {
  0: { label: "Clear sky", look: "sunny" },
  1: { label: "Mainly clear", look: "sunny" },
  2: { label: "Partly cloudy", look: "sunny" },
  3: { label: "Overcast", look: "dull" },
  45: { label: "Fog", look: "fog" },
  48: { label: "Icy fog", look: "fog" },
  51: { label: "Light drizzle", look: "rain" },
  53: { label: "Drizzle", look: "rain" },
  55: { label: "Heavy drizzle", look: "rain" },
  56: { label: "Icy drizzle", look: "rain" },
  57: { label: "Icy drizzle", look: "rain" },
  61: { label: "Light rain", look: "rain" },
  63: { label: "Moderate rain", look: "rain" },
  65: { label: "Heavy rain", look: "rain" },
  66: { label: "Icy rain", look: "rain" },
  67: { label: "Heavy icy rain", look: "rain" },
  71: { label: "Light snow", look: "snow" },
  73: { label: "Moderate snow", look: "snow" },
  75: { label: "Heavy snow", look: "snow" },
  77: { label: "Snow grains", look: "snow" },
  80: { label: "Light showers", look: "rain" },
  81: { label: "Showers", look: "rain" },
  82: { label: "Heavy showers", look: "rain" },
  85: { label: "Snow showers", look: "snow" },
  86: { label: "Heavy snow showers", look: "snow" },
  95: { label: "Thunder\u00ADstorm", look: "storm" },
  96: { label: "Storm with hail", look: "storm" },
  99: { label: "Storm with heavy hail", look: "storm" }
};

export const icons = { sunny: "sunny", dull: "cloudy", fog: "cloudy", rain: "rainy", snow: "snowy", storm: "storm" };

export function conditionOf(code) {
  return conditions[code] ?? { label: "Unknown weather", look: "dull" };
}

// ---------- Loading ----------

export async function loadWeather() {
  const city = state.destination;
  state.weather = { status: "loading" };
  drawWeather();

  try {
    const weather = await getWeather(city);
    if (state.destination !== city) return;   // too late: another city was chosen since
    state.weather = { status: "success", ...weather };
  } catch (error) {
    if (state.destination !== city) return;
    state.weather = { status: "error" };
  }
  drawWeather();
  if (state.weather.status === "success") rememberLook();
}

refreshButton.addEventListener("click", loadWeather);

// The "Try again" button in the forecast
week.addEventListener("click", (event) => {
  if (event.target.closest("[data-action=retry]")) loadWeather();
});

// ---------- Drawing ----------

export function drawWeather() {
  const weather = state.weather;
  const loaded = weather.status === "success";
  const write = (id, text) => (document.getElementById(id).textContent = text);

  write("temperature", loaded ? degreesText(weather.temperature) : "–");
  write("rain-chance", loaded ? percentText(weather.rainChance) : "–");
  write("wind", loaded ? Math.round(weather.wind) + " km/h" : "–");
  write("humidity", loaded ? percentText(weather.humidity) : "–");
  write("sunrise", weather.sunrise);
  write("sunset", weather.sunset);

  // No labels while there are no times, or when the sun doesn't rise at all (polar night)
  document.querySelector(".day-marks").hidden = !loaded || weather.sunrise === weather.sunset;
  refreshButton.disabled = weather.status === "loading";

  if (weather.status === "loading") {
    write("condition", "Loading weather…");
    week.replaceChildren(...loadingCards(7));
  } else if (weather.status === "error") {
    write("condition", "No weather right now");
    week.replaceChildren(noticeCard("Weather information could not be loaded", "Check your internet connection, then try again.", "retry", "Try again"));
  } else {
    write("condition", conditionOf(weather.code).label);
    drawForecast(weather.days);
  }

  drawTime();
}

// One card for each day. The bar runs from the day's lowest to its highest temperature,
// where 0% is the coldest moment of the week and 100% the warmest.
function drawForecast(days) {
  const coldest = Math.min(...days.map((day) => day.low));
  const warmest = Math.max(...days.map((day) => day.high));
  const place = (temperature) => ((temperature - coldest) / (warmest - coldest || 1)) * 100 + "%";

  const cards = days.map((day, index) => {
    const { label, look } = conditionOf(day.code);
    const card = copyTemplate("day-card");
    card.dataset.weather = look;   // weather.css has a colour for each look

    card.querySelector("b").textContent = index === 0 ? "Today" : weekday(day.date);
    card.querySelector("use").setAttribute("href", `images/icons.svg#${icons[look]}`);
    card.querySelector(".day-label").textContent = label;
    card.querySelector(".high").textContent = degreesText(day.high);
    card.querySelector(".low").textContent = degreesText(day.low);
    card.querySelector(".day-rain span").textContent = percentText(day.rainChance);

    const range = card.querySelector(".range");
    range.style.setProperty("--low", place(day.low));
    range.style.setProperty("--high", place(day.high));
    return card;
  });

  week.replaceChildren(...cards);
}

// ---------- Time and scene ----------

// Runs every 10 seconds, so the clock, the train and the scene follow the city's time
export function drawTime() {
  const city = state.destination;
  const now = timeIn(city?.timezone);   // no city yet: the visitor's own clock
  document.querySelector("#local-time").textContent = city ? `${now} in ${city.name}` : now;
  showTrain(now);

  if (state.weather.status === "success") {
    showDaylight(now, state.weather.sunrise, state.weather.sunset);
  }
  drawScene();
}

// The scene follows the weather, unless a preview is chosen in Settings
export function drawScene() {
  if (state.preview !== "") {
    showLook(state.preview);
  } else if (state.weather.status === "success") {
    showLook(lookOf(state.weather, state.destination));
  }
}

// The look that belongs to the weather and the time in a city
export function lookOf({ code, temperature, sunrise, sunset }, city) {
  return pickLook(conditionOf(code).look, temperature, timeIn(city.timezone), sunrise, sunset);
}

// The cards of trips and favourites show the weather that was last seen there
function rememberLook() {
  const look = lookOf(state.weather, state.destination);
  const trip = currentTrip();
  const favourite = currentFavourite();

  if (trip && isSamePlace(trip.destination, state.destination) && trip.look !== look) {
    trip.look = look;
    tripChanged();
  }
  if (favourite && favourite.look !== look) {
    favourite.look = look;
    favouritesChanged();
  }
}
