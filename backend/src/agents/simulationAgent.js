import { geocode, routeMatrix } from "../services/places.js";
import { haversineKm } from "../utils.js";

export async function simulate(input, activities) {
  const start = await geocode(input.startLocation);
  const resolved = [];
  const failures = [];
  for (const activity of activities) {
    try {
      const place = await geocode(activity.location || `${activity.name}, ${input.startLocation}`);
      resolved.push({ ...activity, place });
    } catch (error) {
      failures.push({ activity: activity.name, error: error.message });
    }
  }
  if (failures.length) {
    throw new Error(`Could not resolve all activity locations: ${failures.map(f => `${f.activity} (${f.error})`).join("; ")}`);
  }
  const points = [start, ...resolved.map(a => a.place)];
  try {
    const matrix = await routeMatrix(points);
    return {
      start, activities: resolved, matrix,
      source: "Nominatim geocoding + OSRM driving matrix",
      fallbackUsed: false
    };
  } catch (error) {
    // Clearly marked fallback: straight-line distance is not a road route.
    const durations = points.map((a, i) => points.map((b, j) =>
      i === j ? 0 : Math.ceil((haversineKm(a, b) * 1.35 / 30) * 60)
    ));
    const distances = points.map((a, i) => points.map((b, j) =>
      i === j ? 0 : haversineKm(a, b) * 1000 * 1.35
    ));
    return {
      start, activities: resolved,
      matrix: { durations, distances, source: "Straight-line fallback (not OSRM)" },
      source: "Nominatim + estimated straight-line fallback",
      fallbackUsed: true,
      fallbackReason: error.message
    };
  }
}
