import {BufferTarget, Conversion, CustomSource, EncodedPacketSink, Input, MP4, Mp4OutputFormat, Output} from 'mediabunny';

export async function trimMp4({size, read}, start, end) {
  const input = new Input({formats:[MP4], source:new CustomSource({
    getSize:()=>size,
    read,
    prefetchProfile:'fileSystem',
  })});
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw Error('هذا الفيديو لا يدعم القص');
    const packets = new EncodedPacketSink(video);
    const options = {verifyKeyPackets:true};
    let key = await packets.getKeyPacket(start, options);
    if (!key) key = await packets.getFirstKeyPacket(options);
    else if (key.timestamp < start) key = await packets.getNextKeyPacket(key, options);
    if (!key || key.timestamp + 0.2 > end) throw Error('اختر بداية أبكر أو نهاية أبعد لقص الفيديو');
    const actualStart = Math.max(start, key.timestamp);
    const target = new BufferTarget();
    const output = new Output({format:new Mp4OutputFormat(), target});
    const conversion = await Conversion.init({
      input,
      output,
      trim:{start:actualStart,end},
      copy:{mode:'forced',boundaryPolicy:'shrink'},
      showWarnings:false,
    });
    const includesMedia = conversion.utilizedTracks.includes(video)
      && conversion.discardedTracks.every(({track})=>track.type!=='audio');
    if (!conversion.isValid || !includesMedia) throw Error('هذا الفيديو لا يدعم القص مع الحفاظ على صوته');
    await conversion.execute();
    return {bytes:new Uint8Array(target.buffer), start:actualStart, end};
  } finally {
    input.dispose();
  }
}
