import { permutations, parseClock, formatClock } from "../utils.js";

function score(candidate, priority) {
  if (!candidate.feasible) return Number.POSITIVE_INFINITY;
  if (priority === "finish_early") return candidate.finishMinutes;
  if (priority === "balanced") return candidate.totalTravelMinutes * 0.6 + candidate.finishMinutes * 0.4;
  return candidate.totalTravelMinutes;
}

export function buildSchedules(input, simulation, priority = "min_travel") {
  const startMinute = parseClock(input.startTime);
  const endMinute = parseClock(input.endTime);
  const activities = simulation.activities;
  const matrix = simulation.matrix;
  const orders = permutations(activities);
  const candidates = orders.map(order => {
    let current = startMinute;
    let previousIndex = 0; // starting point
    let totalTravelMinutes = 0;
    let totalDistanceMeters = 0;
    const stops = [];
    for (const activity of order) {
      const idx = activities.findIndex(a => a.id === activity.id) + 1;
      const travel = matrix.durations[previousIndex]?.[idx];
      const distance = matrix.distances[previousIndex]?.[idx];
      if (travel == null || distance == null) {
        current = Number.POSITIVE_INFINITY;
        break;
      }
      const arrival = current + travel;
      const departure = arrival + activity.durationMinutes;
      stops.push({
        activityId: activity.id,
        name: activity.name,
        location: activity.place.displayName,
        arrival: formatClock(arrival),
        departure: formatClock(departure),
        travelMinutes: travel,
        distanceKm: Math.round(distance / 10) / 100,
        durationMinutes: activity.durationMinutes,
        requiresAppointment: activity.requiresAppointment
      });
      current = departure;
      totalTravelMinutes += travel;
      totalDistanceMeters += distance;
      previousIndex = idx;
    }
    const feasible = Number.isFinite(current) && current <= endMinute;
    return {
      feasible,
      stops,
      startTime: input.startTime,
      finishTime: Number.isFinite(current) ? formatClock(current) : null,
      finishMinutes: current,
      totalTravelMinutes,
      totalDistanceKm: Math.round(totalDistanceMeters / 10) / 100,
      slackMinutes: Number.isFinite(current) ? endMinute - current : null
    };
  });
  const feasible = candidates.filter(c => c.feasible).sort((a, b) => score(a, priority) - score(b, priority));
  const best = feasible[0] || null;
  const alternatives = feasible.slice(0, 3);
  return {
    best,
    alternatives,
    evaluatedOrders: candidates.length,
    feasibleOrders: feasible.length,
    totalOrders: candidates.length,
    priority
  };
}
