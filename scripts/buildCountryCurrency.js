const fs = require("fs");
const path = require("path");
const ctcRaw = require("country-to-currency");
const ctc = ctcRaw.default || ctcRaw;

const entries = Object.entries(ctc)
    .filter(([k, v]) => /^[A-Z]{2}$/.test(k) && /^[A-Z]{3}$/.test(v))
    .sort((a, b) => a[0].localeCompare(b[0]));

const lines = entries.map(([k, v]) => `  ${k}: '${v}',`).join("\n");

const content = `// Auto-generated from country-to-currency (MIT).
// Run: node scripts/buildCountryCurrency.js
export const COUNTRY_TO_CURRENCY = {
${lines}
}

// Countries with multiple official or widely accepted currencies (default listed first).
export const COUNTRY_MULTI_CURRENCIES = {
  AE: ['AED', 'USD'],
  AR: ['ARS', 'USD'],
  BA: ['BAM', 'EUR'],
  BN: ['BND', 'SGD'],
  BS: ['BSD', 'USD'],
  BT: ['BTN', 'INR'],
  CH: ['CHF', 'EUR'],
  CU: ['CUP', 'USD'],
  KH: ['KHR', 'USD'],
  KY: ['KYD', 'USD'],
  LB: ['LBP', 'USD'],
  LS: ['LSL', 'ZAR'],
  MX: ['MXN', 'USD'],
  NA: ['NAD', 'ZAR'],
  NP: ['NPR', 'INR'],
  PA: ['USD', 'PAB'],
  PS: ['ILS', 'JOD', 'USD'],
  SZ: ['SZL', 'ZAR'],
  ZW: ['USD', 'ZAR', 'ZWL'],
}

// Internationally appropriate administrative division labels by country.
export const REGION_LABEL_BY_COUNTRY = {
  IN: 'State / Union Territory',
  US: 'State',
  AU: 'State / Territory',
  BR: 'State',
  DE: 'State (Bundesland)',
  MX: 'State',
  MY: 'State / Federal Territory',
  NG: 'State',
  CA: 'Province / Territory',
  CN: 'Province / Region',
  PK: 'Province / Territory',
  ZA: 'Province',
  AR: 'Province',
  NL: 'Province',
  ID: 'Province',
  PH: 'Region / Province',
  AE: 'Emirate',
  JP: 'Prefecture',
  GB: 'Country / Region',
  FR: 'Region',
  IT: 'Region',
  ES: 'Autonomous Community',
  CH: 'Canton',
  SG: 'District / Region',
  SA: 'Province / Region',
  KW: 'Governorate',
  EG: 'Governorate',
  QA: 'Municipality',
}

export function getRegionLabelForCountry(countryCode) {
  const code = String(countryCode || '').trim().toUpperCase()
  return REGION_LABEL_BY_COUNTRY[code] || 'State / Province / Region'
}

export function getDefaultCurrencyForCountry(countryCode) {
  const code = String(countryCode || '').trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(code)) return ''
  return COUNTRY_MULTI_CURRENCIES[code]?.[0] || COUNTRY_TO_CURRENCY[code] || ''
}

export function getCurrenciesForCountry(countryCode) {
  const code = String(countryCode || '').trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(code)) return []
  const multi = COUNTRY_MULTI_CURRENCIES[code]
  if (multi?.length) return multi
  const single = COUNTRY_TO_CURRENCY[code]
  return single ? [single] : []
}
`;

const outPath = path.resolve(__dirname, "..", "frontend", "src", "utils", "countryCurrency.js");
fs.writeFileSync(outPath, content, "utf8");
console.log(`Wrote ${outPath} with ${entries.length} country mappings.`);
