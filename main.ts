import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FACES = 'URFDLB';
const MOVE_NAMES = [
  'U', 'U2', "U'", 'R', 'R2', "R'", 'F', 'F2', "F'",
  'D', 'D2', "D'", 'L', 'L2', "L'", 'B', 'B2', "B'",
];

// Facelet indices (0..53) for corners and edges
const f = (face: string, n: number) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [f('U', 9), f('R', 1), f('F', 3)], [f('U', 7), f('F', 1), f('L', 3)],
  [f('U', 1), f('L', 1), f('B', 3)], [f('U', 3), f('B', 1), f('R', 3)],
  [f('D', 3), f('F', 9), f('R', 7)], [f('D', 1), f('L', 9), f('F', 7)],
  [f('D', 7), f('B', 9), f('L', 7)], [f('D', 9), f('R', 9), f('B', 7)],
];
const EDGE_FACELET = [
  [f('U', 6), f('R', 2)], [f('U', 8), f('F', 2)], [f('U', 4), f('L', 2)], [f('U', 2), f('B', 2)],
  [f('D', 6), f('R', 8)], [f('D', 2), f('F', 8)], [f('D', 4), f('L', 8)], [f('D', 8), f('B', 8)],
  [f('F', 6), f('R', 4)], [f('F', 4), f('L', 6)], [f('B', 6), f('L', 4)], [f('B', 4), f('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

interface Cubie {
  cp: Uint8Array;
  co: Uint8Array;
  ep: Uint8Array;
  eo: Uint8Array;
}

const BASIC: Cubie[] = [
  { cp: new Uint8Array([3, 0, 1, 2, 4, 5, 6, 7]), co: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0]), ep: new Uint8Array([3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11]), eo: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]) },
  { cp: new Uint8Array([4, 1, 2, 0, 7, 5, 6, 3]), co: new Uint8Array([2, 0, 0, 1, 1, 0, 0, 2]), ep: new Uint8Array([8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0]), eo: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]) },
  { cp: new Uint8Array([1, 5, 2, 3, 0, 4, 6, 7]), co: new Uint8Array([1, 2, 0, 0, 2, 1, 0, 0]), ep: new Uint8Array([0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11]), eo: new Uint8Array([0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0]) },
  { cp: new Uint8Array([0, 1, 2, 3, 5, 6, 7, 4]), co: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0]), ep: new Uint8Array([0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11]), eo: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]) },
  { cp: new Uint8Array([0, 2, 6, 3, 4, 1, 5, 7]), co: new Uint8Array([0, 1, 2, 0, 0, 2, 1, 0]), ep: new Uint8Array([0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11]), eo: new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]) },
  { cp: new Uint8Array([0, 1, 3, 7, 4, 5, 2, 6]), co: new Uint8Array([0, 0, 1, 2, 0, 0, 2, 1]), ep: new Uint8Array([0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7]), eo: new Uint8Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1]) },
];

function cloneCubie(c: Cubie): Cubie {
  return { cp: c.cp.slice(), co: c.co.slice(), ep: c.ep.slice(), eo: c.eo.slice() };
}

function mulCubie(a: Cubie, b: Cubie): Cubie {
  const cp = new Uint8Array(8), co = new Uint8Array(8);
  const ep = new Uint8Array(12), eo = new Uint8Array(12);
  for (let i = 0; i < 8; i++) {
    cp[i] = a.cp[b.cp[i]];
    co[i] = (a.co[b.cp[i]] + b.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[i] = a.ep[b.ep[i]];
    eo[i] = (a.eo[b.ep[i]] + b.eo[i]) & 1;
  }
  return { cp, co, ep, eo };
}

function invCubie(a: Cubie): Cubie {
  const cp = new Uint8Array(8), co = new Uint8Array(8);
  const ep = new Uint8Array(12), eo = new Uint8Array(12);
  for (let i = 0; i < 8; i++) {
    cp[a.cp[i]] = i;
    co[a.cp[i]] = (3 - a.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[a.ep[i]] = i;
    eo[a.ep[i]] = a.eo[i];
  }
  return { cp, co, ep, eo };
}

// Precompute all 18 moves as Cubies
const MOVES: Cubie[] = [];
for (let face = 0; face < 6; face++) {
  const m1 = BASIC[face];
  const m2 = mulCubie(m1, m1);
  const m3 = mulCubie(m2, m1);
  MOVES.push(m1, m2, m3);
}

function fromFacelets(s: string): Cubie {
  const cp = new Uint8Array(8), co = new Uint8Array(8);
  const ep = new Uint8Array(12), eo = new Uint8Array(12);
  for (let i = 0; i < 8; i++) {
    const [f0, f1, f2] = CORNER_FACELET[i];
    const c0 = s[f0], c1 = s[f1], c2 = s[f2];
    const ori = (c0 === 'U' || c0 === 'D') ? 0 : (c1 === 'U' || c1 === 'D') ? 1 : 2;
    const col1 = ori === 0 ? c1 : ori === 1 ? c2 : c0;
    const col2 = ori === 0 ? c2 : ori === 1 ? c0 : c1;
    const col0 = ori === 0 ? c0 : ori === 1 ? c1 : c2;
    const key = col0 + col1 + col2;
    cp[i] = CORNER_COLOR.indexOf(key);
    co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const [f0, f1] = EDGE_FACELET[i];
    const k0 = s[f0] + s[f1];
    let idx = EDGE_COLOR.indexOf(k0);
    if (idx >= 0) { ep[i] = idx; eo[i] = 0; }
    else { ep[i] = EDGE_COLOR.indexOf(s[f1] + s[f0]); eo[i] = 1; }
  }
  return { cp, co, ep, eo };
}

// 120-degree rotation around URF-DBL: (x, y, z) -> (y, z, x), mapping U->R->F->U and D->L->B->D
// Build facelet permutation using 3D coordinates of each facelet
const FACE_BASIS: [number[], number[], number[]][] = [
  [[0, 1, 0], [1, 0, 0], [0, 0, 1]],   // U: n=+y, right=+x, down=+z
  [[1, 0, 0], [0, 0, -1], [0, -1, 0]], // R: n=+x, right=-z, down=-y
  [[0, 0, 1], [1, 0, 0], [0, -1, 0]],  // F: n=+z, right=+x, down=-y
  [[0, -1, 0], [1, 0, 0], [0, 0, -1]], // D: n=-y, right=+x, down=-z
  [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], // L: n=-x, right=+z, down=-y
  [[0, 0, -1], [-1, 0, 0], [0, -1, 0]],// B: n=-z, right=-x, down=-y
];

const ROT120_FACE_MAP = [1, 2, 0, 4, 5, 3]; // U->R, R->F, F->U, D->L, L->B, B->D
const ROT120_INV_FACE = [2, 0, 1, 5, 3, 4]; // R->U, F->R, U->F, L->D, B->L, D->B

const ROT120_FACELET = new Uint8Array(54);
{
  const keyToIdx = new Map<string, number>();
  const coords: [number[], number[]][] = [];
  for (let fi = 0; fi < 6; fi++) {
    const [n, r, d] = FACE_BASIS[fi];
    for (let row = -1; row <= 1; row++) {
      for (let col = -1; col <= 1; col++) {
        const idx = fi * 9 + (row + 1) * 3 + (col + 1);
        const p = [
          n[0] * 2 + r[0] * col + d[0] * row,
          n[1] * 2 + r[1] * col + d[1] * row,
          n[2] * 2 + r[2] * col + d[2] * row,
        ];
        coords[idx] = [n, p];
        keyToIdx.set(`${n[0]},${n[1]},${n[2]}|${p[0]},${p[1]},${p[2]}`, idx);
      }
    }
  }
  for (let i = 0; i < 54; i++) {
    const [n, p] = coords[i];
    const rn = [n[1], n[2], n[0]];
    const rp = [p[1], p[2], p[0]];
    ROT120_FACELET[i] = keyToIdx.get(`${rn[0]},${rn[1]},${rn[2]}|${rp[0]},${rp[1]},${rp[2]}`)!;
  }
}

function rotateFacelets120(s: string): string {
  const out = new Array<string>(54);
  for (let i = 0; i < 54; i++) {
    const dst = ROT120_FACELET[i];
    const ch = FACES[ROT120_FACE_MAP[FACES.indexOf(s[i])]];
    out[dst] = ch;
  }
  return out.join('');
}

// Combinatorics helpers
const Cnk: number[][] = Array.from({ length: 13 }, () => new Array(13).fill(0));
for (let n = 0; n <= 12; n++) {
  Cnk[n][0] = 1;
  for (let k = 1; k <= n; k++) Cnk[n][k] = Cnk[n - 1][k - 1] + Cnk[n - 1][k];
}

function getTwist(co: Uint8Array): number {
  let ret = 0;
  for (let i = 0; i < 7; i++) ret = ret * 3 + co[i];
  return ret;
}
function setTwist(co: Uint8Array, t: number): void {
  let parity = 0;
  for (let i = 6; i >= 0; i--) { const v = t % 3; co[i] = v; parity += v; t = (t / 3) | 0; }
  co[7] = (3 - (parity % 3)) % 3;
}

function getFlip(eo: Uint8Array): number {
  let ret = 0;
  for (let i = 0; i < 11; i++) ret = (ret << 1) | eo[i];
  return ret;
}
function setFlip(eo: Uint8Array, fl: number): void {
  let parity = 0;
  for (let i = 10; i >= 0; i--) { const v = fl & 1; eo[i] = v; parity ^= v; fl >>= 1; }
  eo[11] = parity;
}

// Slice coord: 0 when edges 8..11 are in positions 8..11
function getSlice(ep: Uint8Array): number {
  let a = 0, x = 0;
  for (let j = 11; j >= 0; j--) {
    if (ep[j] >= 8) {
      a += Cnk[11 - j][x + 1];
      x++;
    }
  }
  return a;
}
function setSlice(ep: Uint8Array, a: number): void {
  ep.fill(0);
  let x = 4;
  for (let j = 0; j < 12; j++) {
    if (a - Cnk[11 - j][x] >= 0) {
      ep[j] = 8;
      a -= Cnk[11 - j][x];
      x--;
    }
  }
}

function getPerm(arr: Uint8Array, start: number, len: number, offset: number): number {
  let idx = 0;
  for (let i = 0; i < len - 1; i++) {
    let cnt = 0;
    const vi = arr[start + i] - offset;
    for (let j = i + 1; j < len; j++) {
      if (arr[start + j] - offset < vi) cnt++;
    }
    idx = (idx + cnt) * (len - 1 - i);
  }
  return idx;
}
function setPerm(arr: Uint8Array, start: number, len: number, offset: number, idx: number): void {
  const used = new Uint8Array(len);
  const fact = [1, 1, 2, 6, 24, 120, 720, 5040];
  for (let i = 0; i < len; i++) {
    const fval = fact[len - 1 - i];
    const q = (idx / fval) | 0;
    idx %= fval;
    let c = 0;
    for (let v = 0; v < len; v++) {
      if (!used[v]) {
        if (c === q) { arr[start + i] = v + offset; used[v] = 1; break; }
        c++;
      }
    }
  }
}

// Phase 2 moves (indices in 0..17)
const P2_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IS_P2_MOVE = new Uint8Array(18);
for (const m of P2_MOVES) IS_P2_MOVE[m] = 1;

// Tables
const N_TWIST = 2187;
const N_FLIP = 2048;
const N_SLICE = 495;
const N_PERM8 = 40320;
const N_PERM4 = 24;

const twistMove = new Uint16Array(N_TWIST * 18);
const flipMove = new Uint16Array(N_FLIP * 18);
const sliceMove = new Uint16Array(N_SLICE * 18);
const cpMove = new Uint16Array(N_PERM8 * 10);
const udepMove = new Uint16Array(N_PERM8 * 10);
const spMove = new Uint8Array(N_PERM4 * 10);

const prunTwistSlice = new Uint8Array(N_TWIST * N_SLICE);
const prunFlipSlice = new Uint8Array(N_FLIP * N_SLICE);
const prunTwistFlip = new Uint8Array(N_TWIST * N_FLIP);
const prunCpSp = new Uint8Array(N_PERM8 * N_PERM4);
const prunUdepSp = new Uint8Array(N_PERM8 * N_PERM4);

function buildTables(): void {
  const c: Cubie = { cp: new Uint8Array(8), co: new Uint8Array(8), ep: new Uint8Array(12), eo: new Uint8Array(12) };
  for (let i = 0; i < N_TWIST; i++) {
    setTwist(c.co, i);
    for (let m = 0; m < 18; m++) {
      const bm = MOVES[m];
      const nco = new Uint8Array(8);
      for (let k = 0; k < 8; k++) nco[k] = (c.co[bm.cp[k]] + bm.co[k]) % 3;
      twistMove[i * 18 + m] = getTwist(nco);
    }
  }
  for (let i = 0; i < N_FLIP; i++) {
    setFlip(c.eo, i);
    for (let m = 0; m < 18; m++) {
      const bm = MOVES[m];
      const neo = new Uint8Array(12);
      for (let k = 0; k < 12; k++) neo[k] = (c.eo[bm.ep[k]] + bm.eo[k]) & 1;
      flipMove[i * 18 + m] = getFlip(neo);
    }
  }
  for (let i = 0; i < N_SLICE; i++) {
    setSlice(c.ep, i);
    for (let m = 0; m < 18; m++) {
      const bm = MOVES[m];
      const nep = new Uint8Array(12);
      for (let k = 0; k < 12; k++) nep[k] = c.ep[bm.ep[k]];
      sliceMove[i * 18 + m] = getSlice(nep);
    }
  }
  const tmp8 = new Uint8Array(8);
  for (let i = 0; i < N_PERM8; i++) {
    setPerm(c.cp, 0, 8, 0, i);
    for (let mi = 0; mi < 10; mi++) {
      const bm = MOVES[P2_MOVES[mi]];
      for (let k = 0; k < 8; k++) tmp8[k] = c.cp[bm.cp[k]];
      cpMove[i * 10 + mi] = getPerm(tmp8, 0, 8, 0);
      for (let k = 0; k < 8; k++) tmp8[k] = c.cp[bm.ep[k]];
      udepMove[i * 10 + mi] = getPerm(tmp8, 0, 8, 0);
    }
  }
  const tmp4 = new Uint8Array(4);
  for (let i = 0; i < N_PERM4; i++) {
    setPerm(c.ep, 8, 4, 8, i);
    for (let mi = 0; mi < 10; mi++) {
      const bm = MOVES[P2_MOVES[mi]];
      for (let k = 0; k < 4; k++) tmp4[k] = c.ep[bm.ep[8 + k]];
      spMove[i * 10 + mi] = getPerm(tmp4, 0, 4, 8);
    }
  }

  // BFS helper for 2D pruning tables
  const buildPrun = (
    table: Uint8Array, nA: number, nB: number,
    moveA: Uint16Array, moveB: Uint16Array | Uint8Array, nMoves: number
  ) => {
    table.fill(255);
    table[0] = 0;
    const total = nA * nB;
    const q = new Int32Array(total);
    let head = 0, tail = 1;
    q[0] = 0;
    while (head < tail) {
      const idx = q[head++];
      const d = table[idx] + 1;
      const a = (idx / nB) | 0;
      const b = idx - a * nB;
      const aOff = a * nMoves, bOff = b * nMoves;
      for (let m = 0; m < nMoves; m++) {
        const nIdx = moveA[aOff + m] * nB + moveB[bOff + m];
        if (table[nIdx] === 255) {
          table[nIdx] = d;
          q[tail++] = nIdx;
        }
      }
    }
  };

  buildPrun(prunTwistSlice, N_TWIST, N_SLICE, twistMove, sliceMove, 18);
  buildPrun(prunFlipSlice, N_FLIP, N_SLICE, flipMove, sliceMove, 18);
  buildPrun(prunTwistFlip, N_TWIST, N_FLIP, twistMove, flipMove, 18);
  buildPrun(prunCpSp, N_PERM8, N_PERM4, cpMove, spMove, 10);
  buildPrun(prunUdepSp, N_PERM8, N_PERM4, udepMove, spMove, 10);
}

// Allowed next moves given lastFace (0..5, or 6 for none)
const NEXT_P1: number[][] = Array.from({ length: 7 }, (_, last) => {
  const arr: number[] = [];
  for (let m = 0; m < 18; m++) {
    const face = (m / 3) | 0;
    if (face === last) continue;
    if (last < 6 && face < last && face % 3 === last % 3) continue;
    arr.push(m);
  }
  return arr;
});
const NEXT_P1_LAST: number[][] = NEXT_P1.map(arr => arr.filter(m => !IS_P2_MOVE[m]));
const NEXT_P2: number[][] = Array.from({ length: 7 }, (_, last) => {
  const arr: number[] = [];
  for (let mi = 0; mi < 10; mi++) {
    const face = (P2_MOVES[mi] / 3) | 0;
    if (face === last) continue;
    if (last < 6 && face < last && face % 3 === last % 3) continue;
    arr.push(mi);
  }
  return arr;
});

function isSolved(c: Cubie): boolean {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

interface View {
  cube: Cubie;
  axis: number; // 0, 1, 2
  inv: boolean;
  twist: number;
  flip: number;
  slice: number;
}

function solveCube(facelets: string, nodeBudget: number): number[] {
  const f0 = facelets;
  const f1 = rotateFacelets120(f0);
  const f2 = rotateFacelets120(f1);
  const c0 = fromFacelets(f0);
  if (isSolved(c0)) return [];

  const bases = [c0, fromFacelets(f1), fromFacelets(f2)];
  const views: View[] = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const inv of [false, true]) {
      const cube = inv ? invCubie(bases[axis]) : bases[axis];
      views.push({
        cube, axis, inv,
        twist: getTwist(cube.co),
        flip: getFlip(cube.eo),
        slice: getSlice(cube.ep),
      });
    }
  }

  let bestLen = 23;
  let bestMoves: number[] = [];
  let viewNodes = 0;
  let viewLimit = 0;
  let p2Nodes = 0;
  const P2_LIMIT = 15_000;
  const p1Stack = new Int32Array(25);
  const p2Stack = new Int32Array(25);
  const tmpCpA = new Uint8Array(8), tmpCpB = new Uint8Array(8);
  const tmpEpA = new Uint8Array(12), tmpEpB = new Uint8Array(12);
  let curView!: View;
  let curD1 = 0;

  function recordSolution(d1: number, d2: number): void {
    const seq: number[] = [];
    for (let i = 0; i < d1; i++) seq.push(p1Stack[i]);
    for (let i = 0; i < d2; i++) seq.push(P2_MOVES[p2Stack[i]]);
    let mapped = seq;
    if (curView.inv) {
      mapped = [];
      for (let i = seq.length - 1; i >= 0; i--) {
        const m = seq[i];
        mapped.push(((m / 3) | 0) * 3 + (2 - (m % 3)));
      }
    }
    for (let r = 0; r < curView.axis; r++) {
      for (let i = 0; i < mapped.length; i++) {
        const m = mapped[i];
        mapped[i] = ROT120_INV_FACE[(m / 3) | 0] * 3 + (m % 3);
      }
    }
    let check = cloneCubie(c0);
    for (const m of mapped) check = mulCubie(check, MOVES[m]);
    if (isSolved(check) && mapped.length < bestLen) {
      bestLen = mapped.length;
      bestMoves = mapped;
    }
  }

  function dfsP2(cp: number, udep: number, sp: number, rem: number, lastFace: number, depth: number): boolean {
    if (rem === 0) {
      if (cp === 0 && udep === 0 && sp === 0) {
        recordSolution(curD1, depth);
        return true;
      }
      return false;
    }
    if (++viewNodes > viewLimit || ++p2Nodes > P2_LIMIT) return false;
    const moves = NEXT_P2[lastFace];
    const cpOff = cp * 10, udepOff = udep * 10, spOff = sp * 10;
    const rem1 = rem - 1;
    for (let i = 0; i < moves.length; i++) {
      const mi = moves[i];
      const nCp = cpMove[cpOff + mi];
      const nSp = spMove[spOff + mi];
      if (prunCpSp[nCp * N_PERM4 + nSp] > rem1) continue;
      const nUdep = udepMove[udepOff + mi];
      if (prunUdepSp[nUdep * N_PERM4 + nSp] > rem1) continue;
      p2Stack[depth] = mi;
      if (dfsP2(nCp, nUdep, nSp, rem1, (P2_MOVES[mi] / 3) | 0, depth + 1)) return true;
      if (viewNodes > viewLimit || p2Nodes > P2_LIMIT) return false;
    }
    return false;
  }

  function enterP2(d1: number, lastFace: number): void {
    let cpA = tmpCpA, cpB = tmpCpB, epA = tmpEpA, epB = tmpEpB;
    cpA.set(curView.cube.cp);
    epA.set(curView.cube.ep);
    for (let i = 0; i < d1; i++) {
      const bm = MOVES[p1Stack[i]];
      const bcp = bm.cp, bep = bm.ep;
      for (let k = 0; k < 8; k++) cpB[k] = cpA[bcp[k]];
      for (let k = 0; k < 12; k++) epB[k] = epA[bep[k]];
      const tc = cpA; cpA = cpB; cpB = tc;
      const te = epA; epA = epB; epB = te;
    }
    const cp = getPerm(cpA, 0, 8, 0);
    const udep = getPerm(epA, 0, 8, 0);
    const sp = getPerm(epA, 8, 4, 8);
    const h2 = Math.max(prunCpSp[cp * N_PERM4 + sp], prunUdepSp[udep * N_PERM4 + sp]);
    const maxD2 = Math.min(bestLen - 1 - d1, 11);
    if (h2 > maxD2) return;
    p2Nodes = 0;
    for (let d2 = h2; d2 <= maxD2; d2++) {
      if (d1 + d2 >= bestLen) break;
      if (dfsP2(cp, udep, sp, d2, lastFace, 0)) break;
      if (viewNodes > viewLimit || p2Nodes > P2_LIMIT) break;
    }
  }

  function dfsP1(twist: number, flip: number, slice: number, rem: number, lastFace: number, depth: number): void {
    if (rem === 0) {
      if (twist === 0 && flip === 0 && slice === 0) {
        enterP2(depth, lastFace);
      }
      return;
    }
    if (++viewNodes > viewLimit) return;
    const moves = rem === 1 ? NEXT_P1_LAST[lastFace] : NEXT_P1[lastFace];
    const tOff = twist * 18, fOff = flip * 18, sOff = slice * 18;
    const rem1 = rem - 1;
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const nT = twistMove[tOff + m];
      const nS = sliceMove[sOff + m];
      if (prunTwistSlice[nT * N_SLICE + nS] > rem1) continue;
      const nF = flipMove[fOff + m];
      if (prunFlipSlice[nF * N_SLICE + nS] > rem1) continue;
      if (prunTwistFlip[nT * N_FLIP + nF] > rem1) continue;
      p1Stack[depth] = m;
      if (rem1 === 0) {
        enterP2(depth + 1, (m / 3) | 0);
      } else {
        dfsP1(nT, nF, nS, rem1, (m / 3) | 0, depth + 1);
      }
      if (viewNodes > viewLimit || bestLen <= 14 || curD1 >= bestLen) return;
    }
  }

  const perViewBudget = (nodeBudget / 6) | 0;
  const viewUsed = new Int32Array(6);
  for (let d1 = 0; d1 <= 12; d1++) {
    if (d1 >= bestLen || bestLen <= 14) break;
    curD1 = d1;
    let anyActive = false;
    for (let v = 0; v < 6; v++) {
      if (d1 >= bestLen || bestLen <= 14) break;
      if (viewUsed[v] >= perViewBudget) continue;
      anyActive = true;
      curView = views[v];
      const h1 = Math.max(
        prunTwistSlice[curView.twist * N_SLICE + curView.slice],
        prunFlipSlice[curView.flip * N_SLICE + curView.slice],
        prunTwistFlip[curView.twist * N_FLIP + curView.flip]
      );
      if (h1 > d1) continue;
      viewNodes = viewUsed[v];
      viewLimit = perViewBudget;
      dfsP1(curView.twist, curView.flip, curView.slice, d1, 6, 0);
      viewUsed[v] = viewNodes;
    }
    if (!anyActive) break;
  }
  return bestMoves;
}

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
buildTables();
const NODE_BUDGET = 9_000_000;
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const moves = solveCube(facelets, NODE_BUDGET);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(m => MOVE_NAMES[m]).join(' ') + '\n');
}
