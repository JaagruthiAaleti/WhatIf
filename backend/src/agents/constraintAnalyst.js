import { parseClock } from "../utils.js";

export function analyseConstraints(input, activities) {
  const start = parseClock(input.startTime);
  const end = parseClock(input.endTime);
  const issues = [];
  if (start == null || end == null || end <= start) issues.push("Enter a valid same-day time window with end time after start time.");
  if (!input.startLocation?.trim()) issues.push("Starting location is required.");
  if (!activities.length) issues.push("Add at least one activity. Use one activity per line in the activity list.");
  if (activities.length > 6) issues.push("The MVP supports up to six activities to keep route-order evaluation bounded.");
  return {
    valid: issues.length === 0,
    timeWindowMinutes: start != null && end != null ? end - start : null,
    priorities: input.priority || "min_travel",
    assumptions: activities.map(a => `${a.name}: ${a.durationMinutes} minutes${a.location ? ` at ${a.location}` : ""}`),
    issues
  };
}
