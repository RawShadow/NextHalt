// The scenery behind the page.
// A "look" is one word for the weather: sunny, dull, rain, storm, snow, fog, sunset or night.
import { state, currentTrip, tripChanged } from "./state.js";
import { minutes } from "./utils.js";
import { runFog } from "./fog.js";

const app = document.querySelector(".app");
const mainScene = document.querySelector("#main-scene");
const bridge = document.querySelector(".bridge");
const template = document.querySelector("#scenery");
const prefersCalm = matchMedia("(prefers-reduced-motion: reduce)");
let stormTimer;

// Copies the scenery and labels it with a look.
// scenery.css then shows only the pieces that belong to that look.
function makeLayer(look, address = "") {
  const layer = document.createElement("div");
  layer.className = "layer";
  layer.dataset.weather = look;
  layer.append(template.content.cloneNode(true));
  layer.querySelector(".landscape").src = `images/${look}.svg${address}`;
  return layer;
}

// Changes the weather of the whole page.
// The new scene fades in on top of the old one, and then the old one is removed.
export function showLook(look) {
  // The open trip remembers the weather for its card
  const trip = currentTrip();
  if (trip && trip.look !== look) {
    trip.look = look;
    tripChanged();
  }

  const oldLayers = mainScene.querySelectorAll(".layer");
  if (oldLayers.length > 0 && look === state.look) return;   // this weather is already showing

  state.look = look;
  app.dataset.weather = look;
  bridge.before(makeLayer(look));
  setTimeout(() => oldLayers.forEach((layer) => layer.remove()), 1200);

  // Stop any lightning. In a storm, the first strike waits until the old scene is gone.
  clearTimeout(stormTimer);
  mainScene.classList.remove("lightning");
  if (look === "storm") stormTimer = setTimeout(strike, 1300);

  runFog(look === "fog");
}

// Draws the small scene on a card, using the weather written on the card
export function drawCard(card) {
  // "?card" makes it a picture of its own, and "#still" stops the movement inside it (see the SVG files).
  // Several moving landscapes on one page would make it slow.
  card.querySelector(".scene").replaceChildren(makeLayer(card.dataset.weather, "?card#still"));
}

// Rain, snow, fog and storms look the same by day and by night. In dry weather the time decides:
// "sunset" within 45 minutes of sunrise or sunset, and "night" when it is dark.
export function pickLook(look, temperature, now, sunrise, sunset) {
  if (look !== "sunny" && look !== "dull") return look;
  if (temperature <= -10) return "snow";    // frozen places, such as the poles
  if (sunrise === sunset) return "night";   // polar night: the sun doesn't rise

  const sinceSunrise = minutes(now) - minutes(sunrise);
  const untilSunset = minutes(sunset) - minutes(now);
  if (Math.abs(sinceSunrise) <= 45 || Math.abs(untilSunset) <= 45) return "sunset";
  if (sinceSunrise < 0 || untilSunset < 0) return "night";
  return look;
}

// Where a time lies between midnight on the left (0%) and midnight on the right (100%)
function acrossDay(time) {
  return (minutes(time) / 1440) * 100 + "%";   // 1440 minutes in a day
}

export function showTrain(now) {
  app.style.setProperty("--now", acrossDay(now));
  app.style.setProperty("--minutes", minutes(now));   // turns the hands of the station clock
}

// Colours the railway line between sunrise and sunset, and sets the height of the sun
export function showDaylight(now, sunrise, sunset) {
  app.style.setProperty("--sunrise", acrossDay(sunrise));
  app.style.setProperty("--sunset", acrossDay(sunset));

  // 0 at sunrise, 1 at sunset. The sine curve lifts the sun highest halfway between them.
  let daylight = (minutes(now) - minutes(sunrise)) / (minutes(sunset) - minutes(sunrise) || 1);
  daylight = Math.min(1, Math.max(0, daylight));
  app.style.setProperty("--sun-height", Math.sin(daylight * Math.PI));
}

// ---------- The last train ----------

// An IntersectionObserver tells when an element comes into view.
// Here it waits until 40% of the station at the bottom of the page is visible.
const halt = document.querySelector(".halt");
const watcher = new IntersectionObserver((entries) => {
  if (!entries[0].isIntersecting) return;
  halt.classList.add("arrived");   // the CSS lets the train roll in
  watcher.disconnect();            // it arrives once, and then it stays
}, { threshold: 0.4 });
watcher.observe(halt);

// ---------- Lightning ----------

// One jagged line: step down a little and sideways at random until it is long enough.
// leaning pushes it to one side, which is how the forks spread out.
function jaggedLine(x, y, length, leaning) {
  const points = [[x, y]];
  const end = y + length;
  while (y < end) {
    x += (Math.random() - 0.5) * 30 + leaning;
    y += 6 + Math.random() * 15;
    points.push([x, y]);
  }
  return points;
}

// Draws a new bolt in a new place, flashes it, then books the next one
function strike() {
  if (prefersCalm.matches) return;

  const [trunk, ...forks] = mainScene.querySelectorAll(".bolt polyline");
  const trunkPoints = jaggedLine(130, 0, 330, 0);
  trunk.setAttribute("points", trunkPoints.join(" "));

  forks.forEach((fork, index) => {
    const startAt = Math.floor(Math.random() * trunkPoints.length * 0.7);
    const [x, y] = trunkPoints[startAt];
    const leaning = index % 2 === 0 ? 11 : -11;
    fork.setAttribute("points", jaggedLine(x, y, 50 + Math.random() * 80, leaning).join(" "));
  });

  // Between 45% and 80% of the way across: to the right of the city's name
  mainScene.style.setProperty("--strike-x", 45 + Math.random() * 35 + "%");
  mainScene.classList.add("lightning");
  setTimeout(() => mainScene.classList.remove("lightning"), 950);

  stormTimer = setTimeout(strike, 1700 + Math.random() * 2600);
}
