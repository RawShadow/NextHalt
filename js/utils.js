// Turns raw data into text for the page.

// "Île-de-France Region, France", or just "Singapore" when there is no region
export function placeText(city) {
  return [city.region, city.country].filter((part) => part !== "").join(", ");
}

// 2138551 becomes "21,38,551", grouped the Indian way
export function numberText(number) {
  return number.toLocaleString("en-IN");
}

// "48.85° N, 2.35° E"
export function coordinatesText(city) {
  const latitude = Math.abs(city.latitude).toFixed(2) + "° " + (city.latitude < 0 ? "S" : "N");
  const longitude = Math.abs(city.longitude).toFixed(2) + "° " + (city.longitude < 0 ? "W" : "E");
  return latitude + ", " + longitude;
}

// 23 becomes "23%". Some places have no rain forecast, then the value is null.
export function percentText(value) {
  return value === null ? "–" : value + "%";
}

// "2026-12-29" becomes "Tue". Noon is a safe moment: the date is the same in every time zone nearby.
export function weekday(date) {
  return new Date(date + "T12:00").toLocaleDateString("en-GB", { weekday: "short" });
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
