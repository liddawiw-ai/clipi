export function roomGiftRecipient(people, {ownerUid, userId, targetUid, allowSelf = false, defaultToSelf = allowSelf, selfRecipient = null}) {
  const eligible = people.filter(person => allowSelf || person.uid !== userId);
  if (targetUid) {
    const selected = eligible.find(person => person.uid === targetUid);
    if (selected) return selected;
    return allowSelf && targetUid === ownerUid && targetUid === userId && selfRecipient?.uid === userId
      ? selfRecipient
      : null;
  }
  const defaults = defaultToSelf ? eligible : eligible.filter(person => person.uid !== userId);
  return defaults.find(person => person.uid === ownerUid) ?? defaults[0] ?? null;
}
