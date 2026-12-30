// Opens the file and feeds it to the reader a piece at a time: a health export can be very large.
import { fitWorkouts } from '../engine/fit';
import { takeWorkouts, tcxWorkouts, type Imported } from '../engine/watch';

/** Finds export.xml inside the zip without unpacking anything else. */
async function fromZip(file: Blob): Promise<ReadableStream<Uint8Array>> {
  const tail = await file.slice(Math.max(0, file.size - 66_000)).arrayBuffer();
  const view = new DataView(tail);
  let end = tail.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('That zip file could not be read.');
  const size = view.getUint32(end + 12, true);
  const offset = view.getUint32(end + 16, true);
  if (offset === 0xffffffff) throw new Error('That export is too large to read here.');
  const dir = await file.slice(offset, offset + size).arrayBuffer();
  const d = new DataView(dir);
  for (let at = 0; at + 46 <= dir.byteLength; ) {
    const nameLength = d.getUint16(at + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(dir, at + 46, nameLength));
    if (/(^|\/)export\.xml$/.test(name)) {
      const method = d.getUint16(at + 10, true);
      const packed = d.getUint32(at + 20, true);
      const local = d.getUint32(at + 42, true);
      const header = new DataView(await file.slice(local, local + 30).arrayBuffer());
      const data = local + 30 + header.getUint16(26, true) + header.getUint16(28, true);
      const body = file.slice(data, data + packed).stream();
      return method === 0 ? body : body.pipeThrough(new DecompressionStream('deflate-raw'));
    }
    at += 46 + nameLength + d.getUint16(at + 30, true) + d.getUint16(at + 32, true);
  }
  throw new Error('No export.xml was found in that zip. Use the file made by the Health app.');
}

export async function readWatchFile(file: File): Promise<Imported[]> {
  if (/\.fit$/i.test(file.name)) return fitWorkouts(await file.arrayBuffer());
  if (/\.tcx$/i.test(file.name)) return tcxWorkouts(await file.text());
  if (!/\.(zip|xml)$/i.test(file.name)) throw new Error('Choose an Apple Health export (zip or xml), a FIT file or a TCX file.');
  const stream = /\.zip$/i.test(file.name) ? await fromZip(file) : file.stream();
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const found: Imported[] = [];
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    rest = takeWorkouts(rest + decoder.decode(value, { stream: true }), found);
  }
  return found;
}
