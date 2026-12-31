// Famous places that the city search doesn't know: the poles, regions and landmarks.
// A region has the position of its best-known town, for example Panjim for Goa.
// Bali and Manali are here too, because the search lists smaller places with these names first.
const places = [
  { name: "North Pole", region: "Arctic Ocean", country: "", countryCode: "", latitude: 90, longitude: 0, timezone: "UTC" },
  { name: "South Pole", region: "Antarctica", country: "", countryCode: "", latitude: -90, longitude: 0, timezone: "Antarctica/South_Pole" },

  { name: "Kashmir", region: "Jammu and Kashmir", country: "India", countryCode: "IN", latitude: 34.08, longitude: 74.80, timezone: "Asia/Kolkata" },
  { name: "Ladakh", region: "", country: "India", countryCode: "IN", latitude: 34.15, longitude: 77.58, timezone: "Asia/Kolkata" },
  { name: "Manali", region: "Himachal Pradesh", country: "India", countryCode: "IN", latitude: 32.2574, longitude: 77.1748, timezone: "Asia/Kolkata", population: 8096 },
  { name: "Himachal Pradesh", region: "", country: "India", countryCode: "IN", latitude: 31.10, longitude: 77.17, timezone: "Asia/Kolkata" },
  { name: "Uttarakhand", region: "", country: "India", countryCode: "IN", latitude: 30.32, longitude: 78.03, timezone: "Asia/Kolkata" },
  { name: "Punjab", region: "", country: "India", countryCode: "IN", latitude: 31.63, longitude: 74.87, timezone: "Asia/Kolkata" },
  { name: "Rajasthan", region: "", country: "India", countryCode: "IN", latitude: 26.92, longitude: 75.79, timezone: "Asia/Kolkata" },
  { name: "Goa", region: "", country: "India", countryCode: "IN", latitude: 15.50, longitude: 73.83, timezone: "Asia/Kolkata" },
  { name: "Kerala", region: "", country: "India", countryCode: "IN", latitude: 9.93, longitude: 76.27, timezone: "Asia/Kolkata" },
  { name: "Tamil Nadu", region: "", country: "India", countryCode: "IN", latitude: 13.08, longitude: 80.27, timezone: "Asia/Kolkata" },
  { name: "Sikkim", region: "", country: "India", countryCode: "IN", latitude: 27.33, longitude: 88.61, timezone: "Asia/Kolkata" },
  { name: "Meghalaya", region: "", country: "India", countryCode: "IN", latitude: 25.57, longitude: 91.88, timezone: "Asia/Kolkata" },
  { name: "Taj Mahal", region: "Uttar Pradesh", country: "India", countryCode: "IN", latitude: 27.17, longitude: 78.04, timezone: "Asia/Kolkata" },

  { name: "Mount Everest", region: "", country: "Nepal", countryCode: "NP", latitude: 27.99, longitude: 86.93, timezone: "Asia/Kathmandu" },
  { name: "Tibet", region: "", country: "China", countryCode: "CN", latitude: 29.65, longitude: 91.10, timezone: "Asia/Shanghai" },
  { name: "Mount Fuji", region: "", country: "Japan", countryCode: "JP", latitude: 35.36, longitude: 138.73, timezone: "Asia/Tokyo" },
  { name: "Angkor Wat", region: "Siem Reap", country: "Cambodia", countryCode: "KH", latitude: 13.41, longitude: 103.87, timezone: "Asia/Phnom_Penh" },
  { name: "Siberia", region: "", country: "Russia", countryCode: "RU", latitude: 55.03, longitude: 82.92, timezone: "Asia/Novosibirsk" },
  { name: "Dead Sea", region: "", country: "Jordan", countryCode: "JO", latitude: 31.54, longitude: 35.48, timezone: "Asia/Amman" },
  { name: "Cappadocia", region: "", country: "Türkiye", countryCode: "TR", latitude: 38.64, longitude: 34.83, timezone: "Europe/Istanbul" },

  { name: "Swiss Alps", region: "", country: "Switzerland", countryCode: "CH", latitude: 46.02, longitude: 7.75, timezone: "Europe/Zurich" },
  { name: "Tuscany", region: "", country: "Italy", countryCode: "IT", latitude: 43.77, longitude: 11.25, timezone: "Europe/Rome" },
  { name: "Scotland", region: "", country: "United Kingdom", countryCode: "GB", latitude: 55.95, longitude: -3.19, timezone: "Europe/London" },
  { name: "Loch Ness", region: "Scotland", country: "United Kingdom", countryCode: "GB", latitude: 57.32, longitude: -4.42, timezone: "Europe/London" },
  { name: "Stonehenge", region: "England", country: "United Kingdom", countryCode: "GB", latitude: 51.18, longitude: -1.83, timezone: "Europe/London" },
  { name: "Lapland", region: "", country: "Finland", countryCode: "FI", latitude: 66.50, longitude: 25.73, timezone: "Europe/Helsinki" },
  { name: "Greenland", region: "", country: "Greenland", countryCode: "GL", latitude: 64.18, longitude: -51.72, timezone: "America/Nuuk" },

  { name: "Sahara", region: "", country: "Algeria", countryCode: "DZ", latitude: 22.79, longitude: 5.53, timezone: "Africa/Algiers" },
  { name: "Hawaii", region: "", country: "United States", countryCode: "US", latitude: 21.31, longitude: -157.86, timezone: "Pacific/Honolulu" },
  { name: "Alaska", region: "", country: "United States", countryCode: "US", latitude: 61.22, longitude: -149.90, timezone: "America/Anchorage" },
  { name: "California", region: "", country: "United States", countryCode: "US", latitude: 34.05, longitude: -118.24, timezone: "America/Los_Angeles" },
  { name: "Yellowstone", region: "Wyoming", country: "United States", countryCode: "US", latitude: 44.46, longitude: -110.83, timezone: "America/Denver" },
  { name: "Bali", region: "", country: "Indonesia", countryCode: "ID", latitude: -8.65, longitude: 115.22, timezone: "Asia/Makassar", population: 4225384, kind: "Island" },
  { name: "Machu Picchu", region: "Cusco", country: "Peru", countryCode: "PE", latitude: -13.16, longitude: -72.54, timezone: "America/Lima" },
  { name: "Amazon Rainforest", region: "", country: "Brazil", countryCode: "BR", latitude: -3.12, longitude: -60.02, timezone: "America/Manaus" },
  { name: "Patagonia", region: "", country: "Argentina", countryCode: "AR", latitude: -50.34, longitude: -72.26, timezone: "America/Argentina/Rio_Gallegos" },
  { name: "Great Barrier Reef", region: "Queensland", country: "Australia", countryCode: "AU", latitude: -16.92, longitude: 145.77, timezone: "Australia/Brisbane" },
  { name: "Uluru", region: "Northern Territory", country: "Australia", countryCode: "AU", latitude: -25.34, longitude: 131.04, timezone: "Australia/Darwin" }
];

// The places with a word that starts with the text: "pole" finds both poles, "ever" finds Mount Everest.
// Their ids are negative, so they never clash with the ids of the city search.
export function findFamous(text) {
  return places
    .map((place, index) => ({ kind: "", population: null, ...place, id: -1 - index }))
    .filter((place) => (" " + place.name.toLowerCase()).includes(" " + text.toLowerCase()));
}
