const fs = require("fs");
const path = require("path");

const LOCATIONS_DIR = path.resolve(__dirname, "..", "frontend", "public", "data", "locations");
const countryDataCache = new Map();

function loadCountryData(countryCode) {
    const code = String(countryCode || "").trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) return null;
    if (countryDataCache.has(code)) return countryDataCache.get(code);

    const filePath = path.join(LOCATIONS_DIR, `${code}.json`);
    if (!fs.existsSync(filePath)) {
        countryDataCache.set(code, null);
        return null;
    }

    try {
        const raw = fs.readFileSync(filePath, "utf8");
        const parsed = JSON.parse(raw);
        countryDataCache.set(code, parsed);
        return parsed;
    } catch {
        countryDataCache.set(code, null);
        return null;
    }
}

/**
 * Normalizes backward-compatible worldwide location fields without inventing
 * missing countries or geographic coordinates.
 */
function normalizeLocationFields(input = {}) {
    const result = {};

    if (typeof input.city === "string") {
        result.city = input.city.trim();
    }

    if (typeof input.region === "string") {
        const region = input.region.trim();
        result.region = region || undefined;
    }

    if (typeof input.regionCode === "string") {
        const regionCode = input.regionCode.trim();
        result.regionCode = regionCode || undefined;
    }

    if (typeof input.country === "string") {
        const country = input.country.trim();
        result.country = country || undefined;
    }

    if (typeof input.countryCode === "string") {
        const code = input.countryCode.trim().toUpperCase();
        result.countryCode = /^[A-Z]{2}$/.test(code) ? code : undefined;
    }

    if (typeof input.locationId === "string") {
        const locId = input.locationId.trim();
        result.locationId = locId || undefined;
    }

    if (typeof input.cityId === "string") {
        const cityId = input.cityId.trim();
        result.cityId = cityId || undefined;
    }

    return result;
}

/**
 * Validates country -> region relationships using the local versioned GeoNames dataset.
 * - Backward compatible: legacy payloads without countryCode pass cleanly.
 * - Rejects unknown country codes and incompatible country/region combinations.
 * - Allows unlisted custom cities ("City not listed" fallback) once country/region are valid.
 * - Enriches canonical country/region names when codes are provided.
 */
function validateLocationHierarchy(location = {}) {
    const enriched = { ...location };
    const cc = enriched.countryCode;

    // Legacy payloads without countryCode remain valid
    if (!cc) {
        return { valid: true, location: enriched };
    }

    if (!/^[A-Z]{2}$/.test(cc)) {
        return {
            valid: false,
            error: "Country code must be a valid 2-letter ISO 3166-1 code",
            field: "countryCode"
        };
    }

    const countryData = loadCountryData(cc);
    if (!countryData) {
        return {
            valid: false,
            error: `Unsupported country code: ${cc}`,
            field: "countryCode"
        };
    }

    if (!enriched.country && countryData.name) {
        enriched.country = countryData.name;
    }

    const regions = Array.isArray(countryData.regions) ? countryData.regions : [];
    const hasRegionInput = Boolean(enriched.region || enriched.regionCode);

    if (hasRegionInput && regions.length > 0) {
        let matched = null;
        if (enriched.regionCode) {
            const rcLower = String(enriched.regionCode).trim().toLowerCase();
            matched = regions.find((r) => String(r.code || "").toLowerCase() === rcLower);
        }
        if (!matched && enriched.region) {
            const rnLower = String(enriched.region).trim().toLowerCase();
            matched = regions.find((r) => String(r.name || "").toLowerCase() === rnLower);
        }

        if (!matched) {
            return {
                valid: false,
                error: `Region "${enriched.region || enriched.regionCode}" does not belong to ${countryData.name || cc}`,
                field: "region"
            };
        }

        enriched.region = matched.name;
        enriched.regionCode = matched.code;
    }

    return { valid: true, location: enriched };
}

module.exports = {
    normalizeLocationFields,
    validateLocationHierarchy,
    loadCountryData
};
