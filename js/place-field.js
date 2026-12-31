// A field for choosing a place. While somebody types, suggestions appear below it.
// The trip form uses it for "Where to?", and "Getting there" for the city where the trip starts.
import { findPlaces } from "./search.js";
import { clearError, copyTemplate } from "./ui.js";
import { placeText } from "./utils.js";

// Turns an input and an empty list into such a field. onChoose gets the city that was picked.
// The field remembers the whole city and not only its name, because there is more than one Manali.
export function placeField(input, list, onChoose) {
  let chosen = null;
  let typingTimer;

  // Debounce, as in search.js: the search waits until nobody has typed for 400 milliseconds
  input.addEventListener("input", () => {
    chosen = null;   // the text no longer belongs to the city
    list.replaceChildren();
    clearTimeout(typingTimer);
    typingTimer = setTimeout(suggest, 400);
  });

  // The Enter key takes the first suggestion, and doesn't send the form with half a name
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || chosen !== null) return;
    event.preventDefault();
    list.querySelector("button")?.click();
  });

  async function suggest() {
    const text = input.value.trim();
    if (text.length < 2) return;

    let places = [];
    let message = "No place has this name. Check the spelling.";
    try {
      places = await findPlaces(text);
    } catch (error) {
      message = "The city search gave no answer. Check your internet connection.";
    }
    if (input.value.trim() !== text || chosen !== null) return;   // too late: the text has changed since

    if (places.length > 0) offer(places.slice(0, 5));
    else list.replaceChildren(message);
  }

  // Shows these cities as buttons
  function offer(cities) {
    list.replaceChildren(...cities.map((city) => {
      const line = copyTemplate("suggestion");
      line.querySelector("b").textContent = city.name;
      line.querySelector("span").textContent = placeText(city);
      line.querySelector("button").addEventListener("click", () => {
        set(city);
        onChoose(city);
      });
      return line;
    }));
  }

  // Writes a city into the field, or empties it with null
  function set(city) {
    clearTimeout(typingTimer);
    chosen = city;
    input.value = city ? [city.name, placeText(city)].filter((part) => part !== "").join(", ") : "";
    list.replaceChildren();
    clearError(input);
  }

  return { set, offer, get: () => chosen };
}
