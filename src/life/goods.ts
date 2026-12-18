import type { XYZ } from '../atlas.ts'
import { Batch, shade } from '../paint.ts'

export const oak = 0x79533c, old = 0x543d31, iron = 0x343737, rope = 0x96704b, canvas = 0xc4b38e

export function creel(b: Batch, size = .26, lid = false) {
  const y = size * 1.32
  b.tube([0, -.014, 0], [0, y, 0], size * .71, 0x9a7044, size, 8)
  b.tube([0, y * .87, 0], [0, y + .012, 0], size, 0x725036, size * 1.035, 8)
  b.tube([0, y, 0], [0, y + .014, 0], size * .899, lid ? 0xb18a5d : 0x46362a, size * .91, 8)
  for (const sign of [-1, 1]) {
    b.beam([sign * size * .908, y, 0], [sign * size * .574, y + size * .713, 0], .024, rope)
  }
  b.box(0, y + size * .713, 0, size * 1.18, .029, .029, old)
}

function herring(b: Batch, length: number, silver: number) {
  const nose: XYZ = [-.519 * length, .033, -.004]
  const tail: XYZ = [.337 * length, .014, 0]
  const top: XYZ = [-.171 * length, .061, -.011]
  const middle: XYZ = [.088 * length, .052, .002]
  const back: XYZ = [-.208 * length, .015, -.051]
  const gill: XYZ = [-.373 * length, .023, .032]
  const belly: XYZ = [-.07 * length, .013, .054]
  const flank: XYZ = [.166 * length, .014, -.032]
  b.face([nose, back, top], 0x526869)
  b.face([back, flank, middle, top], [0x354d51, 0x5a7474, 0x87a09f, 0x688788])
  b.face([flank, tail, middle], 0x617c7a)
  b.face([nose, top, gill], 0x8ea09b)
  b.face([gill, top, middle, belly], [silver, 0xc6c9ad, silver, 0xa2a896])
  b.face([belly, middle, tail], silver)
  b.face([gill, belly, tail, flank, back], 0x526563)
  b.face([[.544 * length, .023, -.049], tail, [.441 * length, .019, .003]], 0x5c716f)
  b.face([[.441 * length, .019, .003], tail, [.548 * length, .031, .044]], 0x455656)
  b.face([[-.437 * length, .044, .006], [-.396 * length, .049, .006], [-.409 * length, .041, .021]], 0x243133)
}

/** Shallow auction trays, braced shipping boxes and loose catches share a
 * footprint so the same stock sits on a table, a trolley or the floor. */
export function bin(b: Batch, fish = false, height = .312) {
  b.box(0, .019, 0, .754, .05, .512, old)
  for (const s of [-1, 1]) {
    b.box(0, height / 2, s * .249, .739, height, .031, 0x966b47)
    b.box(s * .361, height * .45, 0, .034, .91 * height, .478, oak)
    if (height > .19) {
      b.box(s * .358, height - .022, 0, .06, .043, .52, rope)
      b.box(0, height * .5, s * .265, .697, .01, .003, old)
    }
  }
  if (fish) {
    b.box(0, height - .083, 0, .657, .071, .456, 0x676c65)
    for (let j = 0; j < 4; j++) {
      b.at(.04 - b.rng() * .08, height - .055 + j * .001, -.163 + j * .104,
        j === 3 ? 3.163 : -.083 + b.rng() * .147, () => herring(b, .464 + b.rng() * .113, j % 2 ? 0xc4c3b0 : 0xb4c2bc))
    }
  }
}

export function bench(b: Batch, length = 2.04, back = true) {
  for(const s of [-1,0,1]) b.contact(.867,s*length*.365)
  b.box(0, .447, 0, length, .082, .43, 0x896042)
  for (const sign of [-1, 1]) {
    const x = sign * (length / 2 - .203)
    b.box(x, .125, 0, .14, .57, .407, 0x55483b)
    if (back) b.beam([x, .35, -.17], [x, .914, -.273], .063, old)
  }
  if (back) b.box(0, .81, -.253, length, .193, .05, oak, -.17)
}

function wheel(b: Batch, x: number) {
  const rim = (angle: number, r: number): XYZ => [x, .382 + Math.cos(angle) * r, Math.sin(angle) * r]
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, c = a + Math.PI / 6
    b.face([rim(a, .394), rim(c, .394), rim(c, .326), rim(a, .326)], oak)
    const p = rim(a, .394), q = rim(c, .394)
    b.face([p, q, [x * .885, q[1], q[2]], [x * .885, p[1], p[2]]], iron)
    b.face([rim(a, .326), rim(c, .326), [x * .885, q[1], q[2]], [x * .885, p[1], p[2]]], old)
    if (i % 2 === 0) b.beam([x, .382, 0], rim(a, .351), .038, old)
  }
  b.tube([x * .76, .382, 0], [x * 1.08, .382, 0], .078, 0x674432, .072, 7)
}

// Handles trail towards +Z. The axle bears on the two stiles and a short
// kickstand sets the height of the handles while the trolley is parked.
export function cart(b: Batch) {
  for (const s of [-1,1]) b.contact(.968,s*.455)
  b.box(0, .378, 0, 1.26, .097, .087, iron)
  for (const s of [-1, 1]) {
    wheel(b, .624 * s)
    b.box(.352 * s, .493, .48, .069, .104, 2.516, old, -.02)
    b.box(.348 * s, .213, .71, .069, .54, .072, oak)
    b.box(.469 * s, .784, 0, .065, .37, 1.44, oak)
    b.box(0, .731, .691 * s, .932, .267, .067, 0x916642)
  }
  b.box(0, .581, 0, .99, .083, 1.428, 0x926d52)
  b.at(.023, .623, -.349, .023, () => bin(b, true, .315))
  b.at(-.1, .623, .328, -.12, () => creel(b, .302, true))
}

/** A few unequal canvas widths on a gently slack ridge. The bands follow the
 * cloth to the scalloped edge instead of being painted on a rigid box. */
export function awning(b: Batch, width: number, depth: number, colour: number, freestanding: boolean) {
  const n = Math.ceil(width / .62)
  const point = (i: number, v: number): XYZ => {
    const u = i / n
    return [width * (u - .5), 2.74 - v * .368 - Math.sin(Math.PI * u) * .111
      - Math.sin(Math.PI * v) * .115 + Math.sin(12 * i + 2.4 * v) * .021, depth * v]
  }
  for (let i = 0; i < n; i++) {
    const col = shade(i % 3 === 0 ? canvas : colour, .925 + b.rng() * .114)
    for (const [u, v] of [[0, .37], [.37, .75], [.75, 1]]) {
      b.face([point(i, u), point(i + 1, u), point(i + 1, v), point(i, v)], col)
    }
    const [x, y, z] = point(i, 1), [x2, y2] = point(i + 1, 1)
    b.face([[x, y, z], [x2, y2, z], [x2, y2 - .145, z + .024],
      [(x + x2) / 2, (y + y2) / 2 - .204, z + .039], [x, y - .15, z + .027]], shade(col, .92))
  }
  for (const s of [-1, 1]) {
    const x = (width / 2 - .083) * s
    if (freestanding) b.box(x, 1.301, 0, .081, 2.94, .081, old)
    b.beam([x, -.8, depth - .052], [x, 2.442, depth], .083, old)
    b.beam([x, 2.69, 0], [x, 2.309, depth], .051, old)
  }
  b.box(0, 2.682, 0, width, .047, .067, old)
}
