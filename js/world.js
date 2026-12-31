// "Right now around the world": six places on the Search screen, each with its weather at this moment.
import { chooseCity } from "./search.js";
import { getWeatherNow } from "./api.js";
import { conditionOf, lookOf } from "./weather.js";
import { drawCard } from "./scene.js";
import { copyTemplate, focusOn, loadingCards, noticeCard } from "./ui.js";
import { degreesText, timeIn } from "./utils.js";

const title = document.querySelector("#world-title");
const list = document.querySelector("#world");

// Spread over all continents and climates, so there is always day and night, cold and warm.
// Positions and populations are from Open-Meteo's city search. The ids are negative,
// below -1000, so they never clash with the cities of the search or of famous.js.
const places = [
  { id: -1001, name: "Tokyo", kind: "", region: "Tokyo", country: "Japan", countryCode: "JP", latitude: 35.6895, longitude: 139.6917, timezone: "Asia/Tokyo", population: 9733276 },
  { id: -1002, name: "Reykjavík", kind: "", region: "Capital Region", country: "Iceland", countryCode: "IS", latitude: 64.1355, longitude: -21.8954, timezone: "Atlantic/Reykjavik", population: 118918 },
  { id: -1003, name: "Cairo", kind: "", region: "Cairo Governorate", country: "Egypt", countryCode: "EG", latitude: 30.0626, longitude: 31.2497, timezone: "Africa/Cairo", population: 9606916 },
  { id: -1004, name: "Rio de Janeiro", kind: "", region: "Rio de Janeiro", country: "Brazil", countryCode: "BR", latitude: -22.9064, longitude: -43.1822, timezone: "America/Sao_Paulo", population: 6747815 },
  { id: -1005, name: "Banff", kind: "", region: "Alberta", country: "Canada", countryCode: "CA", latitude: 51.1762, longitude: -115.5698, timezone: "America/Edmonton", population: 8305 },
  { id: -1006, name: "Sydney", kind: "", region: "New South Wales", country: "Australia", countryCode: "AU", latitude: -33.8679, longitude: 151.2073, timezone: "Australia/Sydney", population: 5638830 },
  { id: -1007, name: "McMurdo Station", kind: "", region: "Antarctica", country: "", countryCode: "", latitude: -77.8411, longitude: 166.7527, timezone: "Antarctica/McMurdo", population: null },
  { id: -1008, name: "Venice", kind: "", region: "Veneto", country: "Italy", countryCode: "IT", latitude: 45.4371, longitude: 12.3327, timezone: "Europe/Rome", population: 51298 },
  { id: -1009, name: "Singapore", kind: "", region: "", country: "Singapore", countryCode: "SG", latitude: 1.2897, longitude: 103.8501, timezone: "Asia/Singapore", population: 5638700 },
  { id: -1010, name: "New York", kind: "", region: "New York", country: "United States", countryCode: "US", latitude: 40.7143, longitude: -74.006, timezone: "America/New_York", population: 8804190 },
  { id: -1011, name: "Victoria Falls", kind: "Waterfall", region: "Matabeleland North", country: "Zimbabwe", countryCode: "ZW", latitude: -17.9193, longitude: 25.8505, timezone: "Africa/Harare", population: null },
  { id: -1012, name: "Machu Picchu", kind: "", region: "Cusco", country: "Peru", countryCode: "PE", latitude: -13.1631, longitude: -72.545, timezone: "America/Lima", population: null },
  { id: -1013, name: "Bora Bora", kind: "Island", region: "Leeward Islands", country: "French Polynesia", countryCode: "PF", latitude: -16.4996, longitude: -151.7371, timezone: "Pacific/Tahiti", population: null },
  { id: -1014, name: "Cape Town", kind: "", region: "Western Cape", country: "South Africa", countryCode: "ZA", latitude: -33.9258, longitude: 18.4232, timezone: "Africa/Johannesburg", population: 4772846 }
];

const HALF_AN_HOUR = 30 * 60 * 1000;   // in milliseconds. After this, the weather is old news.

let status = "idle";   // "idle", "loading", "success" or "error"
let loadedAt = 0;
let shown = [];        // the six places on screen, each as { city, weather, look }

// ---------- Loading ----------

async function loadWorld() {
  status = "loading";
  title.hidden = false;
  list.replaceChildren(...loadingCards(6));

  try {
    const answers = await getWeatherNow(places);
    const all = places.map((city, index) => {
      const weather = answers[index];
      return { city, weather, look: lookOf(weather, city) };
    });
    shown = mostDifferent(all);
    status = "success";
    loadedAt = Date.now();
    drawWorld();
  } catch (error) {
    status = "error";
    list.replaceChildren(noticeCard("The world could not be loaded", "Check your internet connection, then try again.", "retry-world", "Try again"));
  }
}

// First one place for each different scene, so the six are colourful. Then others until there are six.
function mostDifferent(all) {
  const chosen = [];
  for (const one of all) {
    if (!chosen.some((other) => other.look === one.look)) chosen.push(one);
  }
  for (const one of all) {
    if (!chosen.includes(one)) chosen.push(one);
  }
  return chosen.slice(0, 6);
}

// Loads when the area comes into view for the first time, and again on a visit half an hour later.
// (The train in scene.js waits for its moment in the same way.)
const watcher = new IntersectionObserver((entries) => {
  if (!entries[0].isIntersecting) return;

  if (status === "idle" || (status === "success" && Date.now() - loadedAt > HALF_AN_HOUR)) {
    loadWorld();
  } else {
    writeLines();   // the clocks have moved since the last visit
  }
});
watcher.observe(list);

// ---------- Clicks ----------

list.addEventListener("click", async (event) => {
  const card = event.target.closest(".favourite");
  if (card) chooseCity(shown[card.dataset.index].city);

  if (event.target.closest("[data-action=retry-world]")) {
    await loadWorld();
    focusOn("#world button");   // the old button is gone, so the keyboard gets the first new one
  }
});

// ---------- Drawing ----------

function drawWorld() {
  const cards = shown.map(({ city, look }, index) => {
    const item = copyTemplate("favourite-card");
    const card = item.querySelector(".favourite");
    card.dataset.index = index;
    card.dataset.weather = look;
    card.querySelector("strong").textContent = city.name;
    card.querySelector(".country").textContent = city.country || city.region;   // Antarctica has no country

    const line = document.createElement("span");
    line.className = "right-now";
    card.append(line);

    drawCard(card);
    return item;
  });

  list.replaceChildren(...cards);
  writeLines();
}

// "−4°, light snow, 14:20"
function writeLines() {
  list.querySelectorAll(".right-now").forEach((line, index) => {
    const { city, weather } = shown[index];
    // Some labels hold an invisible break mark (\u00AD), which this short line doesn't need
    const label = conditionOf(weather.code).label.replace("\u00AD", "").toLowerCase();
    line.textContent = `${degreesText(weather.temperature)}, ${label}, ${timeIn(city.timezone)}`;
  });
}

setInterval(writeLines, 10000);   // every 10 seconds, like the clock on the dashboard
