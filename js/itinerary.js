// The activities of the open trip: the form, the filters, overlaps and drawing (Features 6 and 7).
import { state, currentTrip, tripChanged } from "./state.js";
import { checkActivity } from "./validation.js";
import { copyTemplate, fillForm, focusOn, noticeCard, readForm, showErrors, showToast } from "./ui.js";
import { colourOf, totalOf } from "./budget.js";
import { dayWeather } from "./trip-weather.js";
import {
  countdownText, countText, dateIn, dayText, daysBetween, moneyText, numberText, rangeText, shortDayText, toNumber
} from "./utils.js";

const dialog = document.querySelector("#activity-dialog");
const form = document.querySelector("#activity-form");
const overlapLine = document.querySelector("#overlap-line");
const dayFilter = document.querySelector("#day-filter");
const categoryFilter = document.querySelector("#category-filter");
let editedId;   // the activity in the form, or undefined for a new one

// ---------- Lists ----------

// Sorts by date and then by start time. "2027-03-11" + "10:00" can be compared like words.
function inOrder(activities) {
  return [...activities].sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1));
}

// Two activities on the same day overlap when each one starts before the other one ends
function overlapOf(activity, activities) {
  return activities.find((other) =>
    other.id !== activity.id && other.date === activity.date &&
    other.start < activity.end && activity.start < other.end);
}

function overlapText(other) {
  return `Overlaps with ${other.title}, ${other.start} to ${other.end}`;
}

// "3 stops, ₹6,200"
function sumText(activities) {
  return `${countText(activities.length, "stop")}, ${moneyText(totalOf(activities), currentTrip().currency)}`;
}

// ---------- The form ----------

// One listener for every button, also for the ones on cards that don't exist yet (event delegation)
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const id = button.closest("[data-id]")?.dataset.id;   // the activity that the button belongs to

  if (button.dataset.action === "add-activity") showForm();
  if (button.dataset.action === "edit-activity") showForm(id);
  if (button.dataset.action === "delete-activity") deleteActivity(id);
  if (button.dataset.action === "print") window.print();   // css/print.css turns the page into a plain list
});

// Opens the pop-up: empty for a new activity, or filled in for editing
function showForm(id) {
  const trip = currentTrip();
  const activity = trip.activities.find((one) => one.id === id);
  editedId = id;

  document.querySelector("#activity-title").textContent = activity ? "Edit activity" : "Add activity";
  document.querySelector("#cost-label").textContent = `Cost in ${trip.currency}` + (trip.people > 1 ? ", for everyone" : "");
  form.elements.date.min = trip.startDate;   // the calendar offers only the days of the trip
  form.elements.date.max = trip.endDate;

  if (activity) {
    fillForm(form, { ...activity, cost: numberText(activity.cost) });
  } else {
    fillForm(form, { date: state.filters.date || trip.startDate, category: state.filters.category || "Sightseeing" });
  }
  showErrors(form, []);
  showOverlap();
  dialog.showModal();
}

// Opens the pop-up for a new activity that is partly filled in (see travel.js).
// Only the times are missing, so the cursor waits there.
export function suggestActivity(values) {
  showForm();
  fillForm(form, values);
  form.elements.start.focus();
}

form.addEventListener("submit", (event) => {
  const trip = currentTrip();
  const values = readForm(form);
  const errors = checkActivity(values, trip);
  showErrors(form, errors);
  if (errors.length > 0) {
    event.preventDefault();   // the pop-up stays open
    return;
  }

  values.cost = toNumber(values.cost);
  const id = editedId ?? String(Date.now());
  if (editedId === undefined) {
    trip.activities.push({ id, ...values });
  } else {
    trip.activities = trip.activities.map((one) => (one.id === id ? { id, ...values } : one));
  }

  // Filters must not hide what was just saved
  if (state.filters.date !== "") state.filters.date = values.date;
  if (state.filters.category !== values.category) state.filters.category = "";

  tripChanged();
  showToast(`${values.title} saved`);
  focusOn(`#plan [data-id="${id}"] [data-action=edit-activity]`);
});

// Warns while the times are being chosen
form.addEventListener("input", showOverlap);

function showOverlap() {
  const values = { ...readForm(form), id: editedId };
  const other = overlapOf(values, currentTrip().activities);
  overlapLine.textContent = other ? `${overlapText(other)}. You can still save it.` : "";
}

function deleteActivity(id) {
  const trip = currentTrip();
  const deleted = trip.activities.find((one) => one.id === id);
  trip.activities = trip.activities.filter((one) => one.id !== id);
  tripChanged();

  showToast(`${deleted.title} deleted`, () => {   // this function runs when Undo is pressed
    trip.activities.push(deleted);
    tripChanged();
  });
  focusOn("#toast button");
}

// ---------- The filters ----------

dayFilter.addEventListener("click", (event) => {
  const pill = event.target.closest("button");
  if (!pill) return;
  state.filters.date = pill.dataset.day;
  drawItinerary();
  dayFilter.querySelector("[aria-pressed=true]").focus();   // the pills are new, so the focus was lost
});

categoryFilter.addEventListener("change", () => {
  state.filters.category = categoryFilter.value;
  drawItinerary();
});

function drawFilters(days) {
  if (!days.includes(state.filters.date)) state.filters.date = "";   // the dates of the trip have changed

  const pills = ["", ...days].map((day) => {
    const pill = document.createElement("button");
    pill.className = "pill";
    pill.dataset.day = day;
    pill.textContent = day === "" ? "All days" : shortDayText(day);
    pill.setAttribute("aria-pressed", day === state.filters.date);
    return pill;
  });
  dayFilter.replaceChildren(...pills);
  categoryFilter.value = state.filters.category;
}

// ---------- The itinerary screen ----------

document.addEventListener("tripchange", drawItinerary);
document.addEventListener("tripchange", drawNextStops);

function drawItinerary() {
  const trip = currentTrip();
  document.querySelector("#trip-name").textContent = trip ? trip.name : "Itinerary";
  document.querySelector("#trip-dates").textContent = trip ? rangeText(trip.startDate, trip.endDate) : "No trip is open";
  document.querySelector("#trip-buttons").hidden = !trip;
  document.querySelector("#filters").hidden = !trip;

  const plan = document.querySelector("#plan");
  if (!trip) {
    plan.replaceChildren(noticeCard("No trip is open", "Plan a new one, or open one from Saved trips.", "add-trip", "Plan a trip"));
    return;
  }

  const days = daysBetween(trip.startDate, trip.endDate);
  drawFilters(days);

  const { date, category } = state.filters;
  const shown = inOrder(trip.activities).filter((activity) =>
    (date === "" || activity.date === date) && (category === "" || activity.category === category));

  // One block for each day that has something to show
  const blocks = days
    .map((day) => shown.filter((activity) => activity.date === day))
    .filter((activities) => activities.length > 0)
    .map(dayBlock);

  plan.replaceChildren(...(blocks.length > 0 ? blocks : [emptyCard()]));
}

function emptyCard() {
  const { date, category } = state.filters;
  if (category !== "") return noticeCard(`Nothing in ${category}`, "Choose another day or category.");
  const title = date === "" ? "No activities yet" : "No activities have been added for this date";
  return noticeCard(title, "Add what you want to see, eat and do.", "add-activity", "Add activity");
}

function dayBlock(activities) {
  const block = copyTemplate("day-block");
  block.querySelector("h2").textContent = dayText(activities[0].date);
  block.querySelector("h2").after(dayWeather(activities[0].date));   // stays hidden until the weather is known
  block.querySelector("p").textContent = sumText(activities);
  block.querySelector("ol").append(...activities.map(stopCard));
  return block;
}

// map calls this with the activity, its place in the list and the whole list
function stopCard(activity, index, list) {
  const card = copyTemplate("stop-card");
  const write = (selector, text) => (card.querySelector(selector).textContent = text);
  card.dataset.id = activity.id;
  paintLine(card, activity, list[index + 1]);

  write("time", activity.start);
  write("time + time", activity.end);
  write("h3", activity.title);
  write(".cost", moneyText(activity.cost, currentTrip().currency));
  write(".place span", activity.location);
  card.querySelector(".place a").href = mapLink(activity.location);
  write(".category span", activity.category);
  write(".notes", activity.notes);
  card.querySelector("[data-action=edit-activity]").setAttribute("aria-label", `Edit ${activity.title}`);
  card.querySelector("[data-action=delete-activity]").setAttribute("aria-label", `Delete ${activity.title}`);

  const other = overlapOf(activity, currentTrip().activities);
  card.querySelector(".message").hidden = !other;
  if (other) write(".message span", overlapText(other));
  return card;
}

// Google Maps looks for the place in the city of the trip. Nothing is sent before somebody clicks.
function mapLink(location) {
  const place = encodeURIComponent(`${location}, ${currentTrip().destination.name}`);
  return `https://www.google.com/maps/search/?api=1&query=${place}`;
}

// The line starts in the colour of this stop and ends in the colour of the next one
function paintLine(card, activity, next) {
  card.style.setProperty("--colour", colourOf(activity.category));
  if (next) card.style.setProperty("--next", colourOf(next.category));
}

// ---------- The tile on the dashboard ----------

// Without a trip: an invitation. Without activities: an empty line. Otherwise the next four stops.
function drawNextStops() {
  const trip = currentTrip();
  const tile = document.querySelector("#next-stops");
  document.querySelector(".tiles").classList.toggle("no-trip", !trip);

  if (!trip) {
    const invitation = copyTemplate("invitation");
    if (state.destination && !state.destination.isHere) {   // nobody travels to where they are
      invitation.querySelector("h2").textContent = `Plan a trip to ${state.destination.name}`;
      invitation.querySelector("button").dataset.action = "add-trip-here";
    }
    tile.replaceChildren(invitation);
    return;
  }
  if (trip.activities.length === 0) {
    tile.replaceChildren(copyTemplate("empty-day"));
    return;
  }

  // Four stops fit next to each other: the first ones from today on. After the trip, the last ones.
  const sorted = inOrder(trip.activities);
  const today = dateIn(trip.destination.timezone);
  const ahead = sorted.filter((activity) => activity.date >= today);
  const stops = ahead.length > 0 ? ahead.slice(0, 4) : sorted.slice(-4);

  const content = copyTemplate("next-stops-content");
  content.querySelector("h2").textContent = ahead.length > 0 ? "Next stops" : "Last stops";
  content.querySelector("p").textContent = countdownText(trip.startDate, trip.endDate, today);
  content.querySelector("ol").append(...stops.map(smallStop));
  if (sorted.length > stops.length) content.querySelector("button").textContent = `See all ${sorted.length} stops`;
  tile.replaceChildren(content);
}

function smallStop(activity, index, list) {
  const stop = copyTemplate("small-stop");
  paintLine(stop, activity, list[index + 1]);
  stop.querySelector("time").textContent = activity.start;
  stop.querySelector("small").textContent = shortDayText(activity.date);
  stop.querySelector("h3").textContent = activity.title;
  stop.querySelector("p").textContent = activity.location;
  stop.querySelector("b").textContent = moneyText(activity.cost, currentTrip().currency);
  return stop;
}
