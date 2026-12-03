export function roomGiftRecipient(people, {ownerUid, userId, targetUid, allowSelf = false}) {
  const eligible = people.filter(person => allowSelf || person.uid !== userId);
  if (targetUid) return eligible.find(person => person.uid === targetUid) ?? null;
  return eligible.find(person => person.uid === ownerUid) ?? eligible[0] ?? null;
}
