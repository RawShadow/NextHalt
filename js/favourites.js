// Favourite cities: the star on the dashboard and the cards on the Search screen (Feature 11).
import { state, currentFavourite, favouritesChanged } from "./state.js";
import { chooseCity } from "./search.js";
import { drawCard } from "./scene.js";
import { copyTemplate, noticeCard, showToast } from "./ui.js";

const star = document.querySelector("#star-button");
const list = document.querySelector("#favourites");

star.addEventListener("click", () => {
  const city = state.destination;
  const favourite = currentFavourite();

  if (favourite) {
    state.favourites = state.favourites.filter((one) => one !== favourite);
    showToast(`${city.name} is no longer a favourite`);
  } else {
    // isHere: later the visitor may be somewhere else. look: the scene for its card.
    state.favourites = [{ ...city, isHere: false, look: state.look }, ...state.favourites];
    showToast(`${city.name} is a favourite now. You find it on the Search screen.`);
  }
  favouritesChanged();
});

// One listener for all cards (event delegation)
list.addEventListener("click", (event) => {
  const card = event.target.closest(".favourite");
  if (card) chooseCity(state.favourites[card.dataset.index]);
});

// ---------- Drawing ----------

document.addEventListener("favouritechange", drawFavourites);
document.addEventListener("favouritechange", drawStar);
document.addEventListener("tripchange", drawStar);   // this event is also sent for every new city

function drawStar() {
  star.hidden = state.destination === null;
  star.setAttribute("aria-pressed", currentFavourite() !== undefined);
}

function drawFavourites() {
  const cards = state.favourites.map((city, index) => {
    const item = copyTemplate("favourite-card");
    const card = item.querySelector(".favourite");
    card.dataset.index = index;
    card.dataset.weather = city.look;
    card.querySelector("strong").textContent = city.name;
    card.querySelector(".country").textContent = city.country;
    drawCard(card);
    return item;
  });

  const empty = noticeCard("No favourites yet", "Open a city and press the star below its name.");
  list.replaceChildren(...(cards.length > 0 ? cards : [empty]));
}
