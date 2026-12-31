// The currency converter on the dashboard (Feature 5).
import { state, currentTrip } from "./state.js";
import { getRate } from "./api.js";
import { currencies, currencyOf } from "./countries.js";
import { checkConversion } from "./validation.js";
import { save } from "./storage.js";
import { showErrors } from "./ui.js";
import { dateText, moneyText, numberText, toNumber } from "./utils.js";

const form = document.querySelector("#converter-form");
const { amount, from, to } = form.elements;   // the three fields, by their names
const home = document.querySelector("#home-currency");
const button = document.querySelector("#convert-button");
const result = document.querySelector("#converted");
const info = document.querySelector("#rate-info");

// ---------- The dropdowns ----------

// Every dropdown with data-currencies gets the same list. The browser knows the English names,
// except for a few very new currencies. Those only show their code.
// \u2003 is a wide space. Three of them push the name out of a closed dropdown.
const names = new Intl.DisplayNames("en", { type: "currency", fallback: "none" });

document.querySelectorAll("select[data-currencies]").forEach((select) => {
  currencies.forEach((code) => {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = `${code}\u2003\u2003\u2003${names.of(code) ?? ""}`;
    select.append(option);
  });
  select.value = state.homeCurrency;
});
to.value = "";   // the chosen city decides this one

// ---------- When to convert ----------

// The Convert button or the Enter key. After an error the same button says "Try again".
form.addEventListener("submit", (event) => {
  event.preventDefault();   // no page reload
  const errors = checkConversion(amount.value, from.value, to.value);

  if (errors.length === 0) {
    convert();
  } else {
    wait("Check the marked fields");
    showErrors(form, errors);
  }
});

// Any change in the form makes the old result wrong, so it goes away
form.addEventListener("input", () => wait("Press Convert for the new amount"));

document.querySelector("#swap-button").addEventListener("click", () => {
  const oldFrom = from.value;
  from.value = to.value;
  to.value = oldFrom;
  form.requestSubmit();   // the same as pressing Convert
});

home.addEventListener("change", () => {
  state.homeCurrency = home.value;
  save("currency", home.value);
  if (state.destination !== null) followCity(state.destination);
});

// A new city brings its own currency. On the other side is the home currency.
// When a trip is open, the converter works with the city and the budget of that trip.
export function followCity(newCity) {
  const trip = currentTrip();
  const city = trip ? trip.destination : newCity;
  if (trip) amount.value = numberText(trip.budget);
  from.value = trip ? trip.currency : state.homeCurrency;

  const local = currencyOf(city.countryCode);
  const isSame = local === from.value;
  to.value = local === undefined || isSame ? "" : local;

  if (isSame) {
    wait(`${city.name} uses ${local} too. Choose another currency to convert.`);
  } else if (checkConversion(amount.value, from.value, to.value).length > 0) {
    wait("Complete the form, then press Convert");
  } else {
    convert();
  }
}

// ---------- Converting ----------

// Each conversion is an object of its own. If a new one starts before the answer arrives,
// the answer lands in the old object, and nobody looks at that any more.
async function convert() {
  const conversion = { status: "loading", amount: toNumber(amount.value), from: from.value, to: to.value };
  state.currency = conversion;
  amount.value = numberText(conversion.amount);   // 200000 becomes 2,00,000
  showErrors(form, []);
  drawCurrency();

  try {
    const { rate, date } = await getRate(conversion.from, conversion.to);
    conversion.rate = rate;
    conversion.date = date;
    conversion.status = "success";
  } catch (error) {
    conversion.status = "error";
  } finally {
    drawCurrency();   // after success and after an error
  }
}

// No result yet. The note tells the user what to do.
function wait(note) {
  showErrors(form, []);
  state.currency = { status: "idle", note: note };
  drawCurrency();
}

// ---------- Drawing ----------

export function drawCurrency() {
  const conversion = state.currency;
  button.disabled = conversion.status === "loading";
  button.textContent = conversion.status === "error" ? "Try again" : "Convert";

  if (conversion.status === "loading") {
    result.textContent = "";   // an empty result shows a grey bar (see style.css)
    info.textContent = "Calculating exchange rate…";
  } else if (conversion.status === "error") {
    result.textContent = "–";
    info.textContent = "Currency conversion failed. Check your internet connection.";
  } else if (conversion.status === "success") {
    result.textContent = moneyText(conversion.amount * conversion.rate, conversion.to);
    info.textContent = `${rateText(conversion)}\nUpdated ${dateText(conversion.date)}`;
  } else {
    result.textContent = "–";
    info.textContent = conversion.note;
  }
  result.style.setProperty("--letters", result.textContent.length);   // long amounts get smaller digits
}

// People say "1 EUR is 99.45 INR", not "1 INR is 0.010055 EUR",
// so the line starts with the currency that is worth more.
function rateText({ from, to, rate }) {
  const short = (number) => number.toLocaleString("en-IN", { maximumSignificantDigits: 4 });
  return rate >= 1 ? `1 ${from} is ${short(rate)} ${to}` : `1 ${to} is ${short(1 / rate)} ${from}`;
}
