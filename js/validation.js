// The rules for the forms. Each function looks at the values of one form and returns a list
// of what is wrong, in the order of the fields. An empty list means that everything is fine.
import { rangeText, toNumber } from "./utils.js";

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
export function checkTrip({ name, startDate, endDate, budget, currency }, oldTrip) {
  const errors = [];
  const activities = oldTrip ? oldTrip.activities : [];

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
