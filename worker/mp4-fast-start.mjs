// Expose ordinary, single-mdat MP4s as fast-start files without rewriting the original.
// Unknown layouts and fragmented movies keep their original byte representation.
const maxIndexBytes = 1024 * 1024;
const containers = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'udta', 'dinf']);
const unsupported = new Set(['cmov', 'mvex', 'saio', 'saiz', 'senc', 'iloc', 'rmra']);
const ordinaryTopLevel = new Set(['ftyp', 'mdat', 'moov', 'free', 'skip', 'wide']);

function box(bytes, offset, available) {
  if (available < 8 || offset + 8 > bytes.length) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let size = view.getUint32(offset) || available;
  let header = 8;
  if (size === 1) {
    if (offset + 16 > bytes.length) return null;
    size = Number(view.getBigUint64(offset + 8));
    header = 16;
  }
  if (!Number.isSafeInteger(size) || size < header || size > available) return null;
  return {type:String.fromCharCode(...bytes.subarray(offset + 4, offset + 8)), size, header};
}

function childBoxes(bytes, start, end) {
  const children = [];
  while (start < end) {
    const child = box(bytes, start, end - start);
    if (!child) return [];
    children.push({type:child.type, start:start + child.header, end:start + child.size});
    start += child.size;
  }
  return children;
}

// A lossless trim can leave samples after the last edit. Those samples still
// appear in packet-based duration estimates, but are outside the MP4 timeline.
export function mp4EditedDuration(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const children = parent => parent ? childBoxes(bytes, parent.start, parent.end) : [];
  const top = childBoxes(bytes, 0, bytes.length);
  const movie = top.filter(item => item.type === 'moov');
  if (movie.length !== 1 || top.some(item => item.type === 'moof')) return null;
  const boxes = children(movie[0]);
  if (boxes.some(item => item.type === 'mvex')) return null;
  const header = boxes.find(item => item.type === 'mvhd');
  if (!header || header.end - header.start < 20) return null;
  const version = view.getUint8(header.start);
  if (version > 1 || (version === 1 && header.end - header.start < 32)) return null;
  const timescale = view.getUint32(header.start + (version === 1 ? 20 : 12));
  const movieDuration = version === 1 ? Number(view.getBigUint64(header.start + 24))
    : view.getUint32(header.start + 16);
  if (!timescale) return null;

  let duration = 0;
  for (const track of boxes.filter(item => item.type === 'trak')) {
    const trackBoxes = children(track);
    const trackHeader = trackBoxes.find(item => item.type === 'tkhd');
    const edits = children(trackBoxes.find(item => item.type === 'edts'));
    const list = edits.find(item => item.type === 'elst');
    if (!trackHeader || trackHeader.end - trackHeader.start < 24 || !list || list.end - list.start < 8) return null;
    const trackVersion = view.getUint8(trackHeader.start);
    if (trackVersion > 1 || (trackVersion === 1 && trackHeader.end - trackHeader.start < 36)) return null;
    const trackDuration = trackVersion === 1 ? Number(view.getBigUint64(trackHeader.start + 28))
      : view.getUint32(trackHeader.start + 20);
    const listVersion = view.getUint8(list.start);
    const width = listVersion === 1 ? 20 : 12;
    const count = view.getUint32(list.start + 4);
    if (listVersion > 1 || count === 0 || list.start + 8 + width * count !== list.end) return null;
    let trackEdits = 0;
    let hasMedia = false;
    for (let pos = list.start + 8; pos < list.end; pos += width) {
      const length = listVersion === 1 ? Number(view.getBigUint64(pos)) : view.getUint32(pos);
      const mediaTime = listVersion === 1 ? Number(view.getBigInt64(pos + 8)) : view.getInt32(pos + 4);
      if (length <= 0 || mediaTime < -1 || view.getInt32(pos + width - 4) !== 0x00010000) return null;
      trackEdits += length;
      if (mediaTime >= 0) hasMedia = true;
    }
    if (!hasMedia || !Number.isSafeInteger(trackEdits) || trackDuration !== trackEdits) return null;
    duration = Math.max(duration, trackEdits);
  }
  return duration > 0 && duration === movieDuration ? duration / timescale : null;
}

function movieIndex(bytes, mdat) {
  const output = Uint8Array.from(bytes);
  const view = new DataView(output.buffer);
  let tables = 0;
  function walk(start, end, depth) {
    if (depth > 8) return false;
    for (let pos = start; pos < end;) {
      const b = box(output, pos, end - pos);
      if (!b || unsupported.has(b.type)) return false;
      const body = pos + b.header, next = pos + b.size;
      if (containers.has(b.type)) {
        if (!walk(body, next, depth + 1)) return false;
      } else if (b.type === 'stco' || b.type === 'co64') {
        const width = b.type === 'co64' ? 8 : 4;
        if (body + 8 > next || view.getUint32(body) !== 0) return false;
        const count = view.getUint32(body + 4);
        if (body + 8 + count * width !== next) return false;
        for (let p = body + 8; p < next; p += width) {
          const old = width === 8 ? Number(view.getBigUint64(p)) : view.getUint32(p);
          if (old < mdat.start + mdat.header || old >= mdat.start + mdat.size) return false;
          const updated = old + output.length;
          if (width === 8) view.setBigUint64(p, BigInt(updated));
          else if (updated <= 0xffffffff) view.setUint32(p, updated);
          else return false;
        }
        if (count) tables++;
      } else if (b.type === 'meta') {
        // QuickTime metadata may start with a child box; ISO metadata has version/flags first.
        let child = body;
        if (child + 4 <= next && view.getUint32(child) === 0) child += 4;
        for (; child < next;) {
          const item = box(output, child, next-child);
          if (!item || !['hdlr','keys','ilst','free'].includes(item.type)) return false;
          child += item.size;
        }
      }
      pos = next;
    }
    return true;
  }
  return walk(0, output.length, 0) && tables ? output : null;
}

export async function fastStartLayout(size, read) {
  let mdat, movie, count = 0;
  for (let start = 0; start < size;) {
    if (++count > 32) return null;
    const bytes = await read(start, Math.min(16, size - start));
    const b = box(bytes, 0, size - start);
    if (!b || !ordinaryTopLevel.has(b.type)) return null;
    if (b.type === 'mdat') {
      if (mdat) return null;
      mdat = {...b, start};
    }
    if (b.type === 'moov') {
      if (!mdat || movie || b.size > maxIndexBytes || new DataView(bytes.buffer, bytes.byteOffset).getUint32(0) === 0) return null;
      movie = {...b, start};
    }
    start += b.size;
  }
  if (!movie) return null;
  const bytes = await read(movie.start, movie.size);
  if (bytes.length !== movie.size) throw Error('Incomplete MP4 index');
  const index = movieIndex(bytes, mdat);
  return index ? {insert:mdat.start, original:movie.start, index} : null;
}

// Map a browser byte range to source spans or a slice of the relocated index.
export function mediaSpans(layout, size, offset, length) {
  if (!layout) return [{offset, length}];
  const {insert, original, index} = layout;
  const sections = [
    {offset:0, length:insert},
    {offset:0, length:index.length, index},
    {offset:insert, length:original-insert},
    {offset:original+index.length, length:size-original-index.length}
  ];
  const result = [];
  let pos = 0;
  for (const section of sections) {
    const start = Math.max(pos, offset), end = Math.min(pos+section.length, offset+length);
    if (end > start) result.push({...section, offset:section.offset+start-pos, length:end-start});
    pos += section.length;
  }
  return result;
}
