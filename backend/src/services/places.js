const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const OSRM = "https://router.project-osrm.org";
const NOMINATIM_MIN_INTERVAL_MS = 1100;
const GEOCODE_CACHE_MAX_ENTRIES = 1000;

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    const host = new URL(url).hostname;
    if (host === "nominatim.openstreetmap.org") {
      if (res.status === 429) {
        throw new Error("Nominatim rate limit reached (HTTP 429). Please wait before trying again; failed requests are not retried.");
      }
      if (res.status === 403) {
        throw new Error("Nominatim denied the request (HTTP 403). Check the server's identification and usage-policy compliance; failed requests are not retried.");
      }
      if (res.status >= 500 && res.status <= 599) {
        throw new Error(`Nominatim is temporarily unavailable (HTTP ${res.status}). Please try again later; failed requests are not retried.`);
      }
      throw new Error(`Nominatim rejected the request (HTTP ${res.status}). Failed requests are not retried.`);
    }
    throw new Error(`HTTP ${res.status} from ${host}`);
  }
  return res.json();
}

let lastGeocodeAt = 0;
let geocodeQueue = Promise.resolve();
const geocodeCache = new Map();
const inFlightGeocodes = new Map();

function cacheGeocode(key, place) {
  if (geocodeCache.size >= GEOCODE_CACHE_MAX_ENTRIES) {
    geocodeCache.delete(geocodeCache.keys().next().value);
  }
  geocodeCache.set(key, place);
}

export function geocode(query) {
  const normalizedQuery = query.trim().replace(/\s+/g, " ").toLowerCase();
  if (!normalizedQuery) return Promise.reject(new Error("Cannot geocode an empty location."));

  const cached = geocodeCache.get(normalizedQuery);
  if (cached) {
    geocodeCache.delete(normalizedQuery);
    geocodeCache.set(normalizedQuery, cached);
    return Promise.resolve({ ...cached, query });
  }

  const pending = inFlightGeocodes.get(normalizedQuery);
  if (pending) return pending.then(place => ({ ...place, query }));

  const request = geocodeQueue.then(async () => {
    const waitMs = Math.max(0, NOMINATIM_MIN_INTERVAL_MS - (Date.now() - lastGeocodeAt));
    if (waitMs) await new Promise(resolve => setTimeout(resolve, waitMs));
    lastGeocodeAt = Date.now();

    const url = new URL(NOMINATIM);
    url.searchParams.set("q", query.trim().replace(/\s+/g, " "));
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "1");
    const data = await getJson(url.toString(), {
      "User-Agent": process.env.NOMINATIM_USER_AGENT || "WhatIfAI/1.0"
    });
    if (!data?.length) throw new Error(`No geocoding result for "${query}"`);

    const place = {
      displayName: data[0].display_name,
      lat: Number(data[0].lat),
      lon: Number(data[0].lon),
      source: "OpenStreetMap Nominatim"
    };
    if (!Number.isFinite(place.lat) || !Number.isFinite(place.lon)) {
      throw new Error(`Nominatim returned invalid coordinates for "${query}"`);
    }
    cacheGeocode(normalizedQuery, place);
    return place;
  });
  inFlightGeocodes.set(normalizedQuery, request);
  geocodeQueue = request.catch(() => undefined);
  return request.then(place => ({ ...place, query })).finally(() => {
    if (inFlightGeocodes.get(normalizedQuery) === request) {
      inFlightGeocodes.delete(normalizedQuery);
    }
  });
}

export async function routeMatrix(locations) {
  if (locations.length < 2) return { durations: [[0]], distances: [[0]], source: "OSRM" };
  const coords = locations.map(p => `${p.lon},${p.lat}`).join(";");
  const url = `${OSRM}/table/v1/driving/${coords}?annotations=duration,distance`;
  const data = await getJson(url);
  if (data.code !== "Ok" || !data.durations || !data.distances) {
    throw new Error(`OSRM returned ${data.code || "an invalid matrix"}`);
  }
  return {
    durations: data.durations.map(row => row.map(v => v == null ? null : Math.ceil(v / 60))),
    distances: data.distances,
    source: "OSRM public driving table API"
  };
}
