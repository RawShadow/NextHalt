// Every request to another website is in this file.

// Asks for data in JSON. Fails when the server reports a problem,
// or when no answer arrives within 10 seconds.
async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`The server answered ${response.status}`);
  return response.json();
}

// The first letters of the API's feature_code say what kind of place it is. PPL is a town or city.
// Kinds that are not in this list, such as airports, hotels and dams, are left out.
const kinds = {
  PPL: "", ISL: "Island", MT: "Mountain", MTS: "Mountains", FLL: "Waterfall", PCL: "Country", CON: "Continent"
};

// Finds places by name. Returns a list, which is empty when nothing matches.
export async function searchCities(name) {
  const data = await getJson(
    `https://geocoding-api.open-meteo.com/v1/search?count=15&language=en&name=${encodeURIComponent(name)}`
  );

  // When nothing matches, the answer has no "results" at all
  const results = data.results ?? [];

  const kindOf = (result) => kinds[result.feature_code.slice(0, 3)];
  const places = results.filter((result) => kindOf(result) !== undefined && result.timezone);

  // Keep only what the app needs, under clearer names
  return places.slice(0, 8).map((result) => ({
    id: result.id,
    name: result.name,
    kind: kindOf(result),
    region: result.admin1 ?? "",             // Singapore, for example, has no region
    country: result.country ?? "",
    countryCode: result.country_code ?? "",
    latitude: result.latitude,
    longitude: result.longitude,
    timezone: result.timezone,
    population: result.population ?? null    // small places have no population
  }));
}

// Adds the name of the place to a position. The rules of this service allow
// only the position of a real visitor, so never call it with other numbers.
export async function getPlace(position) {
  const place = await getJson(
    "https://api.bigdatacloud.net/data/reverse-geocode-client" +
    `?latitude=${position.latitude}&longitude=${position.longitude}&localityLanguage=en`
  );

  return {
    ...position,
    name: place.city || place.locality || position.name,   // city can be an empty text
    region: place.principalSubdivision ?? "",              // at sea, parts can be missing
    country: place.countryName ?? "",
    countryCode: place.countryCode ?? ""
  };
}

// How much one unit of a currency is worth in another one, and the day of that rate:
// { rate: 0.010055, date: "2026-12-29" }
export async function getRate(from, to) {
  const { rate, date } = await getJson(`https://api.frankfurter.dev/v2/rate/${from}/${to}`);
  return { rate, date };
}

// The length of the road between two cities in kilometres, or null when no road leads there.
// The service starts at the nearest road it knows. radiuses keeps that within 50 km of each city:
// without it, a road for Tokyo ended on an island in Korea.
export async function getRoadLength(from, to) {
  const response = await fetch(
    "https://router.project-osrm.org/route/v1/driving/" +
    `${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=false&radiuses=50000;50000`,
    { signal: AbortSignal.timeout(10000) }
  );

  // "No road" comes with the status 400. getJson would take that for a failure, so it is not used here.
  const { code, routes } = await response.json();
  if (code === "NoRoute" || code === "NoSegment") return null;
  if (code !== "Ok") throw new Error(`The road service answered ${code}`);
  return routes[0].distance / 1000;
}

// The current weather and the next seven days for a city
export async function getWeather(city) {
  const { current, daily } = await getJson(
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${city.latitude}&longitude=${city.longitude}&timezone=${encodeURIComponent(city.timezone)}` +
    "&current=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset"
  );

  // Times look like "2026-12-29T08:43", in the city's own time. Only the last five characters matter,
  // unless the sun sets after midnight (far north in summer). Then the day simply ends at 24:00.
  const setsToday = daily.sunset[0].startsWith(daily.time[0]);

  return {
    temperature: current.temperature_2m,
    humidity: current.relative_humidity_2m,
    rainChance: current.precipitation_probability,
    wind: current.wind_speed_10m,
    code: current.weather_code,
    sunrise: daily.sunrise[0].slice(11),
    sunset: setsToday ? daily.sunset[0].slice(11) : "24:00",

    // The answer has one list for each measurement. This makes one object for each day.
    days: daily.time.map((date, index) => ({
      date: date,
      code: daily.weather_code[index],
      high: daily.temperature_2m_max[index],
      low: daily.temperature_2m_min[index],
      rainChance: daily.precipitation_probability_max[index]
    }))
  };
}

// The weather at this moment in several places, with one request. The service takes lists
// separated by commas, and answers with a list in the same order. It needs at least two places.
export async function getWeatherNow(cities) {
  const list = (key) => cities.map((city) => city[key]).join(",");
  const answers = await getJson(
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${list("latitude")}&longitude=${list("longitude")}&timezone=auto&forecast_days=1` +
    "&current=temperature_2m,weather_code&daily=sunrise,sunset"
  );

  // The same trick as in getWeather: a sun that sets after midnight ends the day at 24:00
  return answers.map(({ current, daily }) => ({
    temperature: current.temperature_2m,
    code: current.weather_code,
    sunrise: daily.sunrise[0].slice(11),
    sunset: daily.sunset[0].startsWith(daily.time[0]) ? daily.sunset[0].slice(11) : "24:00"
  }));
}

// Two services with the same kind of answer. The forecast knows the near future and the last three months,
// the archive knows every day since 1940.
const dayServices = {
  forecast: "https://api.open-meteo.com/v1/forecast",
  archive: "https://archive-api.open-meteo.com/v1/archive"
};

// The weather of certain days in a city, from the first to the last. service is "forecast" or "archive".
export async function getDaysWeather(service, city, firstDay, lastDay) {
  const { daily } = await getJson(
    dayServices[service] +
    `?latitude=${city.latitude}&longitude=${city.longitude}&timezone=${encodeURIComponent(city.timezone)}` +
    `&start_date=${firstDay}&end_date=${lastDay}` +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum"
  );

  const days = daily.time.map((date, index) => ({
    date: date,
    code: daily.weather_code[index],
    high: daily.temperature_2m_max[index],
    low: daily.temperature_2m_min[index],
    water: daily.precipitation_sum[index]   // rain and melted snow, in millimetres
  }));

  // Days that the service doesn't know yet are in the answer too, with null as their values
  return days.filter((day) => !Object.values(day).includes(null));
}
