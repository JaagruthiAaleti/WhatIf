const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const OSRM = "https://router.project-osrm.org";

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
  return res.json();
}

let lastGeocodeAt = 0;

export async function geocode(query) {
  // Respect the public Nominatim service policy: keep requests at or below 1 request/second.
  const waitMs = Math.max(0, 1100 - (Date.now() - lastGeocodeAt));
  if (waitMs) await new Promise(resolve => setTimeout(resolve, waitMs));
  lastGeocodeAt = Date.now();
  const url = new URL(NOMINATIM);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  const data = await getJson(url.toString(), {
    "User-Agent": process.env.NOMINATIM_USER_AGENT || "WhatIfAI/1.0"
  });
  if (!data?.length) throw new Error(`No geocoding result for "${query}"`);
  return {
    query,
    displayName: data[0].display_name,
    lat: Number(data[0].lat),
    lon: Number(data[0].lon),
    source: "OpenStreetMap Nominatim"
  };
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
