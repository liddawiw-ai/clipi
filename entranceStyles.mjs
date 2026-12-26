// Older clients can still send retired car ride IDs.
export const isRetiredCarEntrance = ride => ride===1||ride===2||(Number.isInteger(ride)&&ride>=9&&ride<=16);
export const entranceNames = ['', 'فيراري', 'مرسيدس', 'طائرة', 'منطاد', '', 'صاروخ'];
export const entranceOverrides = [0,3,4];
export function equippedEntrance(equipped) {
  if (!equipped?.ride) return 0;
  if (entranceOverrides.includes(equipped.entryStyle) && equipped.entryStyle) return equipped.entryStyle;
  if (equipped.ride==='دخول بطائرة') return 3;
  if (equipped.ride==='دخول بصاروخ') return 6;
  return 0;
}
export function incomingEntries(known,people,selfId,events) {
  const key=person=>person.uid+'/'+(person.entranceId||person.joined);
  if(Array.isArray(events)){
    const next=new Set(known||[]),arrivals=[];
    for(const person of events){
      if(!person?.uid||!person.entranceId)continue;
      const id=key(person);
      if(!next.has(id)){next.add(id);arrivals.push(person)}
    }
    return {known:next,arrivals};
  }
  const next=new Set([...(known||[]),...people.map(key)]);
  const arrivals=people.filter(person=>known ? !known.has(key(person)) : person.uid===selfId);
  return {known:next,arrivals};
}
