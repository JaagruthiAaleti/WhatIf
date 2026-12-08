export function checkAvailability(activities) {
  const appointmentActivities = activities.filter(a => a.requiresAppointment);
  return {
    status: "unverified",
    providerIntegrationConnected: false,
    appointmentActivities: appointmentActivities.map(a => a.name),
    message: appointmentActivities.length
      ? "No authorised hospital/salon booking provider is connected. Appointment availability is unverified; contact the provider directly."
      : "No activity was identified as requiring an appointment. Provider availability is not checked.",
    observations: []
  };
}
