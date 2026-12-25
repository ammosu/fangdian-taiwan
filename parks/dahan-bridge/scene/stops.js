// The equipment tour comes from ../park.json: camera position and target in metres (x along the bridge, y across it, z up).
import park from '../park.json';
export default park.equipment.map(({ id, name, note, view }) => ({ id, name, note, ...view }));
