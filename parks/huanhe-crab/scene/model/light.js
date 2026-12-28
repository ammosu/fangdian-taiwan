// Baked night light: three bytes per vertex, stored as the square root of the
// light level so that dim corners keep their gradation.
export function readLight(bytes) {
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true), start = 4 + length;
  const { peak, records } = JSON.parse(new TextDecoder().decode(bytes.subarray(4, start)));
  return {
    peak,
    of(part) {
      const entry = records[part.name + '/' + part.material];
      if (!entry || entry[1] !== part.color.length) return null;
      return bytes.subarray(start + entry[0], start + entry[0] + 3 * entry[1]);
    },
  };
}
