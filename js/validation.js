// The rules for the forms, and for saved data at the end of this file.
// Each check function looks at the values of one form and returns a list of what is wrong,
// in the order of the fields. An empty list means that everything is fine.
import { categories } from "./budget.js";
import { currencies } from "./countries.js";
import { rangeText, timeIn, toNumber } from "./utils.js";

const oneDay = 24 * 60 * 60 * 1000;   // in milliseconds

// What is wrong with an amount of money, or "" when it is fine
function amountError(amount) {
  if (amount.trim() === "") return "Enter an amount";
  if (!Number.isFinite(toNumber(amount))) return "Use digits only, such as 1,50,000";
  if (toNumber(amount) <= 0) return "The amount must be more than zero";
  return "";
}

export function checkConversion(amount, from, to) {
  const errors = [];

  const wrongAmount = amountError(amount);
  if (wrongAmount !== "") errors.push({ field: "amount", text: wrongAmount });

  if (from === "") errors.push({ field: "from", text: "Choose the currency you have" });

  if (to === "") {
    errors.push({ field: "to", text: "Choose the currency you want" });
  } else if (to === from) {
    errors.push({ field: "to", text: "Choose two different currencies" });
  }

  return errors;
}

// oldTrip is the trip that is being edited, or undefined for a new one.
// Its activities must stay inside the new dates and keep their currency.
export function checkTrip({ destination, name, startDate, endDate, budget, currency }, oldTrip) {
  const errors = [];
  const activities = oldTrip ? oldTrip.activities : [];

  if (destination === null) errors.push({ field: "place", text: "Type a place and choose it from the list" });
  if (name === "") errors.push({ field: "name", text: "Enter a name for the trip" });

  if (startDate === "") {
    errors.push({ field: "startDate", text: "Choose the first day" });
  } else if (activities.some((activity) => activity.date < startDate)) {
    errors.push({ field: "startDate", text: "You have activities before this day. Move or delete them first." });
  }

  if (endDate === "") {
    errors.push({ field: "endDate", text: "Choose the last day" });
  } else if (endDate < startDate) {
    errors.push({ field: "endDate", text: "The last day can't be before the first" });
  } else if (startDate !== "" && new Date(endDate) - new Date(startDate) >= 60 * oneDay) {
    errors.push({ field: "endDate", text: "A trip can last 60 days at most" });
  } else if (activities.some((activity) => activity.date > endDate)) {
    errors.push({ field: "endDate", text: "You have activities after this day. Move or delete them first." });
  }

  const wrongBudget = amountError(budget);
  if (wrongBudget !== "") errors.push({ field: "budget", text: wrongBudget });

  if (activities.length > 0 && currency !== oldTrip.currency) {
    errors.push({ field: "currency", text: `Your activities have costs in ${oldTrip.currency}` });
  }

  return errors;
}

export function checkActivity({ title, location, date, start, end, cost }, trip) {
  const errors = [];

  if (title === "") errors.push({ field: "title", text: "Enter a title" });
  if (location === "") errors.push({ field: "location", text: "Enter a place" });

  if (date === "") {
    errors.push({ field: "date", text: "Choose a date" });
  } else if (date < trip.startDate || date > trip.endDate) {
    errors.push({ field: "date", text: `The trip is from ${rangeText(trip.startDate, trip.endDate)}` });
  }

  if (start === "") errors.push({ field: "start", text: "Choose a start time" });

  if (end === "") {
    errors.push({ field: "end", text: "Choose an end time" });
  } else if (start !== "" && end <= start) {
    errors.push({ field: "end", text: "The end must be after the start" });
  }

  // An empty cost is fine and counts as zero
  if (!Number.isFinite(toNumber(cost))) {
    errors.push({ field: "cost", text: "Use digits only, such as 2,800" });
  } else if (toNumber(cost) < 0) {
    errors.push({ field: "cost", text: "The cost can't be negative" });
  }

  return errors;
}

// ---------- Saved data ----------

// Anybody can change the saved text with the tools of the browser. So a saved trip or favourite
// must pass these tests. A test that can't even run, because something is missing, counts as failed.

const looks = ["sunny", "dull", "rain", "storm", "snow", "fog", "sunset", "night"];

const isText = (value) => typeof value === "string";

// A real date or time in the right form comes back unchanged
const isDay = (text) => new Date(text + "T12:00Z").toISOString().slice(0, 10) === text;
const isTime = (text) => new Date(`2027-01-01T${text}Z`).toISOString().slice(11, 16) === text;

export function isCity(city) {
  timeIn(city.timezone);   // fails when there is no such time zone
  return [city.name, city.region, city.country, city.countryCode, city.timezone].every(isText) &&
    Number.isFinite(city.latitude) && Number.isFinite(city.longitude) &&
    (city.population === null || Number.isFinite(city.population));
}

function isActivity(activity, trip) {
  const { id, title, location, date, start, end, category, cost, notes } = activity;
  return [id, title, location, notes].every(isText) && Number.isFinite(cost) &&
    isDay(date) && isTime(start) && isTime(end) &&
    categories.some((one) => one.holds.includes(category)) &&
    checkActivity({ ...activity, cost: String(cost) }, trip).length === 0;   // the same rules as in the form
}

export function isFavourite(city) {
  try {
    return isCity(city) && looks.includes(city.look);
  } catch (error) {
    return false;
  }
}

export function isTrip(trip) {
  try {
    const { id, name, notes, destination, startDate, endDate, budget, currency, people, look, activities } = trip;
    return [id, name, notes].every(isText) && Number.isFinite(budget) &&
      isCity(destination) && isDay(startDate) && isDay(endDate) &&
      currencies.includes(currency) && looks.includes(look) && (people === undefined || Number.isInteger(people)) &&
      checkTrip({ ...trip, budget: String(budget) }, trip).length === 0 &&   // the same rules as in the form
      activities.every((activity) => isActivity(activity, trip));
  } catch (error) {
    return false;
  }
}
