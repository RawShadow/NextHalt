// Drawing helpers that several screens share.
import { state } from "./state.js";

const app = document.querySelector(".app");

// Shows one screen and hides the others. The page never reloads.
export function showScreen(name) {
  state.screen = name;
  app.dataset.screen = name;

  document.querySelectorAll(".screen").forEach((screen) => {
    screen.hidden = screen.id !== name;
  });

  document.querySelectorAll(".sidebar button").forEach((button) => {
    if (button.dataset.go === name) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  window.scrollTo(0, 0);
}

// Makes a copy of a <template> from index.html and returns the element inside it
export function copyTemplate(id) {
  return document.getElementById(id).content.firstElementChild.cloneNode(true);
}

// A card that explains why there is nothing to show. With an action, it also gets a button:
// noticeCard("No answer", "Check your connection.", "retry", "Try again")
export function noticeCard(title, text, action, label) {
  const card = copyTemplate("notice-card");
  card.querySelector("h2").textContent = title;
  card.querySelector("p").textContent = text;

  const button = card.querySelector("button");
  if (action === undefined) {
    button.remove();
  } else {
    button.dataset.action = action;
    button.textContent = label;
  }
  return card;
}

// Grey cards that hold the place of something that is still loading
export function loadingCards(count) {
  const cards = [];
  for (let i = 0; i < count; i++) cards.push(copyTemplate("loading-card"));
  return cards;
}

// ---------- Forms ----------

// The values of all fields that have a name: { title: "Eiffel Tower", date: "2027-03-11", … }
export function readForm(form) {
  const values = {};
  form.querySelectorAll("[name]").forEach((field) => (values[field.name] = field.value.trim()));
  return values;
}

// The other way round: writes values into the fields with the same names. All other fields become empty.
export function fillForm(form, values) {
  form.querySelectorAll("[name]").forEach((field) => (field.value = values[field.name] ?? ""));
}

// Writes each message below its field and moves the cursor to the first wrong field.
// With an empty list, it clears all messages of the form.
export function showErrors(form, errors) {
  form.querySelectorAll("[data-error]").forEach((line) => {
    const field = line.dataset.error;
    const error = errors.find((one) => one.field === field);
    line.textContent = error ? error.text : "";
    form.elements[field].setAttribute("aria-invalid", error !== undefined);
  });

  if (errors.length > 0) form.elements[errors[0].field].focus();
}

// A message disappears as soon as somebody corrects the field
export function clearError(field) {
  const line = field.closest(".field")?.querySelector("[data-error]");
  if (!line) return;
  line.textContent = "";
  field.setAttribute("aria-invalid", false);
}
document.addEventListener("input", (event) => clearError(event.target));

// Puts the keyboard focus on a button. After a change the old button is often gone, because its card
// was drawn again, and somebody without a mouse would have to start at the top of the page.
// The short wait is for a pop-up that is just closing.
export function focusOn(selector) {
  setTimeout(() => document.querySelector(selector)?.focus(), 50);
}

// ---------- Short messages at the bottom of the page ----------

const toast = document.querySelector("#toast");
const undoButton = toast.querySelector("button");
let toastTimer;
let undoLast;   // the function that takes the last change back

// "Trip saved". With an undo function, it also gets an Undo button and stays longer.
export function showToast(text, undo) {
  undoLast = undo;
  undoButton.hidden = undo === undefined;
  toast.querySelector("p").textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), undo ? 8000 : 3500);
}

undoButton.addEventListener("click", () => {
  undoLast();
  toast.hidden = true;
});
