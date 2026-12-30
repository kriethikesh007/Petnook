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

    return result;
}

module.exports = { normalizeLocationFields };
