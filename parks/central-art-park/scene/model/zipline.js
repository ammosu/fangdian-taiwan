import { add, sub, unit, lerp, spline } from './mesh.js';
import { zipHeight } from './ground.js';
import { bucket } from './swings.js';

const ends = [[-15.42, 8.27, 3.105], [-15.71, 26.6, 4.62]];
const leg = 1.177, bay = 2.69;

function frames(g) {
  g.part('Zipline frames');
  for (const [x, y, z] of ends) {
    g.rod('graphite', [x - 2.83, y, z], [x + 2.83, y, z], .071, 12);
    for (const dx of [-bay, 0, bay]) {
      const top = [x + dx, y, z];
      for (const side of [-1, 1]) {
        const base = [x + dx, y + leg * side, zipHeight(y + leg * side) - .064];
        const elbow = lerp(top, base, .088);
        g.shaft('blue', base, elbow, .064, 12);
        g.rod('graphite', add(elbow, [0, 0, -.028]), top, .069, 12);
        const axis = unit(sub(elbow, base));
        g.hoop('steel', lerp(base, elbow, .99), axis, .067, .006, 12, 5);
        g.barrier(base, lerp(base, top, .739), .077);
      }
      g.rod('graphite', add(top, [-.083, 0, 0]), add(top, [.083, 0, 0]), .098, 12);
      g.rod('steel', add(top, [-.096, 0, 0]), add(top, [.096, 0, 0]), .063, 10);
    }
  }
}

function cables(g) {
  g.part('Zipline cables');
  for (const side of [-1, 1]) {
    const onCable = t => {
      const [x, y, z] = lerp(ends[0], ends[1], t);
      return [x + side * bay / 2, y, z - .248 * 4 * t * (1 - t)];
    };
    g.tube('iron', Array.from({ length: 26 }, (_, i) => onCable(i / 25)), .01, 6);
    for (const t of [0, 1]) {
      const end = onCable(t);
      g.hoop('steel', end, [1, 0, 0], .079, .024, 12, 6);
      g.rod('iron', end, onCable(t ? .985 : .015), .035, 8);
    }
    const anchor = onCable(.967);
    g.box('steel', anchor, [.114, .33, .098]);
    for (const i of [-1, 1]) {
      const q = add(anchor, [0, .104 * i, .027]);
      g.rod('graphite', add(q, [-.07, 0, 0]), add(q, [.07, 0, 0]), .076, 10);
    }
    if (side < 0) {
      const p = add(anchor, [0, 0, -2.898]);
      const rope = [anchor, add(anchor, [.012, 0, -.561]), add(p, [.048, .013, .72]), p];
      g.tube('rope', spline(rope, 18), .018, 7);
      g.rod('rubber', add(p, [0, 0, -.048]), p, .163, 20);
      g.obstacle(p, .184);
    } else {
      const p = add(anchor, [0, 0, -2.179]);
      const at = (x, y, z) => add(p, [x, -y, z]);
      for (const s of [-1, 1]) {
        const a = at(s * .239, .063, .20), b = at(s * .117, 0, 1.685);
        g.rod('steel', a, b, .013, 7);
        g.rod('steel', b, anchor, .012, 7);
        g.rod('rope', a, lerp(a, b, .39), .02, 6);
      }
      bucket(g, at);
      g.obstacle(p, .32);
    }
  }
}

// The yellow tape was visible during filming. Its presence in this model
// does not describe current access or the text of any temporary notices.
function tape(g) {
  g.part('Tape at time of filming');
  const [x, y, z] = ends[1];
  for (const sign of [-1, 1]) {
    const tie = i => {
      const top = [x + i * bay, y, z], base = [x + i * bay, y + sign * leg, zipHeight(y + sign * leg) - .064];
      return lerp(top, base, .54 - .053 * i - .029 * sign);
    };
    for (const i of [-1, 0]) {
      const a = tie(i), b = tie(i + 1);
      g.grid('yellow', 15, 1, (t, v) => add(lerp(a, b, t), [0, .035 * Math.sin(7 * t), v * .047 - .137 * Math.sin(Math.PI * t)]));
      g.barrier(a, b, .059);
    }
    for (const i of [-1, 0, 1]) {
      const p = tie(i);
      g.hoop('yellow', p, [0, 0, 1], .077, .016, 11, 5);
      g.grid('yellow', 8, 1, (t, v) => add(p, [.071 * Math.sin(7 * t) + v * .044, sign * (.054 + t * .047), -.327 * t]));
    }
  }
  g.box('sign', [x, y - .722, z - 2.012], [.223, .022, .252]);
}

export function addZipline(g) {
  frames(g);
  cables(g);
  tape(g);
}
