import {BufferTarget, Conversion, CustomSource, EncodedPacketSink, Input, MP4, QTFF, Mp4OutputFormat, Output} from 'mediabunny';

export async function trimMp4({size, read}, start, end) {
  const input = new Input({formats:[MP4,QTFF], source:new CustomSource({
    getSize:()=>size,
    read,
    prefetchProfile:'fileSystem',
  })});
  try {
    const [video,first,last]=await Promise.all([input.getPrimaryVideoTrack(),input.getFirstTimestamp(),input.computeDuration()]);
    const origin=Math.max(0,first);
    if (!video||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end-start>180||origin+end>last+.05)
      throw Error('اختر جزءًا مدته ثلاث دقائق أو أقل.');
    const packets = new EncodedPacketSink(video);
    const options = {verifyKeyPackets:true};
    const requested=origin+start;
    const limit=Math.min(last,origin+end);
    let key = await packets.getKeyPacket(requested, options);
    if (!key) key = await packets.getFirstKeyPacket(options);
    else if (key.timestamp < requested-.001) key = await packets.getNextKeyPacket(key, options);
    if (!key || key.timestamp + 0.2 > limit) throw Error('اختر بداية أبكر أو نهاية أبعد لقص الفيديو');
    const actualStart = Math.max(requested, key.timestamp);
    const target = new BufferTarget();
    const output = new Output({format:new Mp4OutputFormat(), target});
    const conversion = await Conversion.init({
      input,
      output,
      trim:{start:actualStart,end:limit},
      copy:{mode:'forced',boundaryPolicy:'shrink'},
      showWarnings:false,
    });
    const includesMedia = conversion.utilizedTracks.includes(video)
      && conversion.discardedTracks.every(({track})=>track.type!=='audio');
    if (!conversion.isValid || !includesMedia) throw Error('هذا الفيديو لا يدعم القص مع الحفاظ على صوته');
    await conversion.execute();
    return {bytes:new Uint8Array(target.buffer), start:actualStart-origin, end:limit-origin};
  } finally {
    input.dispose();
  }
}
