import { smooth, spline } from './mesh.js';

// Closed outlines inferred from the different approaches to the sand area.
// Keep the walking surfaces and the board edges on the same curves.
function outline(center, controls, segments) {
  const path = spline(controls, segments, true);
  const contains = (x, y) => {
    let inside = false;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      if ((a[1] > y) !== (b[1] > y) && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])) inside = !inside;
    }
    return inside;
  };
  return { center, controls, path, contains };
}

export const deck = outline([-2.3, -6.44], [
  [6.05, -6.93], [5.67, -5.04], [4.52, -3.53], [3.24, -2.67],
  [2.04, -2.56], [0.56, -2.94], [-0.76, -3.02], [-1.97, -2.36],
  [-3.55, -1.63], [-4.94, -0.73], [-6.33, 0.29], [-7.81, 0.14],
  [-9.11, -1.05], [-9.54, -2.45], [-8.96, -4.44], [-7.78, -6.04],
  [-6.93, -7.12], [-6.13, -8.44], [-5.87, -10.22], [-4.82, -11.61],
  [-3.52, -12.19], [-1.23, -12.36], [0.67, -12.49], [2.73, -12.06],
  [4.79, -10.19], [5.86, -9.11],
], 320);

export const upper = outline([-4.77, -5.61], [
  [-2.95, -10.51], [-2.17, -9.8], [-1.45, -8.16], [-0.85, -6.72],
  [-1.44, -5.38], [-2.34, -4.04], [-3.7, -3.01], [-4.93, -2.21],
  [-6.45, -1.54], [-7.52, -1.52], [-8.3, -2.34], [-8.22, -3.94],
  [-7.27, -5.55], [-5.64, -7.18], [-4.92, -9.12], [-4.12, -10.3],
], 144);

export const lower = outline([0.59, -7.43], [
  [4.34, -7.11], [3.5, -5.39], [2.4, -4.51], [1.44, -4.43],
  [0.47, -4.6], [-0.64, -5.28], [-1.48, -5.76], [-2.14, -7.25],
  [-3.03, -8.82], [-2.74, -10.37], [-1.35, -10.96], [0.39, -11.04],
  [1.48, -10.85], [2.71, -9.72], [3.95, -8.42],
], 144);

export const deckHeight = (x, y) => .044 + .334 * smooth(.68, 3.04, Math.abs(x + 3.55 - .28 * (y + 3)));

export function boardwalkHeight(x, y) {
  if (x < -9.65 || x > 6.25 || y < -12.67 || y > .57 || !deck.contains(x, y)) return 0;
  if (upper.contains(x, y)) return .715;
  if (lower.contains(x, y)) return .421;
  return deckHeight(x, y);
}
