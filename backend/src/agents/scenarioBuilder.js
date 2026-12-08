import { geminiJson } from "../services/gemini.js";

function parseLines(text, startLocation) {
  return (text || "").split("\n").map(s => s.trim()).filter(Boolean).map((line, i) => {
    const parts = line.split("|").map(s => s.trim());
    const name = parts[0] || `Activity ${i + 1}`;
    const location = parts[1] || `${name}, ${startLocation}`;
    const duration = Number(parts[2] || 60);
    return {
      id: `activity-${i + 1}`,
      name,
      location,
      durationMinutes: Number.isFinite(duration) ? Math.min(480, Math.max(10, duration)) : 60,
      requiresAppointment: /hospital|doctor|clinic|salon|dentist|spa/i.test(name)
    };
  });
}

export async function buildScenarios(input) {
  if (input.activitiesText?.trim()) {
    return { activities: parseLines(input.activitiesText, input.startLocation), method: "explicit_activity_list" };
  }
  let ai;
  try {
    ai = await geminiJson(`
Extract the activities from this user's day-planning request.
Return JSON only in this schema:
{"activities":[{"name":"string","location":"specific venue/address if stated, otherwise empty string","durationMinutes":60,"requiresAppointment":false}]}
Use 45-90 minutes as a reasonable duration assumption when unspecified. Do not invent venue names.
User request: ${input.goal}
Starting area: ${input.startLocation}
`);
  } catch {
    ai = { configured: true, value: null };
  }
  if (ai.value?.activities?.length) {
    const activities = ai.value.activities.slice(0, 6).map((a, i) => ({
      id: `activity-${i + 1}`,
      name: String(a.name || `Activity ${i + 1}`).slice(0, 80),
      location: String(a.location || `${a.name}, ${input.startLocation}`).slice(0, 240),
      durationMinutes: Math.min(480, Math.max(10, Number(a.durationMinutes) || 60)),
      requiresAppointment: Boolean(a.requiresAppointment)
    }));
    return { activities, method: "gemini", geminiConfigured: true };
  }
  const fallback = (input.goal || "").split(/,| and | then /i).map(s => s.trim()).filter(s => s.length > 2).slice(0, 6);
  return {
    activities: fallback.map((name, i) => ({
      id: `activity-${i + 1}`, name, location: `${name}, ${input.startLocation}`,
      durationMinutes: 60, requiresAppointment: /hospital|doctor|clinic|salon|dentist/i.test(name)
    })),
    method: "deterministic_fallback",
    geminiConfigured: ai.configured
  };
}
