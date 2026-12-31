// Starts the app and handles the buttons, the theme and the settings.
import { state } from "./state.js";
import { showScreen } from "./ui.js";
import { showLook, pickLook, drawCard } from "./scene.js";
import { timeIn } from "./utils.js";
import { drawSearch } from "./search.js";
import { drawWeather, drawTime, drawScene } from "./weather.js";
import { showFirstCity } from "./location.js";

const app = document.querySelector(".app");

// ---------- Theme ----------

// "auto" lets the weather decide. "light" and "dark" override it.
function showTheme(theme) {
  state.theme = theme;

  if (theme === "auto") {
    app.removeAttribute("data-theme");
  } else {
    app.dataset.theme = theme;
  }

  document.querySelectorAll("[data-theme-choice]").forEach((button) => {
    button.setAttribute("aria-pressed", button.dataset.themeChoice === theme);
  });
}

// ---------- Clicks ----------

// One listener for the whole page. It finds the button that was clicked
// and checks which data attribute it has.
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.dataset.go) showScreen(button.dataset.go);
  if (button.dataset.themeChoice) showTheme(button.dataset.themeChoice);
  if (button.dataset.open) document.getElementById(button.dataset.open).showModal();
  if ("close" in button.dataset) button.closest("dialog").close();
});

// The header button switches to the opposite of what is on screen now
document.querySelector("#theme-button").addEventListener("click", () => {
  const isDark = getComputedStyle(app).colorScheme === "dark";
  showTheme(isDark ? "light" : "dark");
});

document.querySelector("#look-select").addEventListener("change", (event) => {
  state.preview = event.target.value;
  drawScene();
});

// ---------- Forms ----------

document.querySelector("#converter-form").addEventListener("submit", (event) => {
  event.preventDefault();   // no page reload. Milestone 4 does the conversion here.
});

// ---------- Start ----------

document.querySelectorAll(".card").forEach(drawCard);
// Until the weather arrives, guess: a clear day of 20 degrees from 6 to 6, and night after that.
// Without a time zone, timeIn gives the visitor's own clock.
showLook(pickLook("sunny", 20, timeIn(), "06:00", "18:00"));
drawSearch();
drawWeather();
showFirstCity();
setInterval(drawTime, 10000);   // every 10 seconds, so the clock is never far behind
