// Where the visitor is: for the first city on the page, and for a button on the Search screen.
import { state, currentTrip, paris } from "./state.js";
import { getPlace } from "./api.js";
import { chooseCity, resetSearch, showCity } from "./search.js";

const input = document.querySelector("#search-input");
let fallback = paris;   // shown when the visitor's own city takes too long

// The page opens the way it was left: with the last trip, when one was open.
// Otherwise it asks for the visitor's city. The visitor may never answer the browser's question,
// so the page waits 1.5 seconds at most.
export function showFirstCity() {
  const trip = currentTrip();
  if (trip) {
    showCity(trip.destination, trip.id);
    return;
  }
  setTimeout(showFallback, 1500);
  locate(showCity, showFallback);
}

function showFallback() {
  if (state.destination === null) showCity(fallback);
}

document.querySelector("#location-button").addEventListener("click", () => {
  resetSearch("Finding your location…");
  locate(chooseCity, () => resetSearch("Your browser didn't share your location"));
});

// Calls show with the visitor's city, or giveUp when there is no position.
// Does nothing when the visitor is typing, or has searched or chosen a city in the meantime.
async function locate(show, giveUp) {
  const search = state.search;   // every search and every choice puts a new object there
  const isLate = () => state.search !== search || input.value !== "";

  try {
    const here = await askPosition();
    if (isLate()) return;
    fallback = here;   // better than Paris, even while the name is still on its way
    const city = await getPlace(here).catch(() => here);   // the weather works without a name too
    if (!isLate()) show(city);
  } catch (error) {
    if (!isLate()) giveUp();
  }
}

// The visitor's position, as a city that has no name yet. Fails when the visitor refuses,
// when it takes longer than 8 seconds, or when the browser has no geolocation.
async function askPosition() {
  const { coords } = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 });
  });

  return {
    id: 0, name: "Your location", kind: "", region: "", country: "", countryCode: "", population: null,
    isHere: true,
    // Two decimals are about 1 km: enough for the weather, and the address stays private
    latitude: Number(coords.latitude.toFixed(2)),
    longitude: Number(coords.longitude.toFixed(2)),
    // Browsers still use the old name of Kolkata
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone.replace("Calcutta", "Kolkata")
  };
}
