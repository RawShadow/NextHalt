// Turns raw data into text for the page.

// "Île-de-France Region, France", or just "Singapore" when there is no region
export function placeText(city) {
  return [city.region, city.country].filter((part) => part !== "").join(", ");
}

// The same place? The name alone is not enough: there is a Paris in Texas too.
export function isSamePlace(a, b) {
  return a.name === b.name && a.region === b.region && a.country === b.country;
}

// "1 trip" or "3 trips"
export function countText(count, word) {
  return `${count} ${count === 1 ? word : word + "s"}`;
}

// 2138551 becomes "21,38,551", grouped the Indian way
export function numberText(number) {
  return number.toLocaleString("en-IN");
}

// "1,50,000" becomes 150000. A text that is not a number becomes NaN, "not a number".
export function toNumber(text) {
  return Number(text.replaceAll(",", ""));
}

// Money with the sign of its currency: "₹88,500" or "€1,508.25". Whole amounts lose their ".00".
export function moneyText(amount, currency) {
  return amount.toLocaleString("en-IN", {
    style: "currency", currency: currency, trailingZeroDisplay: "stripIfInteger"
  });
}

// "48.85° N, 2.35° E"
export function coordinatesText(city) {
  const latitude = Math.abs(city.latitude).toFixed(2) + "° " + (city.latitude < 0 ? "S" : "N");
  const longitude = Math.abs(city.longitude).toFixed(2) + "° " + (city.longitude < 0 ? "W" : "E");
  return latitude + ", " + longitude;
}

// -2.4 becomes "−2°", with a real minus sign instead of a hyphen
export function degreesText(temperature) {
  return Math.round(temperature).toString().replace("-", "−") + "°";
}

// 23 becomes "23%". Some places have no rain forecast, then the value is null.
export function percentText(value) {
  return value === null ? "–" : value + "%";
}

// "2026-12-29" becomes "Tue". Noon is a safe moment: the date is the same in every time zone nearby.
export function weekday(date) {
  return new Date(date + "T12:00").toLocaleDateString("en-GB", { weekday: "short" });
}

// "2026-12-29" becomes "29 December 2026"
export function dateText(date) {
  return new Date(date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

// "2027-03-11" becomes "Thu 11"
export function shortDayText(date) {
  return `${weekday(date)} ${Number(date.slice(8))}`;
}

// "2027-03-11" becomes "Thursday 11 March"
export function dayText(date) {
  return new Date(date + "T12:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

// "10 to 14 March 2027". The month and the year appear once when both dates share them.
export function rangeText(first, last) {
  if (first === last) return dateText(first);
  if (first.slice(0, 7) === last.slice(0, 7)) return `${Number(first.slice(8))} to ${dateText(last)}`;
  if (first.slice(0, 4) === last.slice(0, 4)) return `${dateText(first).slice(0, -5)} to ${dateText(last)}`;
  return `${dateText(first)} to ${dateText(last)}`;
}

// All days from the first to the last: ["2027-03-10", "2027-03-11", …].
// Dates in this form can be compared like words: alphabetical order is also time order.
export function daysBetween(first, last) {
  const days = [];
  for (let day = first; day <= last; day = dayAfter(day)) days.push(day);
  return days;
}

// "Starts in 71 days", "Day 2 of 5" or "This trip is over"
export function countdownText(firstDay, lastDay, today) {
  const days = daysBetween(firstDay, lastDay);
  if (today > lastDay) return "This trip is over";
  if (today >= firstDay) return `Day ${days.indexOf(today) + 1} of ${days.length}`;

  const wait = daysBetween(today, firstDay).length - 1;
  return wait === 1 ? "Starts tomorrow" : `Starts in ${wait} days`;
}

// Works with noon in world time (Z), so a clock change can never move it to another day
function dayAfter(day) {
  const date = new Date(day + "T12:00Z");
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

// Today's date in a time zone, such as "2026-12-30". Sweden writes dates exactly this way.
// Without a time zone, it is the visitor's own date.
export function dateIn(timezone) {
  return new Date().toLocaleDateString("sv-SE", { timeZone: timezone });
}

// "08:42" becomes 522, the minutes since midnight
export function minutes(time) {
  const [hours, mins] = time.split(":").map(Number);
  return hours * 60 + mins;
}

// The time in another time zone right now, such as "18:05"
export function timeIn(timezone) {
  return new Date().toLocaleTimeString("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
}
