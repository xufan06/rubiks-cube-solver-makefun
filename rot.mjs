// Whole-cube rotations of the facelet string, for solving a cube in several orientations.
// Each facelet gets a 3D position and outward normal from the net in cube.mjs's header
// (x = R, y = U, z = F); a rotation is a signed permutation matrix with determinant +1 and
// carries every sticker to the facelet with the rotated position and normal. A solution found
// for the rotated cube maps back by sending each move's face normal through the inverse
// rotation (the power is unchanged). Deterministic: fixed matrices, fixed order.
import { FACES } from './cube.mjs';

const NORMAL = [
  [0, 1, 0], // U
  [1, 0, 0], // R
  [0, 0, 1], // F
  [0, -1, 0], // D
  [-1, 0, 0], // L
  [0, 0, -1], // B
];

function faceletPos(face, r, c) {
  switch (face) {
    case 0: return [c - 1, 1, r - 1]; // U: top row at B, bottom row at F
    case 1: return [1, 1 - r, 1 - c]; // R: left column at F
    case 2: return [c - 1, 1 - r, 1]; // F
    case 3: return [c - 1, -1, 1 - r]; // D: top row at F
    case 4: return [-1, 1 - r, c - 1]; // L: right column at F
    default: return [1 - c, 1 - r, -1]; // B: left column at R
  }
}

const POS = []; // index -> [x,y,z]
const NOR = []; // index -> normal
const LOOKUP = new Map(); // "px,py,pz,nx,ny,nz" -> index
for (let f = 0; f < 6; f++) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const idx = 9 * f + 3 * r + c;
      POS[idx] = faceletPos(f, r, c);
      NOR[idx] = NORMAL[f];
      LOOKUP.set([...POS[idx], ...NOR[idx]].join(','), idx);
    }
  }
}

function applyMat(M, v) {
  return [
    M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
    M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
    M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2],
  ];
}

/** All 24 rotation matrices: images of the basis vectors, det +1. */
function allRotations() {
  const out = [];
  const perms = [
    [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
  ];
  const permSign = (p) => {
    let inv = 0;
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (p[i] > p[j]) inv++;
    return inv % 2 === 0 ? 1 : -1;
  };
  for (const p of perms) {
    for (let s = 0; s < 8; s++) {
      const signs = [s & 1 ? -1 : 1, s & 2 ? -1 : 1, s & 4 ? -1 : 1];
      if (permSign(p) * signs[0] * signs[1] * signs[2] !== 1) continue;
      // M . e_i = signs[i] * e_{p[i]}  =>  M[p[i]][i] = signs[i]
      const M = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ];
      for (let i = 0; i < 3; i++) M[p[i]][i] = signs[i];
      out.push(M);
    }
  }
  return out;
}

function buildView(M) {
  const perm = new Array(54); // perm[newIdx] = oldIdx
  for (let idx = 0; idx < 54; idx++) {
    const p = applyMat(M, POS[idx]);
    const n = applyMat(M, NOR[idx]);
    perm[LOOKUP.get([...p, ...n].join(','))] = idx;
  }
  // move face map: a turn of face f' in the rotated frame is a turn of face f in the
  // original frame, where normal(f) = M^-1 . normal(f'); M is orthogonal, M^-1 = M^T.
  const Mt = [
    [M[0][0], M[1][0], M[2][0]],
    [M[0][1], M[1][1], M[2][1]],
    [M[0][2], M[1][2], M[2][2]],
  ];
  const faceMap = new Array(6);
  for (let f2 = 0; f2 < 6; f2++) {
    const n = applyMat(Mt, NORMAL[f2]);
    faceMap[f2] = NORMAL.findIndex((v) => v[0] === n[0] && v[1] === n[1] && v[2] === n[2]);
  }
  return { perm, faceMap };
}

/** The three orientations that put each axis pair on U/D: identity, U->R, U->F. */
export const VIEWS = (() => {
  const views = [];
  const seen = new Set();
  for (const M of allRotations()) {
    const u = applyMat(M, [0, 1, 0]).join(',');
    if (seen.has(u)) continue;
    seen.add(u);
    views.push(buildView(M));
    if (views.length === 3) break;
  }
  return views;
})();

/** Rotate a facelet string by a view. */
export function rotateFacelets(s, view) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[i] = s[view.perm[i]];
  return out.join('');
}

/** Parse a (possibly centre-permuted) facelet string: relabel colours by the centres present. */
export function parseView(s) {
  const map = {};
  for (let f = 0; f < 6; f++) map[s[9 * f + 4]] = FACES[f];
  return s.replace(/[URFDLB]/g, (ch) => map[ch]);
}

/** Map a solution's move numbers from the rotated frame back to the original frame. */
export function unmapMoves(moves, view) {
  return moves.map((m) => view.faceMap[(m / 3) | 0] * 3 + (m % 3));
}
