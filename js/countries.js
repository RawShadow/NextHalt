// Which countries use which currency. This table does two jobs: it fills the currency dropdowns,
// and it finds the currency of a city, because the city search only tells us the country.
const countriesOf = {
  // Asia
  AED: "AE", AFN: "AF", AMD: "AM", AZN: "AZ", BDT: "BD", BHD: "BH", BND: "BN", BTN: "BT", CNY: "CN",
  GEL: "GE", HKD: "HK", IDR: "ID", ILS: "IL PS", INR: "IN", IQD: "IQ", IRR: "IR", JOD: "JO", JPY: "JP",
  KGS: "KG", KHR: "KH", KPW: "KP", KRW: "KR", KWD: "KW", KZT: "KZ", LAK: "LA", LBP: "LB", LKR: "LK",
  MMK: "MM", MNT: "MN", MOP: "MO", MVR: "MV", MYR: "MY", NPR: "NP", OMR: "OM", PHP: "PH", PKR: "PK",
  QAR: "QA", SAR: "SA", SGD: "SG", SYP: "SY", THB: "TH", TJS: "TJ", TMT: "TM", TRY: "TR", TWD: "TW",
  UZS: "UZ", VND: "VN", YER: "YE",

  // Europe
  EUR: "AD AT AX BE BG BL CY DE EE ES FI FR GF GP GR HR IE IT LT LU LV MC ME MF MQ MT NL PM PT RE SI SK SM TF VA XK YT",
  ALL: "AL", BAM: "BA", BYN: "BY", CHF: "CH LI", CZK: "CZ", DKK: "DK FO GL", GBP: "GB GG IM JE GS",
  GIP: "GI", HUF: "HU", ISK: "IS", MDL: "MD", MKD: "MK", NOK: "NO SJ BV", PLN: "PL", RON: "RO",
  RSD: "RS", RUB: "RU", SEK: "SE", UAH: "UA",

  // North and South America
  USD: "US AS BQ EC FM GU IO MH MP PR PW SV TC TL UM VG VI",
  ARS: "AR", AWG: "AW", BBD: "BB", BMD: "BM", BOB: "BO", BRL: "BR", BSD: "BS", BZD: "BZ", CAD: "CA",
  CLP: "CL", COP: "CO", CRC: "CR", CUP: "CU", DOP: "DO", FKP: "FK", GTQ: "GT", GYD: "GY", HNL: "HN",
  HTG: "HT", JMD: "JM", KYD: "KY", MXN: "MX", NIO: "NI", PAB: "PA", PEN: "PE", PYG: "PY", SRD: "SR",
  TTD: "TT", UYU: "UY", VES: "VE", XCD: "AG AI DM GD KN LC MS VC", XCG: "CW SX",

  // Africa
  AOA: "AO", BIF: "BI", BWP: "BW", CDF: "CD", CVE: "CV", DJF: "DJ", DZD: "DZ", EGP: "EG", ERN: "ER",
  ETB: "ET", GHS: "GH", GMD: "GM", GNF: "GN", KES: "KE", KMF: "KM", LRD: "LR", LSL: "LS", LYD: "LY",
  MAD: "MA EH", MGA: "MG", MRU: "MR", MUR: "MU", MWK: "MW", MZN: "MZ", NAD: "NA", NGN: "NG", RWF: "RW",
  SCR: "SC", SDG: "SD", SHP: "SH", SLE: "SL", SOS: "SO", SSP: "SS", STN: "ST", SZL: "SZ", TND: "TN",
  TZS: "TZ", UGX: "UG", XAF: "CF CG CM GA GQ TD", XOF: "BF BJ CI GW ML NE SN TG", ZAR: "ZA", ZMW: "ZM",
  ZWG: "ZW",

  // Oceania
  AUD: "AU CC CX HM KI NF NR TV", FJD: "FJ", NZD: "NZ CK NU PN TK", PGK: "PG", SBD: "SB", TOP: "TO",
  VUV: "VU", WST: "WS", XPF: "NC PF WF"
};

// All currency codes in alphabetical order, for the dropdowns
export const currencies = Object.keys(countriesOf).sort();

// "FR" gives "EUR". The poles have no country, so their code is empty and there is no currency.
export function currencyOf(countryCode) {
  if (countryCode === "") return undefined;
  return currencies.find((currency) => countriesOf[currency].includes(countryCode));
}
