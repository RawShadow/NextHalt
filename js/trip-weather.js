// The weather on the dates of the open trip, and what to pack for it.
// It fills a panel next to the itinerary, and a small label at each day of the itinerary.
import { state, currentTrip } from "./state.js";
import { getDaysWeather } from "./api.js";
import { conditionOf, icons } from "./weather.js";
import { copyTemplate } from "./ui.js";
import { countText, dateIn, dateText, daysBetween, degreesText, rangeText, shortDayText } from "./utils.js";

const panel = document.querySelector("#trip-weather");

// ---------- Where the numbers come from ----------

const oneDay = 24 * 60 * 60 * 1000;   // in milliseconds

// 3 means in three days, and -1 was yesterday. The weather service counts from today in world time (UTC),
// so this does too. A date without a time is midnight in world time.
function daysFromToday(day) {
  return (new Date(day) - new Date(dateIn("UTC"))) / oneDay;
}

// The same day some years earlier. 29 February only exists in leap years.
// In other years JavaScript makes it 1 March, and that is close enough.
function yearsBefore(day, years) {
  const date = new Date(day);
  date.setUTCFullYear(date.getUTCFullYear() - years);
  return date.toISOString().slice(0, 10);
}

// Which service knows these days, and how many years back they are.
// 1. The forecast knows the last 92 days and the next 15. Asked for more, it answers with an error.
// 2. Days before that are in the archive.
// 3. Days after that have no forecast yet. The same days of an earlier year give an idea: usually one year
//    earlier, but they must be over for a week, because the newest days of the archive can still be empty.
function sourceOf(firstDay, lastDay) {
  if (daysFromToday(firstDay) >= -92 && daysFromToday(lastDay) <= 15) return { service: "forecast", years: 0 };

  let years = 0;
  while (daysFromToday(yearsBefore(lastDay, years)) > -7) years++;
  return { service: "archive", years: years };
}

// ---------- Loading ----------

// "tripchange" comes after every change, also after a new activity.
// Only another city or other dates need another request.
document.addEventListener("tripchange", () => {
  if (questionOf(currentTrip()) !== state.tripWeather.question) loadTripWeather();
});

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-action=retry-trip-weather]")) loadTripWeather();
});

// The city and the dates as one text, or "" without a trip
function questionOf(trip) {
  if (!trip) return "";
  return [trip.destination.latitude, trip.destination.longitude, trip.startDate, trip.endDate].join();
}

async function loadTripWeather() {
  const trip = currentTrip();
  const weather = { status: trip ? "loading" : "empty", question: questionOf(trip) };
  state.tripWeather = weather;
  draw();
  if (!trip) return;

  try {
    const { service, years } = sourceOf(trip.startDate, trip.endDate);
    const answer = await getDaysWeather(service, trip.destination,
      yearsBefore(trip.startDate, years), yearsBefore(trip.endDate, years));

    // Every day of the trip gets its weather. A day that is not in the answer is left out.
    weather.days = [];
    daysBetween(trip.startDate, trip.endDate).forEach((date) => {
      const day = answer.find((one) => one.date === yearsBefore(date, years));
      if (day) weather.days.push({ date: date, code: dayCode(day), high: day.high, low: day.low });
    });
    if (weather.days.length === 0) throw new Error("There are no numbers for these days");

    weather.years = years;
    weather.status = "success";
  } catch (error) {
    weather.status = "error";
  }
  if (state.tripWeather === weather) draw();   // otherwise another trip was opened since
}

// Weather services call a day dry when less than 1 mm of rain or melted snow falls. So a day with a few drops
// is an overcast day here (code 3), and the pictures fit the number of days with rain.
function dayCode({ code, water }) {
  const { look } = conditionOf(code);
  return (look === "rain" || look === "snow") && water < 1 ? 3 : code;
}

// ---------- What to pack ----------

// The numbers of the whole trip
function summaryOf(days) {
  const daysWith = (look) => days.filter((day) => conditionOf(day.code).look === look).length;
  return {
    coldest: Math.min(...days.map((day) => day.low)),
    warmest: Math.max(...days.map((day) => day.high)),
    days: days.length,
    rainDays: daysWith("rain") + daysWith("storm"),
    snowDays: daysWith("snow"),
    sunnyDays: daysWith("sunny")
  };
}

const nights = (trip) => `Nights down to ${degreesText(trip.coldest)}`;
const daytime = (trip) => `Days up to ${degreesText(trip.warmest)}`;

// "when" looks at the numbers of the trip and decides. "why" is the reason next to the thing.
// The limits are a traveller's rules of thumb. With these, every trip gets between 3 and 7 things.
const packingRules = [
  { item: "Very warm coat", when: (trip) => trip.coldest < -10, why: nights },
  { item: "Warm coat", when: (trip) => trip.coldest >= -10 && trip.coldest < 5, why: nights },
  { item: "Jacket", when: (trip) => trip.coldest >= 5 && trip.coldest < 12, why: nights },
  { item: "Sweater for the evening", when: (trip) => trip.coldest >= 12 && trip.coldest < 18, why: nights },
  { item: "Gloves, hat and scarf", when: (trip) => trip.coldest < 0, why: () => "Frost at night" },
  { item: "Thermal underwear", when: (trip) => trip.warmest < -5, why: () => "Frost all day" },
  { item: "Umbrella", when: (trip) => trip.rainDays > 0, why: (trip) => `Rain on ${countText(trip.rainDays, "day")}` },
  { item: "Small umbrella", when: (trip) => trip.rainDays === 0 && trip.coldest >= 0 && trip.warmest < 20, why: () => "Just in case" },
  { item: "Winter boots", when: (trip) => trip.snowDays > 0 || trip.warmest < 0, why: () => "Snow and ice" },
  { item: "Good walking shoes", when: (trip) => trip.snowDays === 0 && trip.warmest >= 0, why: () => "Long days on foot" },
  { item: "Warm sweaters", when: (trip) => trip.warmest < 10, why: daytime },
  { item: "Clothes in layers", when: (trip) => trip.warmest >= 10 && trip.warmest < 20, why: daytime },
  { item: "Light clothes", when: (trip) => trip.warmest >= 20, why: daytime },
  { item: "Sun cream", when: (trip) => trip.warmest >= 20 || (trip.warmest < 0 && trip.sunnyDays > 0), why: () => "Strong sun" },
  { item: "Water bottle", when: (trip) => trip.warmest >= 30, why: () => "It gets hot" },
  { item: "Swimwear", when: (trip) => trip.warmest >= 28 && trip.coldest >= 15, why: () => "Warm enough to swim" }
];

// ---------- Drawing ----------

const write = (selector, text) => (panel.querySelector(selector).textContent = text);

function draw() {
  const { status } = state.tripWeather;
  panel.hidden = status === "empty";
  panel.querySelector(".button").hidden = status !== "error";
  panel.querySelector(".trip-weather-result").hidden = status !== "success";

  if (status === "loading") write(".weather-source", "Loading the weather…");
  if (status === "error") write(".weather-source", "Weather information could not be loaded. Check your internet connection.");
  if (status === "success") drawResult();

  // The days of the itinerary are on the page already. Only their labels are exchanged,
  // so the buttons there stay the same and nobody loses the keyboard focus.
  document.querySelectorAll("#plan .day-weather").forEach((label) => label.replaceWith(dayWeather(label.dataset.date)));
}

function drawResult() {
  const { days } = state.tripWeather;
  const summary = summaryOf(days);

  write(".weather-source", sourceText());
  write(".trip-range", `${degreesText(summary.coldest)} to ${degreesText(summary.warmest)}`);
  write(".wet-days", days.length === 1 ? conditionOf(days[0].code).label : wetText(summary));
  panel.querySelector(".trip-days").replaceChildren(...days.map(dayTile));

  const things = packingRules.filter((rule) => rule.when(summary)).map((rule) => {
    const line = copyTemplate("packing-line");
    line.querySelector("b").textContent = rule.item;
    line.querySelector("span").textContent = rule.why(summary);
    return line;
  });
  panel.querySelector(".packing-list").replaceChildren(...things);
}

// Says honestly what the numbers are
function sourceText() {
  const { startDate, endDate, destination } = currentTrip();
  const { years } = state.tripWeather;
  const today = dateIn(destination.timezone);

  if (years > 0) {
    const days = rangeText(yearsBefore(startDate, years), yearsBefore(endDate, years));
    return `No forecast for the whole trip yet. This is the weather of ${days}, yours can be different.`;
  }
  if (endDate < today) return "The weather you had";
  if (startDate < today) return "What you had so far, and the forecast for the rest";
  return "Forecast for your trip";
}

function wetText({ days, rainDays, snowDays }) {
  if (rainDays > 0 && snowDays > 0) return `Rain on ${rainDays} and snow on ${snowDays} of ${days} days`;
  if (rainDays > 0) return `Rain on ${rainDays} of ${days} days`;
  if (snowDays > 0) return `Snow on ${snowDays} of ${days} days`;
  return "No rain or snow";
}

function dayTile(day) {
  const { label, look } = conditionOf(day.code);
  const tile = copyTemplate("trip-day");
  tile.dataset.weather = look;   // weather.css has a colour for each look
  tile.title = label;
  tile.querySelector("b").textContent = shortDayText(day.date);
  tile.querySelector("use").setAttribute("href", `images/icons.svg#${icons[look]}`);
  tile.querySelector(".screen-reader-only").textContent = label;
  tile.querySelector(".high").textContent = degreesText(day.high);
  tile.querySelector(".low").textContent = degreesText(day.low);
  return tile;
}

// The label next to "Thursday 11 March": an icon, the high and the low. It is hidden until they are known.
// Numbers from an earlier year say so, because here they could be mistaken for a forecast.
export function dayWeather(date) {
  const { days, years } = state.tripWeather;
  const day = days?.find((one) => one.date === date);
  const mark = copyTemplate("day-weather");
  mark.dataset.date = date;
  mark.hidden = !day;
  if (!day) return mark;

  const { label, look } = conditionOf(day.code);
  const measured = yearsBefore(date, years);
  mark.querySelector("i").dataset.weather = look;
  mark.querySelector("use").setAttribute("href", `images/icons.svg#${icons[look]}`);
  mark.querySelector("b").textContent = degreesText(day.high);
  mark.querySelector("span").textContent = degreesText(day.low);
  mark.querySelector("small").textContent = years > 0 ? `in ${measured.slice(0, 4)}` : "";

  mark.title = `${label}, ${degreesText(day.high)} by day and ${degreesText(day.low)} at night` +
    (years > 0 ? `, measured on ${dateText(measured)}` : "");
  mark.setAttribute("aria-label", mark.title);
  return mark;
}
