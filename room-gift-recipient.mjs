export function roomGiftRecipient(people, {ownerUid, userId, targetUid, allowSelf = false, defaultToSelf = allowSelf}) {
  const eligible = people.filter(person => allowSelf || person.uid !== userId);
  if (targetUid) return eligible.find(person => person.uid === targetUid) ?? null;
  const defaults = defaultToSelf ? eligible : eligible.filter(person => person.uid !== userId);
  return defaults.find(person => person.uid === ownerUid) ?? defaults[0] ?? null;
}
