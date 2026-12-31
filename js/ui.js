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

// A card that explains why there is nothing to show.
// With canRetry, it also gets a "Try again" button.
export function noticeCard(title, text, canRetry) {
  const card = copyTemplate("notice-card");
  card.querySelector("h2").textContent = title;
  card.querySelector("p").textContent = text;
  card.querySelector("button").hidden = !canRetry;
  return card;
}

// Grey cards that hold the place of something that is still loading
export function loadingCards(count) {
  const cards = [];
  for (let i = 0; i < count; i++) cards.push(copyTemplate("loading-card"));
  return cards;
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
