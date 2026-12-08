const APPOINTMENT_ACTIVITY_PATTERN =
  /\b(?:hospital|doctor|physician|clinic|dentist|dental|salon|hairdresser|barber|spa|therapist|consultation|appointment|check[-\s]?up|vaccination)\b/i;

export function checkAvailability(activities) {
  const appointmentActivities = activities.filter(activity =>
    activity.requiresAppointment || APPOINTMENT_ACTIVITY_PATTERN.test(activity.name || "")
  );
  const needsVerification = appointmentActivities.length > 0;

  return {
    status: needsVerification ? "unverified" : "not_required",
    providerIntegrationConnected: false,
    appointmentActivities: appointmentActivities.map(a => a.name),
    message: needsVerification
      ? "Appointment availability cannot be verified because no authorised booking provider integration is configured. Contact the provider directly."
      : "No activity was identified as requiring an appointment; availability verification is not needed.",
    observations: []
  };
}
