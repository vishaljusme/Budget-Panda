// Guest credentials, old family links and authorship never cross households.
export function importGroupCopy(body, mapping) {
  const {trip_code, history, participants, expenses, ...details} = body;
  return {
    ...details,
    participants: participants.map(person => ({
      id: person.id,
      name: person.name,
      member_id: person.inactive ? null : mapping[person.id] || null,
      ...(person.inactive ? {inactive: true} : {}),
    })),
    expenses: expenses.map(({guest_author, ...expense}) => expense),
  };
}
