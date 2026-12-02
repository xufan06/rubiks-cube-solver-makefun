// Entry: a two-phase Rubik's Cube solver that spends a fixed node budget per cube improving
// on a guaranteed first solution, across the cube's three axis orientations and from both
// ends (the cube and its inverse). All budgets are node counts, never the clock, and the view
// order is fixed, so two runs write byte-identical outputs.
//
// Layout: cube.mjs / solver.mjs are the kit baseline's cube model and two-phase tables
// (cubejs 1.3.2, MIT, see NOTICE); improve.mjs is this entry's capped phase-1 sweep on those
// tables; rot.mjs and inv.mjs are this entry's orientation and inverse helpers.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './solver.mjs';
import { solveImproved } from './improve.mjs';
import { VIEWS, rotateFacelets, parseView, unmapMoves } from './rot.mjs';
import { inverseCube, invertSeq } from './inv.mjs';

// Search budget per view (one orientation, one direction), in nodes. Six views per cube.
// Sized so the whole set finishes well inside the 60 s wall on one CPU, with the table
// build (~1 s) included; the budget is work, not time, so the result is reproducible.
const NODES_PER_VIEW = 3000000;
const P1CAP = 13;

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();

function solveCube(facelets) {
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) return [];
  // Guaranteed fallback: the baseline's first solution (at most 22 moves).
  let best = solve(cube, { maxLength: 22, first: true }).moves ?? [];
  for (const view of VIEWS) {
    const rc = Cube.fromFacelets(parseView(rotateFacelets(facelets, view)));
    if (rc === null) continue;
    // The incumbent expressed in this view's frame (faceMap sends view faces to ours).
    const invFace = new Array(6);
    for (let f = 0; f < 6; f++) invFace[view.faceMap[f]] = f;
    const toView = (seq) => seq.map((m) => invFace[(m / 3) | 0] * 3 + (m % 3));
    // Forward direction.
    let r = solveImproved(rc, { nodes: NODES_PER_VIEW, best: toView(best), p1cap: P1CAP });
    if (r.moves && r.moves.length < best.length) best = unmapMoves(r.moves, view);
    // Inverse direction.
    const rcInv = inverseCube(rc);
    r = solveImproved(rcInv, { nodes: NODES_PER_VIEW, best: invertSeq(toView(best)), p1cap: P1CAP });
    if (r.moves) {
      const cand = unmapMoves(invertSeq(r.moves), view);
      if (cand.length < best.length) best = cand;
    }
  }
  return best;
}

for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const moves = solveCube(facelets);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
