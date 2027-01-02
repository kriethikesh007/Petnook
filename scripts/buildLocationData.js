/**
 * Builds lazy-loaded per-country location JSON chunks from:
 *   - cities.json (CC-BY-4.0, GeoNames cities worldwide)
 *   - data/locations-source/admin1CodesASCII.txt (CC-BY-4.0, GeoNames admin1 divisions)
 *   - country-region-data (MIT, fallback for territories/countries missing GeoNames admin1 entries)
 *
 * Output:
 *   - frontend/public/data/locations/index.json
 *   - frontend/public/data/locations/{CC}.json
 *
 * Run: node scripts/buildLocationData.js
 */
const fs = require("fs");
const path = require("path");
const cities = require("cities.json");
const countryRegionData = require("country-region-data/data.json");

const ROOT = path.resolve(__dirname, "..");
const ADMIN1_FILE = path.join(ROOT, "data", "locations-source", "admin1CodesASCII.txt");
const OUT_DIR = path.join(ROOT, "frontend", "public", "data", "locations");

// 1. Parse GeoNames admin1CodesASCII.txt
const admin1Map = new Map(); // "CC.CODE" -> { name, geonameId }
const admin1ByCountry = new Map(); // "CC" -> Map(code -> { name, geonameId })

const admin1Lines = fs.readFileSync(ADMIN1_FILE, "utf8").split(/\r?\n/);
for (const line of admin1Lines) {
    if (!line.trim()) continue;
    const parts = line.split("\t");
    if (parts.length < 4) continue;
    const key = parts[0].trim(); // e.g. "IN.25"
    const name = parts[1].trim(); // e.g. "Tamil Nadu"
    const geonameId = parts[3].trim();
    const dotIdx = key.indexOf(".");
    if (dotIdx === -1) continue;
    const cc = key.slice(0, dotIdx).toUpperCase();
    const code = key.slice(dotIdx + 1);
    const info = { name, geonameId };
    admin1Map.set(`${cc}.${code}`, info);
    if (!admin1ByCountry.has(cc)) admin1ByCountry.set(cc, new Map());
    admin1ByCountry.get(cc).set(code, info);
}

// 2. Build fallback region lookup from country-region-data
const crdByCountry = new Map();
for (const entry of countryRegionData) {
    crdByCountry.set(entry.countryShortCode.toUpperCase(), entry);
}

// 3. Group cities by country -> admin1 code
const citiesByCountry = new Map(); // CC -> Map(admin1 -> Set(cityName))
for (const city of cities) {
    const cc = String(city.country || "").toUpperCase();
    const name = String(city.name || "").trim();
    if (!/^[A-Z]{2}$/.test(cc) || !name) continue;
    const rawAdmin1 = String(city.admin1 || "").trim();
    const admin1 = rawAdmin1 === "00" ? "" : rawAdmin1;

    if (!citiesByCountry.has(cc)) citiesByCountry.set(cc, new Map());
    const regionMap = citiesByCountry.get(cc);
    if (!regionMap.has(admin1)) regionMap.set(admin1, new Set());
    regionMap.get(admin1).add(name);
}

// 4. Determine full union of country codes
const allCountries = new Set([
    ...admin1ByCountry.keys(),
    ...citiesByCountry.keys(),
    ...crdByCountry.keys()
]);

fs.mkdirSync(OUT_DIR, { recursive: true });

// Remove stale files from previous builds
for (const f of fs.readdirSync(OUT_DIR)) {
    if (f.endsWith(".json")) {
        fs.unlinkSync(path.join(OUT_DIR, f));
    }
}

const regionDisplay = new Intl.DisplayNames(["en"], { type: "region" });
const index = [];
let totalRegions = 0;
let totalCityEntries = 0;
let countriesWithCities = 0;
let countriesWithRegions = 0;
let totalBytes = 0;
let maxFileBytes = 0;
let maxFileCountry = "";

const sortedCountries = Array.from(allCountries)
    .filter((cc) => /^[A-Z]{2}$/.test(cc))
    .sort();

for (const cc of sortedCountries) {
    let countryName = cc;
    try {
        countryName = regionDisplay.of(cc) || crdByCountry.get(cc)?.countryName || cc;
    } catch {
        countryName = crdByCountry.get(cc)?.countryName || cc;
    }

    const geoRegions = admin1ByCountry.get(cc) || new Map();
    const countryCityMap = citiesByCountry.get(cc) || new Map();
    const crdEntry = crdByCountry.get(cc);

    const regions = [];
    const seenRegionCodes = new Set();
    const citiesOut = {};
    let countryCityCount = 0;

    // Add GeoNames admin1 regions
    for (const [code, info] of geoRegions.entries()) {
        if (!code || code === "00") continue;
        regions.push({
            code,
            name: info.name,
            geonameId: info.geonameId
        });
        seenRegionCodes.add(code);
    }

    // Populate cities per region
    for (const [admin1, nameSet] of countryCityMap.entries()) {
        const sortedNames = Array.from(nameSet).sort((a, b) => a.localeCompare(b));
        if (sortedNames.length === 0) continue;

        if (admin1 && seenRegionCodes.has(admin1)) {
            citiesOut[admin1] = sortedNames;
        } else if (admin1) {
            // Unlisted admin1 code present in cities.json — attach cleanly
            if (!seenRegionCodes.has(admin1)) {
                const crdMatch = crdEntry?.regions?.find((r) => r.shortCode === admin1);
                regions.push({
                    code: admin1,
                    name: crdMatch ? crdMatch.name : admin1
                });
                seenRegionCodes.add(admin1);
            }
            citiesOut[admin1] = sortedNames;
        } else {
            // Direct cities with no admin1 subdivision (e.g. city-states / territories)
            citiesOut._direct = sortedNames;
        }
        countryCityCount += sortedNames.length;
    }

    // Fallback: if country has NO GeoNames admin1 regions at all, use country-region-data
    if (regions.length === 0 && crdEntry?.regions?.length) {
        for (const r of crdEntry.regions) {
            const rCode = r.shortCode || r.name;
            regions.push({
                code: rCode,
                name: r.name
            });
        }
    }

    regions.sort((a, b) => a.name.localeCompare(b.name));

    const payload = {
        code: cc,
        name: countryName,
        regions,
        cities: citiesOut
    };

    const json = JSON.stringify(payload);
    const outPath = path.join(OUT_DIR, `${cc}.json`);
    fs.writeFileSync(outPath, json, "utf8");

    const bytes = Buffer.byteLength(json, "utf8");
    totalBytes += bytes;
    if (bytes > maxFileBytes) {
        maxFileBytes = bytes;
        maxFileCountry = cc;
    }

    if (regions.length > 0) countriesWithRegions++;
    if (countryCityCount > 0) countriesWithCities++;
    totalRegions += regions.length;
    totalCityEntries += countryCityCount;

    index.push({
        code: cc,
        name: countryName,
        regionCount: regions.length,
        cityCount: countryCityCount
    });
}

const indexPayload = {
    source: "GeoNames (CC-BY-4.0) via cities.json & admin1CodesASCII.txt; fallback regions from country-region-data (MIT)",
    generatedAt: new Date().toISOString().slice(0, 10),
    stats: {
        countries: index.length,
        countriesWithRegions,
        countriesWithCities,
        totalRegions,
        totalCityEntries
    },
    countries: index
};

fs.writeFileSync(
    path.join(OUT_DIR, "index.json"),
    JSON.stringify(indexPayload),
    "utf8"
);

console.log("Location data build complete!");
console.log(JSON.stringify({
    ...indexPayload.stats,
    totalSizeMB: (totalBytes / 1024 / 1024).toFixed(2),
    largestFile: `${maxFileCountry}.json (${(maxFileBytes / 1024).toFixed(1)} KB)`
}, null, 2));
