// The one place that remembers what the app is showing.
// Other files import this object, change it, then redraw the part that changed.
import { isSamePlace } from "./utils.js";

export const state = {
  screen: "dashboard",   // which screen is open
  look: "",              // the weather scene behind the page
  preview: "",           // a scene chosen in Settings, or "" for the real weather
  theme: "auto",         // "auto" follows the weather, or "light" / "dark"

  search: {
    status: "idle",      // "idle", "loading", "success" or "error"
    text: "",            // what the user searched for
    results: [],         // the cities that were found
    message: ""          // a line about the visitor's location, or "" for the usual line
  },

  // The city on the dashboard. Only null at the start, while the page finds out where the visitor is.
  destination: null,

  // "loading", "success" or "error". After success it also holds the temperature, wind,
  // humidity, rain chance, weather code, sunrise, sunset and the seven days.
  weather: { status: "loading" },

  homeCurrency: "INR",   // chosen in Settings. The converter starts with it.

  // The converter. "idle" has a note that says what to do. "loading", "success" and "error"
  // have the amount and both currencies, and after success also the rate and its date.
  currency: { status: "idle", note: "Choose a city or a currency" },

  trips: [],                             // the user's own trips, each with its activities
  tripId: null,                          // the trip that is open, or null
  filters: { date: "", category: "" },   // what the itinerary shows. "" means all.

  favourites: [],                        // cities with a star, each with the weather last seen there

  homeCity: null,                        // the city where the visitor's trips start, or null

  // The journey to the open trip: "loading", "success" or "error". The key says which journey it is.
  // After success it also holds the exchange rate for rupees and the ways to travel.
  travel: { status: "loading", key: "" },

  otherCity: null,                       // the city to compare with the one on the dashboard, or null

  // The two halves of the Compare screen. Each has a city and a status of its own: "empty",
  // "loading", "success" or "error". After success it also holds the weather and the money.
  sides: [{ status: "empty" }, { status: "empty" }],

  // The weather on the dates of the open trip: "empty" without a trip, "loading", "success" or "error".
  // "question" holds the city and the dates it was asked for. After success there are also the days.
  tripWeather: { status: "empty", question: "" }
};

// ---------- The open trip ----------

// The trip that is open, or undefined when there is none
export function currentTrip() {
  return state.trips.find((trip) => trip.id === state.tripId);
}

// Opens a trip, or closes it with null. The itinerary starts again with all days and categories.
export function openTrip(id) {
  state.tripId = id;
  state.filters = { date: "", category: "" };
  tripChanged();
}

// Sends an event of our own, called "tripchange". Every part of the page that shows trips
// listens to it and draws itself again. So a change is never forgotten anywhere.
export function tripChanged() {
  document.dispatchEvent(new Event("tripchange"));
}

// ---------- Favourites ----------

// The city on the dashboard, when it has a star. Otherwise undefined.
export function currentFavourite() {
  if (state.destination === null) return undefined;
  return state.favourites.find((city) => isSamePlace(city, state.destination));
}

// The same idea as tripChanged, for favourites
export function favouritesChanged() {
  document.dispatchEvent(new Event("favouritechange"));
}

// ---------- The first city ----------

// The first city when the visitor's own city is not known, so the dashboard is never empty
export const paris = {
  id: 2988507,
  name: "Paris",
  kind: "",              // "" for a town, otherwise "Island", "Mountain", "Country"…
  region: "Île-de-France Region",
  country: "France",
  countryCode: "FR",
  latitude: 48.85341,
  longitude: 2.3488,
  timezone: "Europe/Paris",
  population: 2138551
};
