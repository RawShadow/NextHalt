// Getting there and a place to stay, matched to the budget of the open trip.
// No free service gives live fares to a small website. So all prices here are our own estimates,
// made from the distance, and links open the live prices on other websites.
import { state, currentTrip, tripChanged } from "./state.js";
import { getRate, getRoadLength } from "./api.js";
import { totalOf } from "./budget.js";
import { suggestActivity } from "./itinerary.js";
import { placeField } from "./place-field.js";
import { save } from "./storage.js";
import { copyTemplate, focusOn, loadingCards, noticeCard } from "./ui.js";
import { countText, dateIn, daysBetween, moneyText, numberText, placeText } from "./utils.js";

const panel = document.querySelector("#travel");
const homeField = document.querySelector("#home-field");
const homeLine = document.querySelector("#home-line");
const note = document.querySelector("#travel-note");
const list = document.querySelector("#ways");
const stay = document.querySelector("#stay");
let isChanging = false;   // true while the visitor picks another home city

// ---------- The numbers behind the estimates (looked up on 29 December 2026) ----------

// Rupees for ONE person, there and back: base + perKm for each kilometre between the two cities.
// A car costs the same for up to four people.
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

// Small places rarely have a station or an airport. Munnar, for example, is 110 km from the airport of Kochi.
// So a flight or a train gets this on top for each small place: a bus or a shared taxi for one person,
// there and back, and the hours for one way. Both numbers are our own guess.
const lastPart = { price: 1500, hours: 3 };
const isSmall = (city) => city.population !== null && city.population < 100000;

// From how many rupees a night you usually get each kind of place: a bed for one person in the hostel,
// a room for two in the others. Rounded by us from these averages:
// hostels in India 200 to 600 and in Europe 31 euros, three stars in India 2,500 to 4,700,
// hotel chains in India 8,500, two, three and four stars in Paris 130, 180 and 274 euros.
const places = [
  { name: "a hostel", india: 500, abroad: 2500 },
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
function findWays(from, to, roadKm, rate, people) {
  const airKm = airDistance(from, to);
  if (airKm < 10) return [];   // the trip stays in the same city

  const all = prices[regionOf(from, to)].map((way) => {
    const km = way.name === "Flight" ? airKm : roadKm;
    const tickets = way.name === "Car" ? Math.ceil(people / 4) : people;
    const hasLastPart = way.name === "Flight" || way.name === "Train";
    const lastParts = hasLastPart ? [from, to].filter(isSmall).length : 0;   // 0, 1 or 2
    return {
      name: way.name,
      price: roughly((way.base + way.perKm * km + lastParts * lastPart.price) * tickets * rate),
      hours: km / way.speed + way.wait + lastParts * lastPart.hours,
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

const homeInput = document.querySelector("#home-input");
const home = placeField(homeInput, document.querySelector("#home-list"), (city) => {
  state.homeCity = { ...city, isHere: false };
  save("home", state.homeCity);
  isChanging = false;
  tripChanged();   // draws this panel again, and the line about saved data in Settings
  focusOn("#home-line button");
});

// ---------- The buttons ----------

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  if (button.dataset.action === "retry-travel") load();
  if (button.dataset.action === "add-way") addWay(button.dataset.way);
  if (button.dataset.action === "change-home") {
    isChanging = true;
    home.set(state.homeCity);
    draw();
    homeInput.select();   // also puts the cursor there, so typing replaces the old name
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
    notes: `The cost is an estimate for ${countText(trip.people, "traveller")}, there and back.`
  });
}

// ---------- Loading ----------

// The road, the rate and the prices only depend on these six values. While they stay the same, nothing is loaded
// again, so a new activity or another budget only draws the panel.
function journeyKey() {
  const { destination, currency, people } = currentTrip();
  const { latitude, longitude } = state.homeCity ?? {};
  return [latitude, longitude, destination.latitude, destination.longitude, currency, people].join(" ");
}

document.addEventListener("tripchange", () => {
  // The visitor's own city, if the browser shared it, waits as a suggestion. Only a click saves it.
  const here = state.destination;
  if (here?.isHere && here.country !== "" && homeInput.value === "") home.offer([here]);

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
  const { destination, currency, people } = currentTrip();
  const from = state.homeCity;
  const travel = { status: "loading", key: journeyKey(), ways: [] };
  state.travel = travel;
  draw();

  try {
    const [roadKm, { rate }] = await Promise.all([
      from ? getRoadLength(from, destination) : null,
      currency === "INR" ? { rate: 1 } : getRate("INR", currency)
    ]);
    travel.rate = rate;
    if (from) travel.ways = findWays(from, destination, roadKm, rate, people);
    travel.status = "success";
  } catch (error) {
    travel.status = "error";
  }
  if (state.travel === travel && currentTrip()) draw();
}

// ---------- Links to other websites ----------

// Airlines and hotels sell nothing for days that are over
const isAhead = (trip) => trip.startDate >= dateIn();

// "Munnar, Kerala, India", ready for a link. The region matters: there is more than one Manali.
const addressOf = (city) => encodeURIComponent(`${city.name}, ${placeText(city)}`);

function wayLink(name, trip) {
  const from = state.homeCity;
  const to = trip.destination;
  if (name === "Flight") {
    const back = trip.endDate > trip.startDate ? ` through ${trip.endDate}` : "";
    const group = trip.people > 1 ? ` for ${trip.people} adults` : "";
    const question = `Flights from ${from.name} to ${to.name} on ${trip.startDate}${back}${group}`;
    return `https://www.google.com/travel/flights?q=${encodeURIComponent(question)}&curr=${trip.currency}&hl=en`;
  }
  const mode = name === "Car" ? "driving" : "transit";
  return `https://www.google.com/maps/dir/?api=1&origin=${addressOf(from)}&destination=${addressOf(to)}&travelmode=${mode}`;
}

// With a limit, only places up to this price per night. Without one, the cheapest places come first.
// A small budget gets no limit, because a list that starts with the cheapest is better than an empty page.
function hotelLink(trip, limit) {
  const wish = limit ? "nflt=" + encodeURIComponent(`price=${trip.currency}-min-${Math.ceil(limit)}-1`) : "order=price";
  return `https://www.booking.com/searchresults.html?ss=${addressOf(trip.destination)}` +
    `&checkin=${trip.startDate}&checkout=${trip.endDate}&group_adults=${trip.people}&no_rooms=${roomsFor(trip.people)}` +
    `&selected_currency=${trip.currency}&${wish}`;
}

const roomsFor = (people) => Math.ceil(people / 2);

// ---------- Drawing ----------

function draw() {
  const trip = currentTrip();
  const { status, ways } = state.travel;
  const from = state.homeCity;
  homeField.hidden = from !== null && !isChanging;
  homeLine.hidden = !homeField.hidden;
  homeLine.querySelector("b").textContent = from ? `${from.name}, ${from.country}` : "";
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
    if (from && !best) note.textContent = `This trip stays in ${from.name}, so you are already there.`;
    if (best) note.textContent = `Our suggestion: ${best.name.toLowerCase()}. It is ${reason}`;
    if (best && isSmall(trip.destination) && best.name !== "Car" && best.name !== "Bus") {
      note.textContent += ` ${trip.destination.name} is a small place, so the last part may be by bus or taxi.`;
    }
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
  const priceOf = (place) => {
    const count = place.name === "a hostel" ? trip.people : roomsFor(trip.people);
    return roughly(place[regionOf(trip.destination)] * count * rate);
  };
  const left = trip.budget - totalOf(trip.activities) - (journey ? journey.price : 0);
  const perNight = Math.min(roughly((left * sleepShare) / nights), roughly(mostPerNight * rate));
  const kind = places.findLast((place) => perNight >= priceOf(place));

  const after = journey ? ` after the ${journey.name.toLowerCase()}` : "";
  const cheapest = `Even a hostel costs about ${money(priceOf(places[0]))} a night.`;
  if (left <= 0) say(`Nothing is left of your budget${after}. ${cheapest}`);
  else if (!kind) say(`Half of what is left${after} is about ${money(perNight)} a night. ${cheapest}`);
  else say(`Half of what is left${after} is about ${money(perNight)} a night. That usually pays for ${kind.name}.`);

  // From a comfortable hotel upwards there is enough to choose from, so the budget can be the limit
  const limit = places.indexOf(kind) >= 2 ? perNight : null;
  link.href = hotelLink(trip, limit);
  link.querySelector("span").textContent = limit ? `Places up to ${money(limit)} per night` : "Cheapest places first";
}
