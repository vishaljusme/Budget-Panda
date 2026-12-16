// Family membership and trip sign-in are separate grants. Existing guest
// assignments keep their original field when a trip is edited.
export function accessField(person) {
  return person.member_id ? "trip_login_email" : "guest_email";
}

export function assignedEmail(person) {
  const value = person[accessField(person)];
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}
