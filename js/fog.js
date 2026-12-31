// The thick fog over the scene. The mouse wipes it away, and in about a minute it is thick again.
import { state } from "./state.js";

// The fog is a very small canvas that CSS stretches over the scene. Each of its pixels is one square of fog.
const canvas = document.querySelector(".thick-fog");
const pen = canvas.getContext("2d");
const { width, height } = canvas;
const pixels = pen.createImageData(width, height);   // four numbers for each square: red, green, blue, opacity
const goal = [];   // how much fog a square should have: 0 is wiped away, 1 is all of it
const fog = [];    // how much it has now. This follows the goal softly.
for (let i = 0; i < width * height; i++) {
  goal[i] = 1;
  fog[i] = 1;
  pixels.data.set([228, 235, 232], i * 4);
}

// Real fog is uneven. The picture of the drifting wisps, drawn very small, tells how thick each square is.
let patches = [];
const picture = new Image();
picture.src = "images/fog-page.webp";
picture.addEventListener("load", () => {
  pen.drawImage(picture, 0, 0, width, height);
  patches = pen.getImageData(0, 0, width, height).data;
});

// Wipes around one place. The nearer a square is, the less fog stays. From 27 squares away, nothing changes.
function wipe(x, y) {
  for (let i = 0; i < fog.length; i++) {
    const across = (i % width) - x;
    const down = Math.floor(i / width) - y;
    const near = Math.max(0, 1 - (across ** 2 + down ** 2) / 27 ** 2);   // 1 in the middle, 0 at the edge
    goal[i] = Math.min(goal[i], 1 - near ** 2);
  }
}

let last = { time: 0 };   // where the mouse was, and when
document.addEventListener("mousemove", (event) => {
  if (state.look !== "fog" || state.screen === "compare") return;

  // From a place in the window to a square of the fog
  const box = canvas.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * width;
  const y = ((event.clientY - box.top) / box.height) * height;

  // A fast mouse jumps, so wipe in small steps from its last place to here. After a short break, a new trail starts.
  if (event.timeStamp - last.time > 200) last = { x, y };
  const steps = Math.ceil(Math.hypot(x - last.x, y - last.y) / 8) || 1;
  for (let step = 1; step <= steps; step++) {
    wipe(last.x + ((x - last.x) * step) / steps, last.y + ((y - last.y) * step) / steps);
  }
  last = { x, y, time: event.timeStamp };
});

// 50 times a second, a little fog comes back everywhere and the canvas is drawn again
function moveFog() {
  for (let i = 0; i < fog.length; i++) {
    goal[i] = Math.min(1, goal[i] + 1 / 3000);   // 3000 times take 60 seconds
    fog[i] += (goal[i] - fog[i]) * 0.07;         // only part of the way each time, so the fog melts away
    pixels.data[i * 4 + 3] = 380 * fog[i] + 0.7 * patches[i * 4 + 3] - 180;   // thin places open first and close last
  }
  pen.putImageData(pixels, 0, 0);
}

let timer;
// scene.js calls this when the weather changes. In other weather the timer stops, so the fog costs nothing.
export function runFog(isFoggy) {
  clearInterval(timer);
  goal.fill(1);
  if (isFoggy) timer = setInterval(moveFog, 20);
}
