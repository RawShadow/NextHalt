// The budget of a trip: adding up the costs and drawing them (Feature 8).
import { currentTrip } from "./state.js";
import { copyTemplate } from "./ui.js";
import { daysBetween, moneyText } from "./utils.js";

// The six budget categories. "holds" lists the kinds of activities that count towards each one,
// so every activity belongs to exactly one category.
export const categories = [
  { name: "Accommodation", colour: "var(--accommodation)", holds: ["Hotel"] },
  { name: "Food", colour: "var(--food)", holds: ["Food"] },
  { name: "Transportation", colour: "var(--transportation)", holds: ["Transport"] },
  { name: "Activities", colour: "var(--activities)", holds: ["Sightseeing", "Adventure"] },
  { name: "Shopping", colour: "var(--shopping)", holds: ["Shopping"] },
  { name: "Other", colour: "var(--other)", holds: ["Other"] }
];

// ---------- Sums ----------

// All costs of a list of activities, added up
export function totalOf(activities) {
  return activities.reduce((sum, activity) => sum + activity.cost, 0);
}

// The colour of a stop on the metro line
export function colourOf(kind) {
  return categories.find((category) => category.holds.includes(kind)).colour;
}

// What the trip cards and the budget panels say: "₹88,500 left" and "41% used"
export function balanceOf(trip) {
  const spent = totalOf(trip.activities);
  const left = trip.budget - spent;
  return {
    spent: spent,
    left: left,
    percent: Math.round((spent / trip.budget) * 100),
    text: left < 0 ? `${moneyText(-left, trip.currency)} over budget` : `${moneyText(left, trip.currency)} left`
  };
}

// ---------- Drawing ----------

document.addEventListener("tripchange", drawBudget);

// The dashboard and the itinerary both have a budget panel. Without a trip, both are hidden.
function drawBudget() {
  const trip = currentTrip();
  document.querySelectorAll(".budget").forEach((panel) => {
    panel.hidden = trip === undefined;
    if (trip) panel.replaceChildren(budgetOf(trip, panel.closest("#dashboard") ? trip.name : "Budget"));
  });
}

function budgetOf(trip, title) {
  const content = copyTemplate("budget-content");
  const write = (selector, text) => (content.querySelector(selector).textContent = text);
  const { spent, left, percent, text } = balanceOf(trip);
  const days = daysBetween(trip.startDate, trip.endDate).length;

  write("h2", title);
  write(".used", `${percent}% used`);
  write(".amount-left", text);
  content.querySelector(".amount-left").style.setProperty("--letters", text.length);   // long amounts get smaller
  write(".each", `${moneyText(left / trip.people, trip.currency)} for each of ${trip.people} travellers`);
  content.querySelector(".each").hidden = trip.people === 1 || left < 0;
  write(".total", moneyText(trip.budget, trip.currency));
  write(".spent", moneyText(spent, trip.currency));
  write(".average", moneyText(spent / days, trip.currency));

  const bar = content.querySelector(".spend-bar");
  const list = content.querySelector(".spend-list");
  bar.setAttribute("aria-label", `${percent}% of the budget is spent`);
  content.querySelector(".nothing-spent").hidden = spent > 0;

  // One piece of the bar and one line of the list for each category with costs.
  // The whole bar is the budget, or everything spent when that is more.
  categories.forEach((category) => {
    const amount = totalOf(trip.activities.filter((activity) => category.holds.includes(activity.category)));
    if (amount === 0) return;

    const piece = document.createElement("i");
    piece.style.setProperty("--colour", category.colour);
    piece.style.width = (amount / Math.max(trip.budget, spent)) * 100 + "%";
    bar.append(piece);

    const line = copyTemplate("spend-line");
    line.style.setProperty("--colour", category.colour);
    line.querySelector("span").textContent = category.name;
    line.querySelector("b").textContent = moneyText(amount, trip.currency);
    list.append(line);
  });

  return content;
}
