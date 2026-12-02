// The inverse cube and inverse move sequences, for solving a cube from the other end:
// a solution of the inverse cube, reversed and with each move inverted, solves the cube.
import { Cube } from './cube.mjs';

export function inverseCube(c) {
  const inv = new Cube();
  const invCp = new Array(8);
  const invEp = new Array(12);
  for (let i = 0; i < 8; i++) invCp[c.cp[i]] = i;
  for (let i = 0; i < 12; i++) invEp[c.ep[i]] = i;
  for (let to = 0; to < 8; to++) {
    inv.cp[to] = invCp[to];
    inv.co[to] = (3 - c.co[invCp[to]]) % 3;
  }
  for (let to = 0; to < 12; to++) {
    inv.ep[to] = invEp[to];
    inv.eo[to] = c.eo[invEp[to]];
  }
  return inv;
}

const invMove = (m) => ((m / 3) | 0) * 3 + [2, 1, 0][m % 3];

export function invertSeq(seq) {
  return seq.slice().reverse().map(invMove);
}
