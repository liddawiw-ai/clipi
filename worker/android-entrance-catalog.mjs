export const recordedEntrances = Object.freeze({
  'fire-phoenix': {slot:'entrance',label:'العنقاء الناري',ride:26,ms:13000,roomSafe:true,startupMs:6200,ambient:'/entrance-fx/android-v1/fire-phoenix-glow.webp'},
  'king-entrance': {slot:'entrance',label:'دخول الملك',ride:25,ms:8000,roomSafe:true,startupMs:4800},
  'red-flame-corvette': {slot:'entrance',label:'كورفيت حمراء مشتعلة',ride:24,ms:8000,roomSafe:true},
  'royal-throne': {slot:'entrance',label:'تاج كليبي الزمردي',ride:23,ms:6125,roomSafe:true},
  'legend-fury': {slot:'entrance',label:'غضب الأساطير',ride:18,ms:6996},
  'inferno-dragon': {slot:'entrance',label:'تنين الجحيم',ride:19,ms:6072},
  'royal-fire-tiger': {slot:'entrance',label:'أسد كليبي الملتهب',ride:20,ms:8000,roomSafe:true,fullScreen:true},
});

export const recordedEntranceByRide = Object.fromEntries(
  Object.entries(recordedEntrances).map(([id,entry]) => [entry.ride,{...entry,id}])
);

export const recordedEntrancePath = file => '/entrance-fx/android-v1/' + file;

export const recordedEntranceMediaPath = file => recordedEntrancePath(file) +
  (/^king-entrance(?:\.|-still\.)/.test(file)?'?v=king-room-layer-1':
    /^royal-throne(?:\.|-still\.)/.test(file)?'?v=clipi-crown-1':
    /^royal-fire-tiger(?:\.|-still\.)/.test(file)?'?v=clipi-lion-4':'');
