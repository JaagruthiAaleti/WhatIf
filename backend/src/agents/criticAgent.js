export function critique(scheduleResult, input) {
  const findings = [];
  if (!scheduleResult.best) {
    findings.push({
      severity: "error",
      message: "No activity order fits inside the selected time window. Increase the available time, shorten activity durations, or remove an activity."
    });
  } else {
    if (scheduleResult.best.slackMinutes < 15) {
      findings.push({ severity: "warning", message: "The plan has less than 15 minutes of spare time. Delays could make it infeasible." });
    }
    if (scheduleResult.best.totalTravelMinutes > 180) {
      findings.push({ severity: "warning", message: "The estimated total driving time is over three hours. Review whether all stops are necessary." });
    }
    findings.push({ severity: "info", message: "Schedule arithmetic and overlap checks were performed deterministically by the scheduling engine." });
  }
  return { passed: Boolean(scheduleResult.best), findings, revisionRequired: false };
}
