// Getting there and a place to stay, matched to the budget of the open trip.
// No free service gives live fares to a small website. So all prices here are our own estimates,
// made from the distance, and links open the live prices on other websites.
import { state, currentTrip, tripChanged } from "./state.js";
import { getRate, getRoadLength, searchCities } from "./api.js";
import { totalOf } from "./budget.js";
import { suggestActivity } from "./itinerary.js";
import { save } from "./storage.js";
import { copyTemplate, focusOn, loadingCards, noticeCard, showErrors } from "./ui.js";
import { dateIn, daysBetween, moneyText, numberText } from "./utils.js";

const panel = document.querySelector("#travel");
const form = document.querySelector("#home-form");
const homeLine = document.querySelector("#home-line");
const note = document.querySelector("#travel-note");
const list = document.querySelector("#ways");
const stay = document.querySelector("#stay");
let isChanging = false;   // true while the visitor picks another home city

// ---------- The numbers behind the estimates (looked up on 29 December 2026) ----------

// Rupees for ONE person, there and back: base + perKm for each kilometre between the two cities.
// speed is the average in km/h with all stops, and wait the hours at airports and stations. Both are our own
// round numbers, chosen so that known journeys come out right: Delhi to Goa takes the fast train 26 hours.
// from and to: the distances in km for which a way makes sense.
//
// "india" is for trips inside India:
// - Flight: Delhi to Goa and back is 10,000 to 21,000 on booking sites. The formula gives 16,000.
// - Train: Delhi to Jaipur costs 510 to 1,100 one way with air conditioning, and to Goa about 2,000 to 2,300.
// - Bus: about 2.50 per km in a bus with air conditioning (700 for the 260 km to Jaipur).
// - Car: petrol at 102 a litre and 15 km per litre is 6.80 per km, with tolls about 8.50. Twice, for both ways.
//
// "abroad" is for all other trips, where trains and roads cost several times as much:
// - Flight: Delhi to Paris and back starts at 55,000 to 62,000 on airline sites. The formula gives 56,000.
// - Train: 14 to 22 euros per 100 km in Europe, so about 15 rupees per km each way.
// - Bus: our own guess of 6 euros per 100 km. No study was found.
// - Car: our own guess of 18 euros per 100 km for petrol and tolls.
const prices = {
  india: [
    { name: "Flight", base: 7000, perKm: 6, speed: 750, wait: 4, from: 300, to: 20100 },
    { name: "Train", base: 800, perKm: 2.5, speed: 70, wait: 1, from: 0, to: 3000 },
    { name: "Bus", base: 0, perKm: 5, speed: 50, wait: 0.5, from: 0, to: 1000 },
    { name: "Car", base: 0, perKm: 17, speed: 55, wait: 0, from: 0, to: 1200 }
  ],
  abroad: [
    { name: "Flight", base: 10000, perKm: 7, speed: 750, wait: 4, from: 300, to: 20100 },
    { name: "Train", base: 0, perKm: 30, speed: 130, wait: 1, from: 0, to: 1500 },
    { name: "Bus", base: 0, perKm: 12, speed: 70, wait: 0.5, from: 0, to: 1000 },
    { name: "Car", base: 0, perKm: 36, speed: 85, wait: 0, from: 0, to: 1200 }
  ]
};

// From how many rupees a night you usually get each kind of place. Rounded by us from these averages:
// hostels in India 200 to 600 and in Europe 31 euros, three stars in India 2,500 to 4,700,
// hotel chains in India 8,500, two, three and four stars in Paris 130, 180 and 274 euros.
const places = [
  { name: "a bed in a hostel", india: 500, abroad: 2500 },
  { name: "a simple hotel", india: 1200, abroad: 7000 },
  { name: "a comfortable hotel", india: 3000, abroad: 13000 },
  { name: "a very good hotel", india: 8000, abroad: 22000 }
];

const travelShare = 1 / 3;     // the journey should take at most a third of the budget
const sleepShare = 1 / 2;      // half of the rest is for sleeping, the other half for food and fun
const mostPerNight = 100000;   // rupees. With a huge budget, a higher limit would not change the list of hotels.

// ---------- Sums ----------

// The distance through the air in km (haversine formula). The earth is a ball, so the shortest way is an arc.
// The formula finds the angle between two places as seen from the centre. Angle times radius is the arc.
function airDistance(a, b) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const half = (from, to) => Math.sin(radians(to - from) / 2) ** 2;
  const h = half(a.latitude, b.latitude) +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * half(a.longitude, b.longitude);
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// 52347 becomes 52000. More than two exact digits would promise too much for an estimate.
const roughly = (amount) => Number(amount.toPrecision(2));

const regionOf = (...cities) => (cities.every((city) => city.countryCode === "IN") ? "india" : "abroad");

// The ways that make sense between two cities, the fastest first. The rate turns rupees into the
// currency of the trip. Without a road, roadKm is null and only the flight is left.
function findWays(from, to, roadKm, rate) {
  const airKm = airDistance(from, to);
  if (airKm < 10) return [];   // the trip stays in the same city

  const all = prices[regionOf(from, to)].map((way) => {
    const km = way.name === "Flight" ? airKm : roadKm;
    return {
      name: way.name,
      price: roughly((way.base + way.perKm * km) * rate),
      hours: km / way.speed + way.wait,
      fits: km !== null && km >= way.from && km <= way.to
    };
  });
  const ways = all.filter((way) => way.fits).sort((a, b) => a.hours - b.hours);
  return ways.length > 0 ? ways : [all[0]];   // for example two islands close to each other
}

// The fastest way that takes at most a third of the budget, or else the cheapest one. And the reason why.
function pickWay(ways, budget) {
  const cheapest = [...ways].sort((a, b) => a.price - b.price)[0];
  const best = ways.find((way) => way.price <= budget * travelShare) ?? cheapest;
  let reason = "the fastest way that takes at most a third of your budget.";

  if (ways.length === 1) reason = "the only way that makes sense here.";
  else if (best.price > budget * travelShare) reason = "the cheapest way, because all of them take more than a third of your budget.";
  if (best.price > budget) reason = "the cheapest way, but even that costs more than your whole budget.";
  return { best, reason };
}

// ---------- The home city ----------

form.addEventListener("submit", async (event) => {
  event.preventDefault();   // no page reload
  const button = form.querySelector("button");
  const name = form.elements.home.value.trim();
  const showError = (text) => showErrors(form, [{ field: "home", text: text }]);
  if (name.length < 2) return showError("Enter the city you start from");

  button.disabled = true;   // so a second search can't start before the first one is done
  try {
    const [city] = await searchCities(name);   // the first result is the best match
    if (city) {
      saveHome(city);
    } else {
      showError(`No city is called “${name}”. Check the spelling.`);
    }
  } catch (error) {
    showError("The city search gave no answer. Check your internet connection, then try again.");
  }
  button.disabled = false;
});

function saveHome(city) {
  state.homeCity = city;
  save("home", city);
  isChanging = false;
  showErrors(form, []);
  tripChanged();   // draws this panel again, and the line about saved data in Settings
  focusOn("#home-line button");
}

// ---------- The buttons ----------

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  if (button.dataset.action === "retry-travel") load();
  if (button.dataset.action === "add-way") addWay(button.dataset.way);
  if (button.dataset.action === "change-home") {
    isChanging = true;
    form.elements.home.value = state.homeCity.name;
    draw();
    form.elements.home.select();   // also puts the cursor there, so typing replaces the old name
  }
});

function addWay(name) {
  const trip = currentTrip();
  suggestActivity({
    title: `${name} from ${state.homeCity.name} to ${trip.destination.name}`,
    location: state.homeCity.name,
    date: trip.startDate,
    category: "Transport",
    cost: numberText(state.travel.ways.find((way) => way.name === name).price),
    notes: "The cost is an estimate, there and back."
  });
}

// ---------- Loading ----------

// The road and the rate only depend on these five values. While they stay the same, nothing is loaded
// again, so a new activity or another budget only draws the panel.
function journeyKey() {
  const { destination, currency } = currentTrip();
  const { latitude, longitude } = state.homeCity ?? {};
  return [latitude, longitude, destination.latitude, destination.longitude, currency].join(" ");
}

document.addEventListener("tripchange", () => {
  // The visitor's own city, if the browser shared it, waits in the empty field. Only the button saves it.
  const here = state.destination;
  if (here?.isHere && here.country !== "" && form.elements.home.value === "") form.elements.home.value = here.name;

  panel.hidden = !currentTrip();
  if (panel.hidden) return;
  if (state.travel.key === journeyKey()) {
    draw();
  } else {
    load();
  }
});

// Each journey is an object of its own. If another one starts before the answers arrive,
// they land in the old object, and nobody looks at that any more.
async function load() {
  const { destination, currency } = currentTrip();
  const home = state.homeCity;
  const travel = { status: "loading", key: journeyKey(), ways: [] };
  state.travel = travel;
  draw();

  try {
    const [roadKm, { rate }] = await Promise.all([
      home ? getRoadLength(home, destination) : null,
      currency === "INR" ? { rate: 1 } : getRate("INR", currency)
    ]);
    travel.rate = rate;
    if (home) travel.ways = findWays(home, destination, roadKm, rate);
    travel.status = "success";
  } catch (error) {
    travel.status = "error";
  }
  if (state.travel === travel && currentTrip()) draw();
}

// ---------- Links to other websites ----------

// Airlines and hotels sell nothing for days that are over
const isAhead = (trip) => trip.startDate >= dateIn();

function wayLink(name, trip) {
  const home = state.homeCity;
  const city = trip.destination;
  if (name === "Flight") {
    const back = trip.endDate > trip.startDate ? ` through ${trip.endDate}` : "";
    const question = `Flights from ${home.name} to ${city.name} on ${trip.startDate}${back}`;
    return `https://www.google.com/travel/flights?q=${encodeURIComponent(question)}&curr=${trip.currency}&hl=en`;
  }
  const place = ({ name, country }) => encodeURIComponent(`${name}, ${country}`);
  const mode = name === "Car" ? "driving" : "transit";
  return `https://www.google.com/maps/dir/?api=1&origin=${place(home)}&destination=${place(city)}&travelmode=${mode}`;
}

function hotelLink(trip, limit) {
  const { name, country } = trip.destination;
  return `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${name}, ${country}`)}` +
    `&checkin=${trip.startDate}&checkout=${trip.endDate}&group_adults=2&no_rooms=1&selected_currency=${trip.currency}` +
    `&nflt=${encodeURIComponent(`price=${trip.currency}-min-${Math.ceil(limit)}-1`)}`;
}

// ---------- Drawing ----------

function draw() {
  const trip = currentTrip();
  const { status, ways } = state.travel;
  const home = state.homeCity;
  form.hidden = home !== null && !isChanging;
  homeLine.hidden = !form.hidden;
  homeLine.querySelector("b").textContent = home ? `${home.name}, ${home.country}` : "";
  stay.hidden = status !== "success";

  if (status === "loading") {
    note.textContent = "Working out the journey…";
    list.replaceChildren(...loadingCards(2));
  } else if (status === "error") {
    note.textContent = "";
    list.replaceChildren(noticeCard("The journey could not be worked out", "The road or the exchange rate is missing. Check your internet connection, then try again.", "retry-travel", "Try again"));
  } else {
    // The name of the city is in the title when "Add to trip" was used, or in most titles people type
    const planned = trip.activities.find((one) =>
      one.category === "Transport" && one.title.toLowerCase().includes(trip.destination.name.toLowerCase()));
    const { best, reason } = ways.length > 0 ? pickWay(ways, trip.budget) : {};

    note.textContent = "";
    if (home && !best) note.textContent = `This trip stays in ${home.name}, so you are already there.`;
    if (best) note.textContent = `Our suggestion: ${best.name.toLowerCase()}. It is ${reason}`;
    if (planned) note.textContent = `Already in your plan: ${planned.title}, ${moneyText(planned.cost, trip.currency)}.`;

    const others = ways.filter((way) => way !== best);
    list.replaceChildren(...(best ? [best, ...others] : []).map((way) => wayCard(way, trip)));
    list.firstElementChild?.classList.add("best");
    drawStay(trip, planned ? undefined : best);
  }
}

function wayCard({ name, price, hours }, trip) {
  const card = copyTemplate("way-card");
  const write = (selector, text) => (card.querySelector(selector).textContent = text);
  const share = Math.round((price / trip.budget) * 100);

  write("h3", name);
  write("b", `about ${moneyText(price, trip.currency)}`);
  write(".time", hours < 1 ? `about ${Math.round(hours * 6) * 10} min one way` : `about ${Math.round(hours)} h one way`);
  write(".share", share > 100 ? "more than your budget" : `${share < 1 ? "less than 1" : share}% of your budget`);
  card.querySelector(".meter i").style.width = Math.min(share, 100) + "%";

  const link = card.querySelector("a");
  link.href = wayLink(name, trip);
  link.hidden = name === "Flight" && !isAhead(trip);
  write("a span", name === "Flight" ? "Live fares" : "See the route");
  link.setAttribute("aria-label", `${name}: ${link.textContent.trim()}, opens in a new tab`);

  const button = card.querySelector("button");
  button.dataset.way = name;
  button.setAttribute("aria-label", `Add to trip: ${name}`);
  return card;
}

// journey is the suggested way when its cost is not in the plan yet, otherwise undefined
function drawStay(trip, journey) {
  const nights = daysBetween(trip.startDate, trip.endDate).length - 1;
  const hotels = trip.activities.filter((activity) => activity.category === "Hotel");
  const link = stay.querySelector("a");
  const say = (text) => (stay.querySelector("p").textContent = text);
  const money = (amount) => moneyText(amount, trip.currency);
  stay.hidden = nights === 0;
  link.hidden = hotels.length > 0 || !isAhead(trip);
  stay.querySelector(".uncounted").hidden = hotels.length > 0 || state.homeCity !== null;
  if (hotels.length > 0) return say(`Your stay is already in your plan, for ${money(totalOf(hotels))}.`);

  // The table of places is in rupees, so its prices are turned into the currency of the trip first
  const { rate } = state.travel;
  const priceOf = (place) => roughly(place[regionOf(trip.destination)] * rate);
  const left = trip.budget - totalOf(trip.activities) - (journey ? journey.price : 0);
  const perNight = Math.min(roughly((left * sleepShare) / nights), roughly(mostPerNight * rate));
  const kind = places.findLast((place) => perNight >= priceOf(place));

  const after = journey ? ` after the ${journey.name.toLowerCase()}` : "";
  const cheapest = `Even a bed in a hostel costs about ${money(priceOf(places[0]))} a night.`;
  if (left <= 0) say(`Nothing is left of your budget${after}. ${cheapest}`);
  else if (!kind) say(`Half of what is left${after} is about ${money(perNight)} a night. ${cheapest}`);
  else say(`Half of what is left${after} is about ${money(perNight)} a night. That usually pays for ${kind.name}.`);

  // With too little money the button shows the cheapest kind of place, so the list is not empty
  const limit = kind ? perNight : priceOf(places[0]);
  link.href = hotelLink(trip, limit);
  link.querySelector("span").textContent = `Places up to ${money(limit)} per night`;
}
