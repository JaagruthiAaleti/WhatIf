import { buildScenarios } from "./agents/scenarioBuilder.js";
import { analyseConstraints } from "./agents/constraintAnalyst.js";
import { checkAvailability } from "./agents/availabilityAgent.js";
import { simulate } from "./agents/simulationAgent.js";
import { buildSchedules } from "./agents/schedulingEngine.js";
import { critique } from "./agents/criticAgent.js";
import { recommend } from "./agents/recommendationAgent.js";
import { makeTrace } from "./utils.js";

export async function runPlanner(input) {
  const trace = [];
  const warnings = [];
  trace.push(makeTrace("Central Orchestrator", "Accepted goal and started planning workflow", "completed", {
    inputSummary: { startLocation: input.startLocation, date: input.date, startTime: input.startTime, endTime: input.endTime }
  }));

  const scenario = await buildScenarios(input);
  trace.push(makeTrace("Scenario Builder Agent", "Parsed the goal and generated activity steps", "completed", {
    method: scenario.method, observation: scenario.activities
  }));

  const constraints = analyseConstraints(input, scenario.activities);
  trace.push(makeTrace("Constraint Analyst Agent", "Extracted and validated time, location and activity constraints", constraints.valid ? "completed" : "failed", {
    observation: constraints
  }));
  if (!constraints.valid) {
    const error = new Error(constraints.issues.join(" "));
    error.trace = trace;
    throw error;
  }

  const availability = checkAvailability(scenario.activities);
  trace.push(makeTrace(
    "Availability Agent",
    availability.status === "unverified"
      ? "Identified appointment needs; availability remains unverified without a booking integration"
      : "Checked whether any activity requires appointment verification",
    "completed",
    {
      observation: availability
    }
  ));
  if (availability.status === "unverified") warnings.push(availability.message);

  const simulation = await simulate(input, scenario.activities);
  trace.push(makeTrace("Simulation Agent", "Resolved locations with Nominatim and requested an OSRM driving matrix", simulation.fallbackUsed ? "warning" : "completed", {
    tool: "OpenStreetMap Nominatim + OSRM",
    observation: {
      start: simulation.start,
      resolvedActivities: simulation.activities.map(a => ({ name: a.name, place: a.place.displayName, coordinates: { lat: a.place.lat, lon: a.place.lon } })),
      routingSource: simulation.matrix.source,
      fallbackReason: simulation.fallbackReason || null
    }
  }));
  if (simulation.fallbackUsed) warnings.push("OSRM was unavailable. Straight-line estimates are being used and are not road-route durations.");

  let schedules = buildSchedules(input, simulation, input.priority);
  trace.push(makeTrace("Scheduling Engine", "Evaluated activity permutations and calculated travel, durations and feasibility", "completed", {
    observation: { evaluatedOrders: schedules.evaluatedOrders, feasibleOrders: schedules.feasibleOrders, priority: schedules.priority }
  }));

  let critic = critique(schedules, input);
  trace.push(makeTrace("Critic Agent", "Checked feasibility, time buffers and schedule risks", critic.passed ? "completed" : "warning", {
    observation: critic
  }));

  // Bounded revision: evaluate a second objective only when the selected objective has no feasible option.
  if (!schedules.best && input.priority !== "finish_early") {
    schedules = buildSchedules(input, simulation, "finish_early");
    critic = critique(schedules, input);
    trace.push(makeTrace("Central Orchestrator", "Ran one bounded fallback evaluation using the finish-early objective", schedules.best ? "completed" : "warning", {
      observation: { objective: "finish_early", feasibleOrders: schedules.feasibleOrders }
    }));
  }

  const recommendation = await recommend(input, schedules, critic);
  trace.push(makeTrace("Recommendation Agent", "Ranked feasible options and prepared an explanation", schedules.best ? "completed" : "warning", {
    observation: recommendation
  }));
  trace.push(makeTrace("Central Orchestrator", "Completed planning; no external booking action was executed", "completed", {
    observation: { userApprovalRequiredForExternalActions: true, bookingExecuted: false }
  }));

  return {
    goal: input.goal,
    date: input.date,
    startLocation: input.startLocation,
    availability,
    plan: schedules.best,
    alternatives: schedules.alternatives,
    recommendation,
    critic,
    metrics: {
      evaluatedOrders: schedules.evaluatedOrders,
      feasibleOrders: schedules.feasibleOrders,
      priority: schedules.priority,
      routingSource: simulation.matrix.source
    },
    trace,
    warnings,
    assumptions: constraints.assumptions,
    approval: {
      requiredBeforeBooking: true,
      bookingAvailable: false,
      message: "This MVP does not have an authorised provider booking integration. Review the itinerary and book directly with the provider."
    }
  };
}
