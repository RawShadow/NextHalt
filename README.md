# NextHalt

A travel planner in one page. Search for a place, see its real weather, plan every day of the trip like stops on a metro line, and always know what is left of the budget.

**Live site:** https://rawshadow.github.io/NextHalt/

![The dashboard of NextHalt with the weather of Paris](screenshots/dashboard.jpg)

## Description

The whole page takes on the weather of the city you choose. In Paris it may rain over canal houses, while Tokyo lies under a night sky. A train runs across the scene and shows the local time: midnight is on the left, midnight on the right, and the amber part of the line is daylight.

NextHalt is written in plain HTML, CSS and JavaScript. It uses no framework, no library and no build step.

## The problem it solves

Planning a trip usually means many open tabs: one for the weather, one for the exchange rate, one for flights, one for hotels, and a spreadsheet for the days and the costs. Nothing knows about the rest. If a museum gets more expensive, somebody has to correct the budget by hand.

NextHalt brings these things together. Every activity counts towards the budget at once, the converter starts with the budget of the trip, and the weather belongs to the dates of the trip.

## Features

**Finding a place**
- Search with suggestions while you type, for cities, islands, mountains and countries, plus famous places such as Goa, Machu Picchu or the South Pole
- Start in the city where you are, if you allow the browser to share it
- Favourite cities, each with the weather last seen there
- A gallery with the live weather of places around the world

**Knowing the place**
- Current weather, a seven-day forecast, sunrise and sunset, local time, time zone, position and population
- Eight weather scenes, from a sunny farm to a city at night, with snow, rain, fog that you can wipe away, and lightning
- Currency converter with daily rates for 153 currencies

**Planning the trip**
- Trips with a place, travellers, dates, budget, currency and notes. They can be renamed, duplicated and deleted, with Undo
- Activities for each day with time, place, category, cost and notes, sorted by time, with filters for day and category
- A warning when two activities overlap
- Budget with spending by category, daily average and what is left
- Weather for the travel dates, and what to pack for it
- Estimated costs for all travellers by plane, train, bus or car, a suggestion that fits the budget, and links to live prices
- Every place opens on the map, and the itinerary prints as a clean PDF

**Advanced features:** comparison of two cities, search that waits until you stop typing, overlap detection, print itinerary, dark mode, budget analytics, weather-based suggestions, favourite destinations and duplicate trips.

## Screenshots

| | |
|---|---|
| ![Itinerary with stops on a metro line and the budget](screenshots/itinerary.jpg) | ![Two cities side by side](screenshots/compare.jpg) |
| ![Search screen with places around the world](screenshots/search.jpg) | ![Saved trips](screenshots/trips.jpg) |

<p>
  <img src="screenshots/phone-dashboard.jpg" alt="Dashboard on a phone" width="240">
  <img src="screenshots/phone-itinerary.jpg" alt="Itinerary on a phone" width="240">
  <img src="screenshots/phone-compare.jpg" alt="Comparison on a phone" width="240">
</p>

## APIs used

None of them needs a key.

| API | What it is used for |
|---|---|
| [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | Finding cities and other places by name |
| [Open-Meteo Forecast](https://open-meteo.com/en/docs) and [Historical Weather](https://open-meteo.com/en/docs/historical-weather-api) | Current weather, seven-day forecast, and the weather on the travel dates |
| [Frankfurter](https://frankfurter.dev/) | Exchange rates |
| [OSRM](https://project-osrm.org/) | Distance and time by road |
| [BigDataCloud](https://www.bigdatacloud.com/) | The name of the city where the visitor is |

## How to run it

The page uses JavaScript modules, and browsers don't load those from a file that was opened with a double click. It needs a small web server:

- **VS Code:** install the extension Live Server, right-click `index.html` and choose *Open with Live Server*.
- **Python:** run `python -m http.server` in the project folder and open http://localhost:8000.

There is nothing to install and nothing to build.

## Browsers

NextHalt needs a browser from 2024 or later: Chrome or Edge 123, Safari 17.5, Firefox 121. It was tested in Chrome and in WebKit, the engine of Safari. It has not been tested in Firefox yet.

## Responsive behaviour

- **Large screens:** sidebar on the left, tiles side by side, a longer train and a taller scene.
- **Tablets:** the tiles stand below each other.
- **Phones:** the sidebar becomes a bar at the bottom, the metro line runs downwards, the forecast and the days scroll sideways, and the train gets shorter. The layout works down to a width of 320 pixels.
- Long names get smaller lettering or break in two instead of leaving their box.
- With "reduce motion" switched on in the system settings, nothing moves.

## How it works

**One state, many views.** `js/state.js` holds everything the page knows. User actions change this object, and then the affected part is drawn again. HTML pieces are kept in `<template>` elements. JavaScript copies them, fills them in with `textContent` and puts them into the page. A click on a card is handled by one listener on its container, so it also works for cards that were added later.

**Loading data.** All requests are in `js/api.js` and use `async` and `await`. Each part has its own status: loading, success or error. So the exchange rate can fail while the weather is shown, and "Try again" only repeats what is missing. The comparison starts both cities at the same time. An answer that arrives too late, because another city was chosen since, is ignored.

**Saving.** Trips, favourites, theme, home currency and the city you start from are stored in LocalStorage as JSON. Each change to a trip sends an event called `tripchange`. The budget, the itinerary, the trip cards and the saving code listen to it. When the page opens, saved data is checked with the same rules as the forms. Damaged entries are left out, and the rest still loads.

**Checking input.** `js/validation.js` has one function for each form. It returns a list of messages, each with the field it belongs to. The page writes them below the fields and moves the cursor to the first one.

## Files

| File | What is in it |
|---|---|
| `index.html` | The page and all templates |
| `css/` | `weather.css` has the colours of each weather, `scenery.css` the drawings, `style.css` the layout and `print.css` the printed itinerary. The other three belong to one panel each |
| `images/` | The scenes, drawn as SVG, and a few textures as WebP |
| **Start and shared parts** | |
| `js/app.js` | Start, buttons, theme and settings |
| `js/state.js` | The state object |
| `js/api.js` | All requests to other websites |
| `js/storage.js` | Saving in the browser and loading again |
| `js/validation.js` | The rules for all forms and for saved data |
| `js/ui.js`, `js/utils.js` | Helpers for drawing, dates and money |
| `js/repair.js` | Restarts the page if the browser has mixed old and new files after an update |
| **Places and weather** | |
| `js/search.js`, `js/place-field.js`, `js/famous.js` | Search, suggestions in forms, and famous places the search service doesn't know |
| `js/location.js` | The city where the visitor is |
| `js/weather.js`, `js/scene.js`, `js/fog.js` | Current weather and forecast, the matching scene, and the fog |
| `js/world.js`, `js/favourites.js`, `js/compare.js` | World gallery, favourite cities, and two cities side by side |
| `js/currency.js`, `js/countries.js` | Converter, and which country uses which currency |
| **Trips** | |
| `js/trips.js`, `js/itinerary.js`, `js/budget.js` | Saved trips, activities for each day, and the budget |
| `js/trip-weather.js`, `js/travel.js` | Weather and packing list for the dates, and the costs of getting there and staying |

## Known limitations

- There is no free source for live fares and hotel prices. The costs of getting there are estimates from the distance. The site doesn't know stations and airports, so it only assumes that small places need a bus or taxi for the last part. Prices outside India are treated as one level, so Bangkok counts like Paris. The links next to them open live prices for the same dates.
- For trips that are more than about two weeks away, there is no forecast yet. The page shows last year's weather on the same days instead.
- Each trip has one destination and one currency, and it can last 60 days at most.
- An activity can't run past midnight. A night train has to be entered as two.
- Everything is saved in one browser on one device. Deleting the browser's data deletes the trips.
- The search knows cities, islands, mountains and countries, and a short list of famous regions. For other regions, search for a town there.
- Exchange rates are daily reference rates, not what a bank or a card charges.

## Future improvements

- Several destinations in one trip
- Sharing a trip with others
- Using the page without internet during the trip
- Moving activities with drag and drop

## Credits

- Weather data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0), exchange rates by [Frankfurter](https://frankfurter.dev/)
- Routes by [OSRM](https://project-osrm.org/) with map data by [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
- Font: [Anek Latin](https://fonts.google.com/specimen/Anek+Latin) by Ek Type
