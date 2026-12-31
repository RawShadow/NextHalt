// Trips: the form to plan one, the cards on the Saved trips screen, and what their buttons do (Feature 10).
import { state, currentTrip, openTrip, tripChanged } from "./state.js";
import { checkTrip } from "./validation.js";
import { copyTemplate, fillForm, focusOn, readForm, showErrors, showScreen, showToast } from "./ui.js";
import { balanceOf } from "./budget.js";
import { drawCard } from "./scene.js";
import { placeField } from "./place-field.js";
import { resetSearch, showCity } from "./search.js";
import { followCity } from "./currency.js";
import { countdownText, countText, dateIn, isSamePlace, numberText, rangeText, toNumber } from "./utils.js";

const dialog = document.querySelector("#trip-dialog");
const form = document.querySelector("#trip-form");
const list = document.querySelector("#trip-list");
const newTripButton = list.querySelector(".new-trip");
let editedId;   // the trip in the form, or undefined for a new one

// "Where to?" A new trip without a name gets one from the place.
const place = placeField(form.elements.place, document.querySelector("#place-list"), (city) => {
  if (form.elements.name.value === "") form.elements.name.value = `${city.name} trip`;
  form.elements.name.focus();
});

const findTrip = (id) => state.trips.find((trip) => trip.id === id);

// ---------- The buttons ----------

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  // The trip on the card with this button. The button on the itinerary screen means the open trip.
  const id = button.closest(".trip")?.dataset.id ?? state.tripId;

  if (button.dataset.action === "add-trip") showForm();
  if (button.dataset.action === "add-trip-here") showForm(undefined, state.destination);
  if (button.dataset.action === "edit-trip") showForm(id);
  if (button.dataset.action === "open-trip") visitTrip(id);
  if (button.dataset.action === "copy-trip") copyTrip(id);
  if (button.dataset.action === "delete-trip") deleteTrip(id);
});

// Goes to the city of a trip, so its weather and its currency load too
function visitTrip(id) {
  resetSearch("");   // also stops the page from still jumping to the visitor's own city
  showCity(findTrip(id).destination, id);
  showScreen("itinerary");
}

function copyTrip(id) {
  const copy = structuredClone(findTrip(id));   // a full copy, with a list of activities of its own
  copy.id = String(Date.now());
  copy.name = `Copy of ${copy.name}`;
  copy.createdAt = dateIn();
  state.trips.push(copy);
  tripChanged();
  showToast(`${copy.name} saved`);
}

function deleteTrip(id) {
  const deleted = findTrip(id);
  state.trips = state.trips.filter((trip) => trip.id !== id);
  tripChanged();

  showToast(`${deleted.name} deleted`, () => {   // this function runs when Undo is pressed
    state.trips.push(deleted);
    tripChanged();
  });
  focusOn("#toast button");
}

// ---------- The form ----------

// Opens the pop-up. It is filled in for editing, and empty for a new trip. A new trip can start with a city.
function showForm(id, city = null) {
  const trip = findTrip(id);
  editedId = id;

  document.querySelector("#trip-title").textContent = trip ? "Edit trip" : "Plan a trip";
  fillForm(form, trip ? { ...trip, budget: numberText(trip.budget) } : { currency: state.homeCurrency, people: 1 });
  place.set(trip ? trip.destination : city);
  showErrors(form, []);
  dialog.showModal();
}

form.addEventListener("submit", (event) => {
  const { place: text, ...values } = readForm(form);   // everything except the text of "Where to?"
  values.destination = place.get();                    // the city itself is better, with its position
  const errors = checkTrip(values, findTrip(editedId));
  showErrors(form, errors);
  if (errors.length > 0) {
    event.preventDefault();   // the pop-up stays open
    return;
  }

  values.budget = toNumber(values.budget);
  values.people = Number(values.people);
  values.destination = { ...values.destination, isHere: false };   // later the visitor may be somewhere else
  if (editedId === undefined) {
    addTrip(values);
  } else {
    state.trips = state.trips.map((trip) => (trip.id === editedId ? { ...trip, ...values } : trip));
    tripChanged();
    showToast(`${values.name} saved`);
  }

  // The page follows the open trip: to another city, or only with the budget for the converter
  const trip = currentTrip();
  if (!trip) return;
  if (isSamePlace(trip.destination, state.destination)) followCity(state.destination);
  else visitTrip(trip.id);
});

function addTrip(values) {
  const trip = {
    id: String(Date.now()),   // the moment it was created, in milliseconds
    ...values,
    createdAt: dateIn(),
    look: state.look,   // the scene for its card
    activities: []
  };
  state.trips.push(trip);
  resetSearch("");
  openTrip(trip.id);
  showScreen("itinerary");
  showToast(`${trip.name} saved. Now add your first stop.`);
  focusOn("#trip-buttons [data-action=add-activity]");
}

// ---------- The cards ----------

document.addEventListener("tripchange", drawTrips);

function drawTrips() {
  const count = state.trips.length;
  document.querySelector("#trip-count").textContent =
    count === 0 ? "You have not created any trips yet" : `${countText(count, "trip")} on this device`;

  // The id is the time of creation, so the highest one is the newest
  const newestFirst = [...state.trips].sort((a, b) => b.id - a.id);
  list.replaceChildren(...newestFirst.map(tripCard), newTripButton);
}

function tripCard(trip) {
  const card = copyTemplate("trip-card");
  const { text, percent } = balanceOf(trip);
  const { name, country, timezone } = trip.destination;
  const place = country === "" || country === name ? name : `${name}, ${country}`;
  card.dataset.id = trip.id;
  card.dataset.weather = trip.look;

  card.querySelector("h2").textContent = trip.name;
  card.querySelector("p").textContent = [
    place,
    rangeText(trip.startDate, trip.endDate),
    countdownText(trip.startDate, trip.endDate, dateIn(timezone))
  ].join("\n");
  card.querySelector("b").textContent = text;
  card.querySelector("span").textContent = `${percent}% used`;
  card.querySelector(".meter i").style.width = Math.min(percent, 100) + "%";
  card.querySelectorAll("[aria-label]").forEach((button) => {
    button.setAttribute("aria-label", `${button.getAttribute("aria-label")} ${trip.name}`);   // "Edit Paris in March"
  });

  drawCard(card);
  return card;
}
