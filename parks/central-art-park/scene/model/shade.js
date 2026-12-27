// One byte per vertex. The independently addressed ranges keep the editable
// geometry usable while a new bake is pending.
export function readShade(bytes) {
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const records = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)));
  return part => {
    const entry = records[part.name + '/' + part.material];
    if (!entry || entry[1] !== part.color.length) return null;
    const start = 4 + length + entry[0];
    return bytes.subarray(start, start + entry[1]);
  };
}
