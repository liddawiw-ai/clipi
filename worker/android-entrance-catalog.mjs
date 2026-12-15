export const recordedEntrances = Object.freeze({
  'royal-throne': {slot:'entrance',label:'تاج كليبي الزمردي',ride:23,ms:6125,roomSafe:true},
  'legend-fury': {slot:'entrance',label:'غضب الأساطير',ride:18,ms:6996},
  'inferno-dragon': {slot:'entrance',label:'تنين الجحيم',ride:19,ms:6072},
  'royal-fire-tiger': {slot:'entrance',label:'نمر النار الملكي',ride:20,ms:5544},
});

export const recordedEntranceByRide = Object.fromEntries(
  Object.entries(recordedEntrances).map(([id,entry]) => [entry.ride,{...entry,id}])
);

export const recordedEntrancePath = file => '/entrance-fx/android-v1/' + file;

export const recordedEntranceMediaPath = file => recordedEntrancePath(file) +
  (file.startsWith('royal-throne.')||file==='royal-throne-still.webp'?'?v=clipi-crown-1':'');
