import assert from "node:assert/strict";
import { test } from "node:test";
import { checkAvailability } from "../src/agents/availabilityAgent.js";

test("availability detects appointment activities even when the scenario extractor omits the flag", () => {
  const result = checkAvailability([
    { name: "Doctor appointment", requiresAppointment: false },
    { name: "Shopping", requiresAppointment: false }
  ]);

  assert.equal(result.status, "unverified");
  assert.equal(result.providerIntegrationConnected, false);
  assert.deepEqual(result.appointmentActivities, ["Doctor appointment"]);
  assert.match(result.message, /no authorised booking provider integration is configured/i);
});

test("availability does not report a warning when no activity needs an appointment", () => {
  const result = checkAvailability([
    { name: "Shopping", requiresAppointment: false },
    { name: "Visit a friend", requiresAppointment: false }
  ]);

  assert.equal(result.status, "not_required");
  assert.deepEqual(result.appointmentActivities, []);
  assert.match(result.message, /verification is not needed/i);
});

test("availability honors an explicit appointment requirement", () => {
  const result = checkAvailability([{ name: "Custom service", requiresAppointment: true }]);

  assert.equal(result.status, "unverified");
  assert.deepEqual(result.appointmentActivities, ["Custom service"]);
});
