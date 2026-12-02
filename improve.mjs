// The entry's own search driver, on the two-phase tables in solver.mjs (cubejs's coordinates,
// move tables and pruning tables). Like the baseline's solve() it sweeps the phase-1 length d1
// upward and completes each phase-1 endpoint with an IDA* phase 2, keeping the shortest total;
// unlike the baseline it caps d1 (the shortest solutions of these shallow scrambles almost
// always have a short phase 1, and the uncapped sweep burns its budget at d1 14+) and it keeps
// going after the first solution until the node budget is spent. Work is counted in nodes,
// never the clock: a fixed node budget always produces the same answer.
import { T, COORD, NEXT1, NEXT2, IN_MOVES2, PARITY_MOVE, N_SLICE1, N_SLICE2, cornerParity, initTables } from './solver.mjs';

export function solveImproved(cube, { nodes = 1000000, best = null, p1cap = 13 } = {}) {
  initTables();
  const flip0 = COORD.flip.get(cube);
  const twist0 = COORD.twist.get(cube);
  const frtobr0 = COORD.FRtoBR.get(cube);
  const slice0 = (frtobr0 / 24) | 0;
  const parity0 = cornerParity(cube);
  const urftodlf0 = COORD.URFtoDLF.get(cube);
  const urtoul0 = COORD.URtoUL.get(cube);
  const ubtodf0 = COORD.UBtoDF.get(cube);

  const path = new Int8Array(64);
  let bestMoves = best ? best.slice() : null;
  let bestLen = best ? best.length : 23;
  let spent = 0;
  let stop = false;

  const dist1 = (flip, twist, slice) => Math.max(T.sliceFlip[N_SLICE1 * flip + slice], T.sliceTwist[N_SLICE1 * twist + slice]);
  const dist2 = (urtodf, urftodlf, frtobr, parity) =>
    Math.max(T.sliceURtoDFParity[(N_SLICE2 * urtodf + frtobr) * 2 + parity], T.sliceURFtoDLFParity[(N_SLICE2 * urftodlf + frtobr) * 2 + parity]);

  function phase2(depth, togo, urtodf, urftodlf, frtobr, parity, last) {
    if (++spent > nodes) {
      stop = true;
      return false;
    }
    if (togo === 0) return dist2(urtodf, urftodlf, frtobr, parity) === 0;
    if (dist2(urtodf, urftodlf, frtobr, parity) > togo) return false;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (phase2(depth + 1, togo - 1, T.URtoDF[urtodf * 18 + m], T.URFtoDLF[urftodlf * 18 + m], T.FRtoBR[frtobr * 18 + m], PARITY_MOVE[parity][m], (m / 3) | 0)) return true;
      if (stop) return false;
    }
    return false;
  }

  function startPhase2(d1, urftodlf, frtobr, parity, urtoul, ubtodf, last) {
    const urtodf = T.merge[urtoul * 336 + ubtodf];
    const d2min = dist2(urtodf, urftodlf, frtobr, parity);
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, urtodf, urftodlf, frtobr, parity, last)) {
        bestMoves = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2;
        return;
      }
      if (stop) return;
    }
  }

  function phase1(depth, togo, flip, twist, slice, urftodlf, frtobr, parity, urtoul, ubtodf, last) {
    if (++spent > nodes) {
      stop = true;
      return;
    }
    if (togo === 0) {
      if (dist1(flip, twist, slice) === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) startPhase2(depth, urftodlf, frtobr, parity, urtoul, ubtodf, last);
      return;
    }
    if (dist1(flip, twist, slice) > togo) return;
    const next = NEXT1[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(
        depth + 1,
        togo - 1,
        T.flip[flip * 18 + m],
        T.twist[twist * 18 + m],
        (T.FRtoBR[slice * 24 * 18 + m] / 24) | 0,
        T.URFtoDLF[urftodlf * 18 + m],
        T.FRtoBR[frtobr * 18 + m],
        PARITY_MOVE[parity][m],
        T.URtoUL[urtoul * 18 + m],
        T.UBtoDF[ubtodf * 18 + m],
        (m / 3) | 0,
      );
      if (stop) return;
    }
  }

  const cap = Math.min(p1cap, bestLen - 1);
  for (let d1 = 0; d1 <= cap && !stop; d1++) {
    phase1(0, d1, flip0, twist0, slice0, urftodlf0, frtobr0, parity0, urtoul0, ubtodf0, 6);
  }
  return { moves: bestMoves, nodes: spent };
}
