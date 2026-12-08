import { geminiJson } from "../services/gemini.js";

export async function recommend(input, scheduleResult, critic) {
  if (!scheduleResult.best) {
    return {
      title: "No feasible itinerary found",
      explanation: "The requested activities do not fit within the selected time window using the available route estimates. Adjust the constraints and replan.",
      tradeoffs: []
    };
  }
  const best = scheduleResult.best;
  let explanation = `This order is the best feasible option for the selected priority (${scheduleResult.priority === "min_travel" ? "minimise travel" : scheduleResult.priority === "finish_early" ? "finish early" : "balanced"}). It includes ${best.stops.length} stops, about ${best.totalTravelMinutes} minutes of estimated driving, and finishes at ${best.finishTime}.`;
  try {
    const ai = await geminiJson(`
Return JSON only: {"explanation":"2-3 concise sentences explaining the itinerary and trade-offs","tradeoffs":["..."]}
User goal: ${input.goal}
Priority: ${scheduleResult.priority}
Best schedule: ${JSON.stringify(best)}
Critic findings: ${JSON.stringify(critic.findings)}
Do not claim appointment availability or bookings.
`);
    if (ai.value?.explanation) explanation = ai.value.explanation;
    return { title: "Recommended itinerary", explanation, tradeoffs: ai.value?.tradeoffs || [] };
  } catch {
    return { title: "Recommended itinerary", explanation, tradeoffs: ["Travel durations are estimates and can change with traffic.", "Appointment availability has not been verified."] };
  }
}
