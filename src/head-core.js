// Head core: the skull — cranium, mandible and the permanent dentition — with the atlanto-occipital joint (nod, side tilt)
// and both temporomandibular joints (opening, protrusion, side shift).
// Units: mm. Character space as everywhere: x = subject's left, y = up (floor 0), z = anterior.
//
// Elements (stable IDs): CRANIUM (the 21 bones of the neurocranium and the facial skeleton, fused by sutures in the adult:
// frontal, parietals, temporals, occipital, sphenoid, ethmoid, nasals, maxillae, zygomatics, lacrimals, palatines,
// inferior nasal conchae, vomer; one rigid element whose bones are named regions, sutures drawn as lines), MANDIBLE,
// TEETH_UPPER and TEETH_LOWER (16 teeth each, every tooth a named part, FDI numbering).
//
// Construction. The skull is built in a head frame H: origin at the midpoint of the two porions (top of the external
// acoustic meatus), x lateral, y up, z anterior, with the Frankfurt horizontal (porion – orbitale) horizontal, which is the
// natural head position of relaxed standing. The cranium sits on the approved atlas: its occipital condyles are carved as
// surfaces of revolution about the atlanto-occipital flexion axis, parallel to the atlas' superior facets (1.2 mm joint
// space), so nodding keeps the joint space. The mandible and lower teeth are built in occlusion (0.4 mm between the
// teeth); the rest pose is the mandibular rest position (lower incisors 3 mm below occlusion).
(function (root) {
"use strict";
const NODE = typeof module !== "undefined" && module.exports;
const C = NODE ? require("./spine-core.js") : root.SpineCore;
const DEG = Math.PI / 180;

// ---------- vectors / transforms ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const mv = (A, v) => [0, 1, 2].map((i) => A[i][0] * v[0] + A[i][1] * v[1] + A[i][2] * v[2]);
const tr = (A) => [0, 1, 2].map((i) => [A[0][i], A[1][i], A[2][i]]);
const I3 = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function axisAngle(k, a) {
  const c = Math.cos(a), s = Math.sin(a), v = 1 - c, [x, y, z] = nrm(k);
  return [[c + x * x * v, x * y * v - z * s, x * z * v + y * s], [y * x * v + z * s, c + y * y * v, y * z * v - x * s], [z * x * v - y * s, z * y * v + x * s, c + z * z * v]];
}
const ID = () => ({ R: I3(), t: [0, 0, 0] });
const comp = (A, B) => ({ R: mm(A.R, B.R), t: add(mv(A.R, B.t), A.t) });
const app = (A, p) => add(mv(A.R, p), A.t);
const about = (R, p) => ({ R, t: sub(p, mv(R, p)) });
const inv = (A) => { const Rt = tr(A.R); return { R: Rt, t: mul(mv(Rt, A.t), -1) }; };
const clampN = (v, a, b) => Math.max(a, Math.min(b, +v || 0));
// minimal rotation taking unit vector a to unit vector b
function rotTo(a, b) { const c = cross(a, b), s = len(c), d = dot(a, b); return s < 1e-12 ? I3() : axisAngle(c, Math.atan2(s, d)); }

// ---------- parts (continue the skeleton's numbering after the legs, 101–138) ----------
const P = { FRONTAL: 139, PARIETAL_L: 140, PARIETAL_R: 141, TEMPORAL_L: 142, TEMPORAL_R: 143, OCCIPITAL: 144, SPHENOID: 145, ETHMOID: 146,
  NASAL_L: 147, NASAL_R: 148, MAXILLA_L: 149, MAXILLA_R: 150, ZYGOMATIC_L: 151, ZYGOMATIC_R: 152, LACRIMAL_L: 153, LACRIMAL_R: 154,
  PALATINE_L: 155, PALATINE_R: 156, CONCHA_L: 157, CONCHA_R: 158, VOMER: 159, SUTURE: 160, CONDYLE_OCC: 161, MASTOID_L: 162, MASTOID_R: 163,
  MAND_BODY: 164, MENTAL: 165, RAMUS: 166, MAND_CONDYLE: 167, CORONOID: 168, TOOTH0: 169, CONTACT: 201, ORBIT: 202, NASAL_CAV: 203 };
// teeth: TOOTH0 + 0…15 upper (FDI 18 … 11, 21 … 28), + 16…31 lower (FDI 48 … 41, 31 … 38)
const TOOTH_NAMES = ["central incisor", "lateral incisor", "canine", "first premolar", "second premolar", "first molar", "second molar", "third molar"];
const toothPart = (upper, side, i) => P.TOOTH0 + (upper ? 0 : 16) + (side === "R" ? 7 - i : 8 + i);
const fdi = (upper, side, i) => (upper ? (side === "R" ? 10 : 20) : (side === "R" ? 40 : 30)) + i + 1;
Object.assign(C.PART_NAMES, { 139: "Frontal bone", 140: "Parietal bone (left)", 141: "Parietal bone (right)", 142: "Temporal bone (left)",
  143: "Temporal bone (right)", 144: "Occipital bone", 145: "Sphenoid bone", 146: "Ethmoid bone", 147: "Nasal bone (left)", 148: "Nasal bone (right)",
  149: "Maxilla (left)", 150: "Maxilla (right)", 151: "Zygomatic bone (left)", 152: "Zygomatic bone (right)", 153: "Lacrimal bone (left)",
  154: "Lacrimal bone (right)", 155: "Palatine bone (left)", 156: "Palatine bone (right)", 157: "Inferior nasal concha (left)",
  158: "Inferior nasal concha (right)", 159: "Vomer", 160: "Suture", 161: "Occipital condyle (occipital bone)", 162: "Mastoid process (temporal, left)",
  163: "Mastoid process (temporal, right)", 164: "Body of mandible (alveolar part)", 165: "Mental protuberance (chin)", 166: "Ramus and angle of mandible",
  167: "Condylar process (temporomandibular joint)", 168: "Coronoid process", 201: "Contact between teeth",
  202: "Orbit (frontal, sphenoid, ethmoid, lacrimal, maxilla, zygomatic)", 203: "Nasal cavity" });
for (const upper of [true, false]) for (const side of ["R", "L"]) for (let i = 0; i < 8; i++)
  C.PART_NAMES[toothPart(upper, side, i)] = `${upper ? "Upper" : "Lower"} ${side === "L" ? "left" : "right"} ${TOOTH_NAMES[i]} (${fdi(upper, side, i)})`;
// parts drawn as dark lines (with the vertebral foramina walls, part 19)
const LINE_PARTS = [P.SUTURE, P.CONTACT, P.ORBIT, P.NASAL_CAV];

// ------------------------------------------------------------------------------------------
// 1. Reference data. Adult female; cranial dimensions about +1 SD above the female means, for a tall (183 cm) woman.
//    Measured on the built bone (tools/head-check.js): maximum length glabella–opisthocranion ≈ 178 mm (female ≈ 174–178),
//    maximum breadth ≈ 136 (≈ 132–137), basion–bregma ≈ 131 (≈ 125–129), bizygomatic ≈ 123 (≈ 118–123), upper facial height
//    nasion–prosthion ≈ 67 (≈ 63–67), orbit ≈ 39 × 34, nasal aperture ≈ 25 wide; mandible: bigonial ≈ 94 (≈ 90–96), ramus
//    height ≈ 55, gonial angle ≈ 124°. Teeth: crown and root dimensions of Wheeler's Dental Anatomy. Rest: Frankfurt
//    horizontal level, condyles on the atlas, basion ≈ 6 mm above the tip of the dens (basion–dens interval < 12 mm).
// ------------------------------------------------------------------------------------------
const REFS = [
  "Howells 1973, Cranial Variation in Man; Martin & Saller 1957; Bass, Human Osteology (female cranial and mandibular means, landmark definitions)",
  "Standring, Gray's Anatomy 42e (skull, sutures, atlanto-occipital and temporomandibular joints, teeth)",
  "Ash & Nelson, Wheeler's Dental Anatomy, Physiology and Occlusion (crown and root dimensions, arch form, Class I occlusion, overbite and overjet ≈ 2–3 mm)",
  "Okeson, Management of Temporomandibular Disorders and Occlusion (rest position with 2–4 mm interocclusal space; rotation then translation of the condyle on opening; maximal opening ≈ 40–60 mm, protrusive and lateral movements ≥ 8–10 mm; condylar guidance ≈ 30–40° to the Frankfurt plane)",
  "White & Panjabi 1990, Clinical Biomechanics of the Spine (C0–C1: flexion–extension ≈ 25°, lateral bending ≈ 5° to each side); Panjabi et al. 1988 (C0–C1 mostly extension)",
  "Harris et al. 1994 (basion–dens interval < 12 mm in adults on radiographs); Rojas et al. 2007 (≤ 8.5 mm on CT)",
];
const HEAD = {
  aoGap: 1.2,          // atlanto-occipital joint space (condyle to the approved atlas facet)
  tmjGap: 2.5,         // condyle to the mandibular fossa (the articular disc lies between; not built)
  pdl: 0.3,            // periodontal space: teeth to their sockets
  occlusion: 0.4,      // closest distance between the upper and lower teeth in occlusion
  freeway: 3.0,        // rest position: lower incisors this far below occlusion (interocclusal rest space 2–4 mm, Okeson)
  eminence: 38,        // condylar path, degrees down from the Frankfurt plane
  tMax: 18,            // condylar translation at maximal opening (mm)
  hinge: 11,           // pure rotation of the mandible before the condyle starts to glide (degrees)
  scalp: 6,            // soft tissue over the vertex (not built), for the stature check
};
// Ranges (degrees, mm). Controls reach 85 % of them, as everywhere in the rig.
const ROM = {
  ao: { flexion: 10, extension: 15, lateral: 5 },
  jaw: { opening: 45, protrusion: 9, lateral: 10 },
  approx: "atlanto-occipital nod about a fixed transverse axis; side tilt pivots in the condyle of the tilting side (the other condyle " +
    "lifts slightly instead of gliding); the condylar path is a straight line down the articular eminence; the articular disc is not built",
  refs: REFS,
};
const K = 0.85;

// ------------------------------------------------------------------------------------------
// 2. Key points (H frame). The atlanto-occipital flexion axis lies 17 mm behind and level with the porions; the joint
//    surfaces are parallel to the approved atlas facets (whose sagittal radius is ≈ 23.8 mm about that axis).
// ------------------------------------------------------------------------------------------
const AO_H = [0, -0.3, -17.1];
const LM = {
  glabella: [0, 34, 89], nasion: [0, 24, 86], bregma: [0, 114, 18], vertex: [0, 117, 0], lambda: [0, 86, -72], opisthocranion: [0, 48, -88],
  inion: [0, 12, -86], opisthion: [0, -16, -36], basion: [0, -18, -3], orbitaleL: [30, 0, 70], porionL: [60, 0, 0], prosthion: [0, -41, 89],
  zygionL: [61.5, -3, 36], euryonL: [68, 50, -2], mastoidL: [50, -30, -12], gonionL: [47, -61, 21], menton: [0, -90, 82], pogonion: [0, -82, 89],
};
// temporomandibular joint: condyle (ellipsoid of revolution about the transverse hinge axis) and its path down the eminence
const TMJ = { c: [50, -9, 13], r: [10, 4.5, 4.5] };
const PATH = [0, -Math.sin(HEAD.eminence * DEG), Math.cos(HEAD.eminence * DEG)];

// ---------- primitives (H coordinates) ----------
function capsule(a, b, ra, rb, part) {
  const ab = sub(b, a), L2 = dot(ab, ab) || 1e-9;
  return { c: lerp(a, b, 0.5), R: Math.sqrt(L2) / 2 + Math.max(ra, rb) + 1, part, d(p) {
    const h = Math.max(0, Math.min(1, dot(sub(p, a), ab) / L2)); return len(sub(p, add(a, mul(ab, h)))) - (ra + (rb - ra) * h); } };
}
function chain(pts, rs, part) { const out = []; for (let i = 0; i < pts.length - 1; i++) out.push(capsule(pts[i], pts[i + 1], rs[i], rs[i + 1], part)); return out; }
function ellO(c, axes, r, part) {
  return { c, R: Math.max(...r) + 1, part, d(p) {
    const q = sub(p, c), x = dot(q, axes[0]) / r[0], y = dot(q, axes[1]) / r[1], z = dot(q, axes[2]) / r[2];
    const k0 = Math.sqrt(x * x + y * y + z * z), k1 = Math.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2);
    return k0 * (k0 - 1) / Math.max(k1, 1e-6); } };
}
const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const ell = (c, r, part, axes) => ellO(c, axes || AX, r, part);
// rounded box in an oriented frame (half sizes h, rounding r)
function rbox(c, axes, h, r, part) {
  return { c, R: len(h) + 1, part, d(p) {
    const q = sub(p, c), u = [Math.abs(dot(q, axes[0])) - h[0] + r, Math.abs(dot(q, axes[1])) - h[1] + r, Math.abs(dot(q, axes[2])) - h[2] + r];
    return len([Math.max(u[0], 0), Math.max(u[1], 0), Math.max(u[2], 0)]) + Math.min(Math.max(u[0], u[1], u[2]), 0) - r; } };
}
// 2D polygon (z, y) extruded across x around xc (half thickness t, rounding r)
function sdPoly(px, py, V) {
  let d = (px - V[0][0]) ** 2 + (py - V[0][1]) ** 2, s = 1;
  for (let i = 0, j = V.length - 1; i < V.length; j = i, i++) {
    const ex = V[j][0] - V[i][0], ey = V[j][1] - V[i][1], wx = px - V[i][0], wy = py - V[i][1];
    const h = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))), bx = wx - ex * h, by = wy - ey * h;
    d = Math.min(d, bx * bx + by * by);
    const c1 = py >= V[i][1], c2 = py < V[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}
function slab(V, xc, t, r, part) {
  const zs = V.map((v) => v[0]), ys = V.map((v) => v[1]), c = [xc, (Math.min(...ys) + Math.max(...ys)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  const R = Math.hypot(Math.max(...zs) - Math.min(...zs), Math.max(...ys) - Math.min(...ys)) / 2 + t + 1;
  return { c, R, part, d(p) { const d2 = sdPoly(p[2], p[1], V) + r, dx = Math.abs(p[0] - xc) - t + r;
    return len([Math.max(d2, 0), Math.max(dx, 0), 0]) + Math.min(Math.max(d2, dx), 0) - r; } };
}
const within = (q, region) => ({ ...q, d: (p) => Math.max(q.d(p), region(p)) });
function smin(a, b, k) { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b * (1 - h) + a * h - k * h * (1 - h); }
const mirX = (p) => [-p[0], p[1], p[2]];
const both = (f) => [f(1), f(-1)];

// ------------------------------------------------------------------------------------------
// 3. Teeth (Wheeler's Dental Anatomy: crown mesiodistal width, crown height, crown buccolingual width, root length;
//    labial or buccal crown tilt in degrees). Arch: a circular front segment and straight, slightly diverging sides;
//    occlusal plane 9° to the Frankfurt plane (rising backwards).
// ------------------------------------------------------------------------------------------
const UPPER = [[8.5, 10.5, 7.0, 13, 17], [6.5, 9.0, 6.0, 13, 15], [7.5, 10.0, 8.0, 17, 10], [7.0, 8.5, 9.0, 14, 5],
  [6.5, 8.5, 9.0, 14, 5], [10.0, 7.5, 11.0, 13, 3], [9.0, 7.0, 11.0, 12, 3], [8.5, 6.5, 10.0, 11, 3]];
const LOWER = [[5.0, 9.0, 6.0, 12.5, 20], [5.5, 9.5, 6.0, 14, 18], [7.0, 11.0, 7.5, 16, 10], [7.0, 8.5, 7.5, 14, 5],
  [7.0, 8.0, 8.0, 14.5, 5], [11.0, 7.5, 10.5, 14, 3], [10.5, 7.0, 10.0, 13, 3], [10.0, 7.0, 9.5, 11, 3]];
const OCC = 9 * DEG;
// arch curve: s = arc length from the midline → { x, dz (backwards), tangent (x, z) }
function archAt(s, R, phiMax) {
  const s1 = R * phiMax * DEG;
  if (s <= s1) { const f = s / R; return { x: R * Math.sin(f), dz: R * (1 - Math.cos(f)), t: [Math.cos(f), -Math.sin(f)] }; }
  const f = phiMax * DEG, x1 = R * Math.sin(f), z1 = R * (1 - Math.cos(f)), d = s - s1;
  return { x: x1 + d * Math.cos(f), dz: z1 + d * Math.sin(f), t: [Math.cos(f), -Math.sin(f)] };
}
// one tooth: crown as a rounded box, root as a tapered capsule; frame m (along the arch), a (towards the occlusal
// surface), b (outwards). Returns prims and its key points.
function makeTooth(upper, side, i, tip, tAxis, dims) {
  const [md, ch, bl, rl, tilt] = dims, sg = side === "L" ? 1 : -1;
  const m0 = nrm([tAxis[0] * sg, 0, tAxis[1]]), out0 = nrm([m0[2] * sg, 0, -m0[0] * sg]);         // outward = buccal / labial
  const out = dot(out0, [sg, 0, 0]) + dot(out0, [0, 0, 1]) < 0 ? mul(out0, -1) : out0;
  const vert = upper ? [0, -1, 0] : [0, 1, 0];
  const a = nrm(add(mul(vert, Math.cos(tilt * DEG)), mul(out, Math.sin(tilt * DEG))));
  const b = nrm(sub(out, mul(a, dot(out, a)))), m = cross(a, b);
  const cc = sub(tip, mul(a, ch / 2)), cerv = sub(tip, mul(a, ch)), apex = sub(tip, mul(a, ch + rl));
  const part = toothPart(upper, side, i), rr = Math.min(md, bl) / 2;
  const prims = [];
  if (i < 3) {
    // incisors and canines: a thin labial plate (incisal edge) and a lingual cingulum near the cervix
    prims.push(rbox(add(cc, mul(b, bl * 0.22)), [m, a, b], [md / 2 - 0.15, ch / 2, bl * 0.28], Math.min(1.4, bl * 0.25), part));
    prims.push(ellO(add(add(cerv, mul(a, ch * 0.3)), mul(b, -bl * 0.05)), [m, a, b], [md / 2 - 0.6, ch * 0.32, bl * 0.45], part));
  } else prims.push(rbox(cc, [m, a, b], [md / 2 - 0.15, ch / 2, bl / 2], Math.min(2.2, rr * 0.7), part));
  prims.push(capsule(add(cerv, mul(a, 1.5)), apex, rr * 0.72, Math.max(1.0, rr * 0.3), part));
  return { prims, tip, cc, cerv, apex, a, b, m, part, i, side, upper, dims };
}
function placeArch(upper, z0, y0, R, phiMax, dzOff = 0) {
  const T = upper ? UPPER : LOWER, teeth = [];
  for (const side of ["L", "R"]) {
    let s = 0;
    for (let i = 0; i < 8; i++) {
      const md = T[i][0], sc = s + md / 2, A = archAt(sc, R, phiMax), sg = side === "L" ? 1 : -1;
      const z = z0 - A.dz + dzOff, x = sg * A.x, y = y0 + (z0 - z) * Math.tan(OCC);
      teeth.push(makeTooth(upper, side, i, [x, y, z], A.t, T[i]));
      s += md;
    }
  }
  return teeth;
}
// upper arch: incisor crowns centred 89 mm in front of the porions, incisal edges 52 mm below the Frankfurt plane
const UT = placeArch(true, 89, -52, 22, 80);
const teethSdf = (teeth) => (p) => { let d = 1e9; for (const t of teeth) for (const q of t.prims) { if (len(sub(p, q.c)) - q.R > d) continue; const v = q.d(p); if (v < d) d = v; } return d; };
const upperD = teethSdf(UT);
// lower arch in occlusion: each lower tooth raised as far as the 0.4 mm occlusal clearance allows (incisors and canines
// stop at the overbite: 2.0 / 1.5 mm above the upper incisal edges); the arch sits as far forward as the incisors allow
function crownSamples(t, n = 5) {
  const out = [], [md, ch, bl] = t.dims;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) for (let k = 0; k <= 3; k++) {
    const u = (i / n - 0.5) * md, w = (j / n - 0.5) * bl, h = (k / 3) * ch;
    out.push(add(add(add(t.tip, mul(t.m, u)), mul(t.b, w)), mul(t.a, -h)));
  }
  return out;
}
const LT = (() => {
  const yTip = -52, R = 20, phi = 76;
  const minGap = (teeth) => { let g = 1e9; for (const t of teeth) for (const p of crownSamples(t)) g = Math.min(g, upperD(p)); return g; };
  const shiftT = (t, d) => makeTooth(false, t.side, t.i, add(t.tip, d), [t.m[0] * (t.side === "L" ? 1 : -1), t.m[2]], t.dims);
  // arch AP position: lower incisors at the overbite, 0.4 mm behind the upper incisors
  let lo = 60, hi = 95;
  for (let it = 0; it < 30; it++) {
    const z0 = (lo + hi) / 2, inc = placeArch(false, z0, yTip + 2.0, R, phi).filter((t) => t.i < 2);
    if (minGap(inc) >= HEAD.occlusion) lo = z0; else hi = z0;
  }
  const arch = placeArch(false, lo, yTip + 2.0, R, phi);
  return arch.map((t) => {
    if (t.i < 2) return t;                                              // incisors keep the overbite
    // canine: 1.5 mm overbite at most; premolars and molars: as high as the occlusal clearance allows
    const ok = (dy) => minGap([shiftT(t, [0, dy, 0])]) >= HEAD.occlusion, top = t.i === 2 ? -0.5 : 6;
    if (ok(top)) return shiftT(t, [0, top, 0]);
    let a = -14, b = top;
    for (let it = 0; it < 26; it++) { const m = (a + b) / 2; if (ok(m)) a = m; else b = m; }
    return shiftT(t, [0, a, 0]);
  });
})();
const lowerD = teethSdf(LT);
// interdental contact: the two nearest teeth nearly equidistant
function toothPartAt(teeth, p) {
  let b1 = 1e9, b2 = 1e9, i1 = -1, i2 = -1;
  for (let k = 0; k < teeth.length; k++) { let d = 1e9; for (const q of teeth[k].prims) d = Math.min(d, q.d(p)); if (d < b1) { b2 = b1; i2 = i1; b1 = d; i1 = k; } else if (d < b2) { b2 = d; i2 = k; } }
  if (i2 >= 0 && b2 - b1 < 0.45 && b2 < 1.2) return P.CONTACT;
  return teeth[i1].part;
}

// ------------------------------------------------------------------------------------------
// 4. Cranium (H coordinates). Built as smooth unions of the vault, base, face and arches; carved by the orbits, the
//    nasal cavity, the temporal fossae, the external acoustic meatus, the foramen magnum, the mandibular fossae (the
//    condyle's sweep down the eminence plus the joint space) and the tooth sockets; condyles, septum and conchae added.
// ------------------------------------------------------------------------------------------
const orbitFrame = (sg) => { const d = nrm([-0.37 * sg, 0.08, -0.92]), l = nrm(cross([0, 1, 0], d)), u = cross(d, l); return [l, u, d]; };
const ORBIT = both((sg) => { const F = orbitFrame(sg), E = [30 * sg, 17, 71]; return { E, F, c: add(E, mul(F[2], 16)), r: [22.5, 19.5, 32] }; });
// mandibular fossa: sweep of the condyle (plus the joint space) along its path; x scaled to the condyle's mediolateral axis
function tmjSweep(sg, gap, tmax) {
  const c0 = [TMJ.c[0] * sg, TMJ.c[1], TMJ.c[2]], r = TMJ.r[1] + gap, rx = TMJ.r[0] + gap, ab = mul(PATH, tmax), L2 = dot(ab, ab);
  return (p) => { const q = [(p[0] - c0[0]) * r / rx, p[1] - c0[1], p[2] - c0[2]], h = Math.max(0, Math.min(1, dot(q, ab) / L2));
    return len(sub(q, mul(ab, h))) - r; };
}
let CRAN = null;
// a bar swept along a polyline: overlapping oriented ellipsoids (along, vertical, lateral radii)
function bar(pts, rv, rl, part, step = 3.5) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = len(sub(b, a)), n = Math.max(1, Math.round(L / step)), t = nrm(sub(b, a)), l = nrm(cross([0, 1, 0], t)), u = cross(t, l);
    for (let k = 0; k <= n; k++) { const f = k / n; out.push(ellO(lerp(a, b, f), [t, u, l], [step * 1.1, rv[i] + (rv[i + 1] - rv[i]) * f, rl], part)); }
  }
  return out;
}
const boundOf = (list) => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const q of list) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], q.c[i] - q.R); b[i + 3] = Math.max(b[i + 3], q.c[i] + q.R); } return b; };
const sphereOf = (b) => { const c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]; return { c, R: len([b[3] - c[0], b[4] - c[1], b[5] - c[2]]) }; };
// smooth union with bounding-sphere culling (a primitive farther than d + k cannot change the result)
function uni(list, p, kk) {
  let d = 1e9;
  for (const q of list) {
    const e = len(sub(p, q.c)) - q.R; if (e > (d === 1e9 ? 1e9 : d + kk) && d !== 1e9) continue;
    const v = q.d(p); d = d === 1e9 ? v : smin(d, v, kk);
  }
  return d;
}
// carve: a cut changes d only where the point is inside it by more than −d
function carve(d, list, p) { for (const c of list) { if (len(sub(p, c.c)) - c.R >= -d) continue; const v = -c.d(p); if (v > d) d = v; } return d; }
const nuchal = (() => { const I = [0, 10, -86], O = [0, -16, -36], t = nrm(sub(O, I)), n = nrm(cross(t, [1, 0, 0])); const nn = n[1] < 0 ? n : mul(n, -1); return (p) => dot(sub(p, I), nn); })();
function cranium(geo) {
  if (CRAN) return CRAN;
  const pr = [], pz = [], pa = [], cuts = [];
  // vault (cut below the nuchal plane: superior nuchal line → opisthion), external occipital protuberance, base
  const V1 = ell([0, 44, -4], [68, 73, 86], 0);
  pr.push({ ...V1, d: (p) => -smin(smin(-V1.d(p), 2 - nuchal(p), 8), p[1] + 12, 6) }, ell([0, 58, 15], [60, 56, 70], 0));
  pr.push(ellO([0, 12, 85], [[1, 0, 0], nrm([0, 1, -0.35]), nrm([0, 0.35, 1])], [13.5, 13, 5.5], 0));                                                    // root of the nose (nasal bones, frontal processes)
  pr.push(ell([0, -6, -12], [36, 10, 30], 0));
  for (const sg of [1, -1]) {
    pr.push(ell([35 * sg, 2, -14], [22, 22, 28], 0), ell([50 * sg, -17, -12], [8, 13, 10], P.MASTOID_L), ell([49 * sg, -0.5, 14], [9, 6, 11], 0));
    // articular eminence: the roof of the condyle's path down and forward (its underside is shaped by the joint carve)
    const up = [0, Math.cos(HEAD.eminence * DEG), Math.sin(HEAD.eminence * DEG)];
    const C0s = [TMJ.c[0] * sg, TMJ.c[1], TMJ.c[2]], em = ellO(add(add(C0s, mul(PATH, HEAD.tMax / 2)), mul(up, 10)), [[1, 0, 0], PATH, up], [9.5, HEAD.tMax / 2 + 7, 5], 0);
    // it ends at the condyle's full travel and stays lateral to the coronoid process, which passes in front of it
    pr.push({ ...em, d: (p) => Math.max(em.d(p), dot(sub(p, C0s), PATH) - HEAD.tMax - 1, 46 - p[0] * sg) });
    pr.push(capsule([18 * sg, -12, 30], [20 * sg, -38, 33], 4, 2.5, 0));                       // pterygoid process
    pr.push(capsule([11.5 * sg, -8, 86.5], [9 * sg, 21, 84.5], 4.4, 3.6, 0));                    // frontal process of the maxilla
    pr.push(capsule([3 * sg, 23, 86.5], [4.5 * sg, 4, 92.5], 2.4, 2.0, 0));                    // nasal bone
  }
  // supraorbital margins (arched over each orbit) and glabella
  pr.push(...chain([[-46, 25, 62], [-40, 31.5, 70], [-26, 35, 79], [-12, 31.5, 84], [0, 32, 85.5], [12, 31.5, 84], [26, 35, 79], [40, 31.5, 70], [46, 25, 62]],
    [3.6, 3.8, 4, 4.2, 4.6, 4.2, 4, 3.8, 3.6], 0));
  // maxilla body, palate, anterior nasal spine
  pr.push(ell([0, -17, 64], [42, 23, 26], 0), ell([0, -32, 54], [24, 6, 30], 0), capsule([0, -24, 90], [0, -25, 97], 2.2, 1.2, 0));
  // alveolar process around each upper root
  for (const t of UT) pr.push(capsule(sub(t.cerv, mul(t.a, 1.2)), sub(t.apex, mul(t.a, 2)), t.dims[2] / 2 + 1.6, t.dims[2] / 2 + 0.6, 0));
  // zygomatic bones and arches (added after the temporal fossae are carved)
  for (const sg of [1, -1]) {
    pz.push(ellO([45 * sg, -3, 61], [nrm([1 * sg, 0, 0.55]), [0, 1, 0], nrm([-0.55 * sg, 0, 1])], [9, 12.5, 7.5], 0), capsule([47 * sg, 2, 64], [46.5 * sg, 25, 64], 5, 4.2, 0));
    pz.push(...bar([[52 * sg, -3, 56], [58 * sg, -4, 44], [61 * sg, -3.5, 30], [61 * sg, -1.5, 14], [60 * sg, 0, 4]], [6, 5, 4.5, 4.2, 4.2], 2.7, 0));
  }
  // cuts: temporal fossae (before the arches), orbits (medial wall at 11 mm from the midline), nasal aperture and cavity,
  // external acoustic meatus, foramen magnum, mandibular fossae (condyle sweep + joint space), tooth sockets
  const cutsFossa = both((sg) => ell([52 * sg, 6, 35], [9.5, 24, 21], 0));
  for (const o of ORBIT) { const e = ellO(o.c, o.F, o.r, 0), sg = Math.sign(o.c[0]); cuts.push({ c: e.c, R: e.R, d: (p) => Math.max(e.d(p), 11 - p[0] * sg) }); }
  const cav = ell([0, -6, 60], [12.5, 20, 40], 0);
  cuts.push(ell([0, -12, 99], [12.5, 14, 24], 0), capsule([0, -6, 97], [0, 1.5, 95], 6.5, 2.2, 0), { c: cav.c, R: cav.R, d: (p) => Math.max(cav.d(p), p[2] > 74 ? p[1] - 1 : -1e9) });
  for (const sg of [1, -1]) cuts.push(capsule([72 * sg, -4, -2], [50 * sg, -4, -2], 4.5, 3.5, 0));
  cuts.push({ c: [0, -19, -20.5], R: 25, d: (p) => Math.max(Math.hypot(p[0] / 13, (p[2] + 20.5) / 17.5) * 13 - 13, Math.abs(p[1] + 19) - 11) });
  for (const sg of [1, -1]) { const f = tmjSweep(sg, HEAD.tmjGap, HEAD.tMax + 1.5), c = add([TMJ.c[0] * sg, TMJ.c[1], TMJ.c[2]], mul(PATH, (HEAD.tMax + 1.5) / 2));
    cuts.push({ c, R: (HEAD.tMax + 1.5) / 2 + TMJ.r[0] + HEAD.tmjGap + 1, d: f }); }
  const ub = sphereOf(boundOf(UT.flatMap((t) => t.prims)));
  cuts.push({ c: ub.c, R: ub.R + 1, d: (p) => upperD(p) - HEAD.pdl });
  // added: occipital condyles (surfaces of revolution about the atlanto-occipital axis, within the facet sector),
  // nasal septum and inferior conchae, styloid processes
  const g = geo.ao, A = AO_H, dir0 = g.dir, tube = g.tube - HEAD.aoGap, Rm = g.rBottom - g.tube;
  for (const sg of [1, -1]) pa.push({ c: add(A, [g.xc * sg, -18, 5]), R: 30, part: P.CONDYLE_OCC, d(p) {
    const q = sub(p, A), rho = Math.hypot(q[1], q[2]), ax = Math.abs(p[0] * sg - g.xc);
    const d = Math.hypot(ax, rho - Rm) - tube, cosA = (q[1] * dir0[1] + q[2] * dir0[2]) / (rho || 1);
    return Math.max(d, ax - 6.5, (Math.cos(25 * DEG) - cosA) * rho * 1.1, 9 - rho); } });
  pa.push(within(ell([0, -6, 66], [1.3, 17, 24], P.VOMER), (p) => p[2] - 88), ...both((sg) => ell([11.5 * sg, -17, 70], [3.5, 3.8, 17], sg > 0 ? P.CONCHA_L : P.CONCHA_R)));
  for (const sg of [1, -1]) pa.push(capsule([38 * sg, -19, -4], [33 * sg, -40, 6], 1.6, 0.8, 0));
  const k = 4;
  // evaluator over (possibly filtered) lists; filtered lists are used inside the chunks of the bounding box
  const make = (L) => (p) => {
    let d = uni(L.pr, p, k);
    d = carve(d, L.cutsFossa, p);
    if (L.pz.length) d = smin(d, uni(L.pz, p, 3), 3);
    d = carve(d, L.cuts, p);
    for (const q of L.pa) { if (len(sub(p, q.c)) - q.R > d) continue; d = Math.min(d, q.d(p)); }
    return d;
  };
  const lists = { pr, pz, pa, cuts, cutsFossa };
  CRAN = { full: make(lists), make, lists, pr, pz, pa, cuts, box: [-72, -48, -95, 72, 122, 102] };
  return CRAN;
}
// bone label at a point on the cranium (H coordinates; left = +x)
const CORONAL = (() => { const B = LM.bregma, a = sub([53, 30, 38], B), b = sub([-53, 30, 38], B), n = nrm(cross(a, b)); return (p) => dot(sub(p, B), n[2] < 0 ? n : mul(n, -1)); })();
const LAMBDOID = (() => { const L = LM.lambda, a = sub([54, 12, -44], L), b = sub([-54, 12, -44], L), n = nrm(cross(a, b)); return (p) => dot(sub(p, L), n[2] < 0 ? n : mul(n, -1)); })();
const ORBIT_L = ORBIT.map((o) => ({ ...o, e: ellO(o.c, o.F, o.r.map((v) => v + 1.6), 0) }));
// zygomaticomaxillary suture (front view): from the orbit floor at 33 mm from the midline down and out
const zmLine = (y) => 33 + Math.max(0, -y) * 0.35;
// greater wing of the sphenoid at the pterion: an oval patch in the temporal fossa
const pterion = (a, y, z) => a > 30 && ((z - 41) / 11) ** 2 + ((y - 12) / 19) ** 2 < 1;
function boneAt(p, part0) {
  if (part0 === P.VOMER || part0 === P.CONCHA_L || part0 === P.CONCHA_R || part0 === P.CONDYLE_OCC) return part0;
  const s = p[0] >= 0, a = Math.abs(p[0]), [, y, z] = p, L = (l, r) => (s ? l : r);
  if (part0 === P.MASTOID_L) return L(P.MASTOID_L, P.MASTOID_R);
  // orbital cavity (deeper than 5 mm behind the entrance) and nasal cavity: drawn dark
  const o = ORBIT_L[s ? 0 : 1];
  if (a > 9.5 && len(sub(p, o.c)) < 48 && o.e.d(p) < 0) { if (dot(sub(p, o.E), o.F[2]) > 5) return P.ORBIT; }
  if (a < 13.5 && y < 7 && y > -27 && z < 91 && z > 24 && Math.hypot(p[0] / 13.5, (p[1] + 8) / 20) < 1.08) return P.NASAL_CAV;
  // face
  if (z > 30) {
    if (y >= 24.5 || (a > 38 && y >= 26)) { if (!(a > 34 && z < 56 && y < 36)) return P.FRONTAL; }
    else if (a < 7 && y > 2 && z > 80) return L(P.NASAL_L, P.NASAL_R);
    else if (a > zmLine(y) && y > -26 && (z > 38 || y < -8)) return z > 52 || y < 8 ? L(P.ZYGOMATIC_L, P.ZYGOMATIC_R) : P.SPHENOID;
    else if (y < 26) {
      if (y < -20 && z < 44 && a < 22) return L(P.PALATINE_L, P.PALATINE_R);
      if (a < 25 && z < 36) return P.SPHENOID;                                 // pterygoid process
      if (a < zmLine(y) || y < -8) return L(P.MAXILLA_L, P.MAXILLA_R);
    }
  }
  // vault and base
  if (pterion(a, y, z)) return P.SPHENOID;
  if (LAMBDOID(p) > 0 && !(a > 38 && y < 16)) return P.OCCIPITAL;
  if (y < -6 && a < 30 && z < 2) return P.OCCIPITAL;
  if (y < -6 && a < 34) return P.SPHENOID;
  const ysq = z >= 0 ? 42 - 0.007 * z * z : 42 - 0.012 * z * z;
  if (a > 28 && y < ysq) return L(P.TEMPORAL_L, P.TEMPORAL_R);
  if (CORONAL(p) < 0) return P.FRONTAL;
  return L(P.PARIETAL_L, P.PARIETAL_R);
}
const NO_SUTURE = new Set([P.ORBIT, P.NASAL_CAV, P.VOMER, P.CONCHA_L, P.CONCHA_R, P.CONDYLE_OCC, P.MASTOID_L, P.MASTOID_R]);
function cranPartAt(p, geo) {
  const S = cranium(geo);
  // added parts (condyles, septum, conchae) where they form the surface; mastoid processes; otherwise the bone label
  let best = 1e9, part0 = 0; for (const q of S.pa) { const v = q.d(p); if (v < best) { best = v; part0 = q.part; } }
  if (best > 0.8) { part0 = 0; for (const q of S.pr) if (q.part === P.MASTOID_L && q.d(p) < 1) part0 = P.MASTOID_L; }
  const b = boneAt(p, part0);
  if (NO_SUTURE.has(b) || (p[1] < -8 && p[2] < 30)) return b;                // no sutures drawn on the base
  const e = 0.55;
  for (const d of [[e, 0, 0], [-e, 0, 0], [0, e, 0], [0, -e, 0], [0, 0, e], [0, 0, -e]]) {
    const bq = boneAt(add(p, d), part0);
    if (bq !== b && !NO_SUTURE.has(bq)) return P.SUTURE;
  }
  return b;
}

// ------------------------------------------------------------------------------------------
// 5. Mandible (H coordinates, in occlusion): body along the lower arch, chin, rami, coronoid and condylar processes,
//    sockets of the lower teeth, mental foramina.
// ------------------------------------------------------------------------------------------
let MAND = null;
function mandible() {
  if (MAND) return MAND;
  const pr = [], cuts = [];
  const lz0 = LT[0].tip[2] + 1.0, R = 20, phi = 76, yBorder = (z) => -90 + Math.max(0, (82 - z)) * Math.tan(25 * DEG);
  // body: stations along the lower arch from the midline to behind the third molar
  for (const sg of [1, -1]) for (let s = 0; s <= 66; s += 3) {
    const A = archAt(s, R, phi), wide = Math.max(0, s - 26) * 0.3;
    const x = sg * (A.x + wide), z = lz0 - A.dz - 2, tang = nrm([A.t[0] * sg, 0, A.t[1]]);
    const cuspY = -52 + 2.0 + (lz0 - z) * Math.tan(OCC), top = cuspY - (s < 13 ? 10.5 : s < 20 ? 12 : 9), bot = yBorder(z);
    const th = s < 10 ? 7.2 : s < 30 ? 6.0 - (s - 10) * 0.03 : 5.4 + (s - 30) * 0.04;
    const ax = [tang, [0, 1, 0], cross(tang, [0, 1, 0])];
    pr.push(ellO([x, (top + bot) / 2, z], ax, [4.5, Math.max(6, (top - bot) / 2), th], s < 9 ? P.MENTAL : P.MAND_BODY));
  }
  pr.push(ell([0, -82.5, 86], [15, 8.5, 5.5], P.MENTAL));
  for (const sg of [1, -1]) {
    const X = 48 * sg;
    pr.push(slab([[20, -62], [14, -40], [11, -18], [17, -16], [23, -24], [31, -24.5], [40, -13], [43, -24], [44.5, -40], [44, -50], [34, -60], [25, -64.5]], X, 3.0, 1.5, P.RAMUS));
    pr.push(capsule([49.5 * sg, -18, 13.5], [50 * sg, -10, 13], 3.6, 4.0, P.MAND_CONDYLE));
    pr.push(ell([TMJ.c[0] * sg, TMJ.c[1], TMJ.c[2]], TMJ.r, P.MAND_CONDYLE));
    pr.push(ell([45.5 * sg, -15, 38.5], [2.5, 4.5, 4], P.CORONOID));
    // angle and the posterior body joining the ramus
    pr.push(ellO([45 * sg, -58.5, 25], [nrm([-0.25 * sg, 0, 1]), [0, 1, 0], nrm([1 * sg, 0, 0.25])], [9, 5.5, 4], P.RAMUS));
  }
  // lower sockets and mental foramina
  const lb = sphereOf(boundOf(LT.flatMap((t) => t.prims)));
  cuts.push({ c: lb.c, R: lb.R + 1, d: (p) => lowerD(p) - HEAD.pdl });
  for (const sg of [1, -1]) cuts.push(capsule([26 * sg, -71, 74], [20 * sg, -71, 72.5], 1.6, 1.6, 0));
  const make = (L) => (p) => carve(uni(L.pr, p, 3), L.cuts, p), lists = { pr, cuts };
  const partAt = (p) => { let best = 1e9, part = P.MAND_BODY; for (const q of pr) { const v = q.d(p); if (v < best) { best = v; part = q.part; } }
    if (part === P.RAMUS && p[1] > -20 && p[2] > 33) return P.CORONOID; return part; };
  MAND = { full: make(lists), make, lists, partAt, pr, box: [-62, -96, 6, 62, 2, 96] };
  return MAND;
}

// ------------------------------------------------------------------------------------------
// 6. Compile. Element frames: world-aligned at rest; origin = the joint centre the element turns about (CRANIUM and
//    TEETH_UPPER: the atlanto-occipital axis; MANDIBLE and TEETH_LOWER: the midpoint of the condyles' hinge axis in
//    occlusion). el.H = the element origin in H coordinates; local + el.H = H (in the construction pose).
// ------------------------------------------------------------------------------------------
// a grid of chunks over the bounding box; each chunk evaluates only the primitives and cuts whose bounding spheres reach it
function chunked(S, cell, pad) {
  const box = S.box, n = [0, 1, 2].map((i) => Math.max(1, Math.round((box[i + 3] - box[i]) / cell))), chunks = [];
  const near = (q, b) => { let e = 0; for (let i = 0; i < 3; i++) { const v = Math.max(b[i] - q.c[i], 0, q.c[i] - b[i + 3]); e += v * v; } return Math.sqrt(e) <= q.R + pad; };
  for (let a = 0; a < n[0]; a++) for (let b = 0; b < n[1]; b++) for (let c = 0; c < n[2]; c++) {
    const ix = [a, b, c], bb = [0, 1, 2].map((i) => box[i] + ((box[i + 3] - box[i]) * ix[i]) / n[i] - 0.5).concat([0, 1, 2].map((i) => box[i] + ((box[i + 3] - box[i]) * (ix[i] + 1)) / n[i] + 0.5));
    const L = {}; for (const [k, v] of Object.entries(S.lists)) L[k] = v.filter((q) => near(q, bb));
    if (!L.pr.length && !(L.pz || []).length && !(L.pa || []).length) continue;
    chunks.push({ box: bb, f: S.make(L) });
  }
  return chunks;
}
const CHUNKS = {};
function compile(el) {
  const O = el.H, toH = (x, y, z) => [x + O[0], y + O[1], z + O[2]], toL = (b) => [b[0] - O[0], b[1] - O[1], b[2] - O[2], b[3] - O[0], b[4] - O[1], b[5] - O[2]];
  let S, partAt;
  if (el.part === "cranium") { S = cranium(el.geo); partAt = (p) => cranPartAt(p, el.geo); }
  else if (el.part === "mandible") { S = mandible(); partAt = S.partAt; }
  else {
    const T = el.part === "teethUpper" ? UT : LT, prims = T.flatMap((t) => t.prims);
    S = { lists: { pr: prims }, make: (L) => (p) => { let d = 1e9; for (const q of L.pr) { if (len(sub(p, q.c)) - q.R > d) continue; const v = q.d(p); if (v < d) d = v; } return d; }, box: boundOf(prims) };
    S.full = S.make(S.lists); partAt = (p) => toothPartAt(T, p);
  }
  const CK = CHUNKS[el.part] || (CHUNKS[el.part] = chunked(S, el.part === "cranium" ? 36 : 30, 4.5));
  // the cranium and mandible are bilaterally symmetric by construction, but a smooth union depends on the order of its
  // primitives (left before right): evaluate the left half and mirror it, so both sides are exactly alike. The chunk grid
  // is symmetric about the midline (an even number of cells), so a right-side chunk uses its left-side mirror.
  const sym = el.part === "cranium" || el.part === "mandible", fold = sym ? (p) => (p[0] < 0 ? [-p[0], p[1], p[2]] : p) : (p) => p;
  const full = S.full, mir = (c) => { if (!sym || (c.box[0] + c.box[3]) / 2 >= 0) return c;
    return CK.find((q) => Math.abs(q.box[0] + c.box[3]) < 1e-6 && Math.abs(q.box[1] - c.box[1]) < 1e-6 && Math.abs(q.box[2] - c.box[2]) < 1e-6) || c; };
  return { sdf: (x, y, z) => full(fold(toH(x, y, z))), partAt: (x, y, z) => partAt(toH(x, y, z)), box: toL(S.box),
    chunks: CK.map((c) => { const f = mir(c).f; return { box: toL(c.box), sdf: (x, y, z) => f(fold(toH(x, y, z))) }; }) };
}
C.registerKind && C.registerKind("head", compile);

// ------------------------------------------------------------------------------------------
// 7. Kinematics.
//    Atlanto-occipital: nod (flexion +, chin down) about the transverse axis of the condyles' curvature; side tilt
//    (+ = to the subject's left) about an anteroposterior axis through the coronal curvature centre of the condyle on the
//    side of the tilt. One elliptical envelope for both.
//    Temporomandibular: hinge rotation α about the line through both condyle centres and translation t of each condyle
//    down the eminence. Opening: pure rotation up to HEAD.hinge degrees, then rotation with translation (to HEAD.tMax at
//    the full range); protrusion: both condyles forward; side shift: the condyle of the other side moves forward and the
//    working-side condyle shifts sideways only as much as the rigid mandible needs (Bennett shift). The lower teeth are
//    guided over the upper teeth (incisal and canine guidance): the hinge opens as much as needed to keep 0.3 mm of
//    clearance.
// ------------------------------------------------------------------------------------------
const C0 = both((sg) => [TMJ.c[0] * sg, TMJ.c[1], TMJ.c[2]]);   // [left, right]
const MID0 = lerp(C0[0], C0[1], 0.5), D0 = len(sub(C0[0], C0[1]));
// mandible transform in H coordinates from (alpha degrees, tL, tR mm)
function jawT(alpha, tL, tR) {
  let PL = add(C0[0], mul(PATH, tL)), PR = add(C0[1], mul(PATH, tR));
  const dyz = Math.hypot(PL[1] - PR[1], PL[2] - PR[2]), dx = Math.sqrt(Math.max(0, D0 * D0 - dyz * dyz));
  if (tL >= tR) PR = [PL[0] - dx, PR[1], PR[2]]; else PL = [PR[0] + dx, PL[1], PL[2]];
  const xp = nrm(sub(PL, PR)), R1 = rotTo([1, 0, 0], xp), R = mm(axisAngle(xp, alpha * DEG), R1), mid = lerp(PL, PR, 0.5);
  return { R, t: sub(mid, mv(R, MID0)), PL, PR };
}
const tOpen = (alpha) => (alpha <= HEAD.hinge ? 0 : HEAD.tMax * Math.min(1, (alpha - HEAD.hinge) / (OPEN.full - HEAD.hinge)));
const incU = () => lerp(UT[0].tip, UT[8].tip, 0.5), incL = () => lerp(LT[0].tip, LT[8].tip, 0.5);
const OPEN = { full: 30 };
// vertical drop of the lower incisal point relative to occlusion
const dropAt = (alpha, t = tOpen(alpha)) => { const T = jawT(alpha, t, t); return incL()[1] - app(T, incL())[1]; };
(function calibrate() {
  // full opening: interincisal opening (lower edge below the upper edge) of ROM.jaw.opening at the full hinge angle
  const over = incL()[1] - incU()[1];
  let lo = 15, hi = 50;
  for (let i = 0; i < 40; i++) { OPEN.full = (lo + hi) / 2; if (dropAt(OPEN.full) - over < ROM.jaw.opening) lo = OPEN.full; else hi = OPEN.full; }
  OPEN.overbite = over;
  // rest: lower incisors HEAD.freeway below occlusion (pure hinge)
  lo = 0; hi = HEAD.hinge;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (dropAt(m, 0) < HEAD.freeway) lo = m; else hi = m; }
  OPEN.rest = lo;
})();
// hinge angle for an opening change (mm, relative to rest; negative closes towards occlusion)
function alphaForOpen(o) {
  if (!o) return OPEN.rest;
  const target = HEAD.freeway + o;
  if (target <= 0) return 0;
  let lo = 0, hi = OPEN.full + 10;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (dropAt(m) < target) lo = m; else hi = m; }
  return lo;
}
// lower crown sample points (occlusal parts) for the guidance test
const GUIDE = LT.flatMap((t) => crownSamples(t, 3));
function teethGap(T) { let g = 1e9; for (const p of GUIDE) { const q = app(T, p); if (Math.abs(q[1] + 50) > 22) continue; g = Math.min(g, upperD(q)); } return g; }
function limits() {
  const r = ROM.ao, j = ROM.jaw;
  return { nod: [-r.extension * K, r.flexion * K], tilt: [-r.lateral * K, r.lateral * K],
    open: [-HEAD.freeway, j.opening * K - (HEAD.freeway - OPEN.overbite)], protrude: [0, j.protrusion * K], side: [-j.lateral * K, j.lateral * K] };
}
const ZERO_HEAD = () => ({ nod: 0, tilt: 0, open: 0, protrude: 0, side: 0 });
const headZero = (h) => !h || Object.values(h).every((v) => !v);
function solveInput(a) {
  a = { ...ZERO_HEAD(), ...(a || {}) };
  const L = limits(), v = {};
  for (const k of Object.keys(L)) v[k] = clampN(a[k], L[k][0], L[k][1]);
  // atlanto-occipital envelope: |(nod, tilt) / limits| ≤ 1
  const e = Math.hypot(v.nod / (v.nod >= 0 ? L.nod[1] : -L.nod[0]), v.tilt / L.tilt[1]);
  if (e > 1) { v.nod /= e; v.tilt /= e; }
  // jaw envelope: protrusion and side shift share the condyles' travel
  const ej = Math.hypot(v.protrude / L.protrude[1], v.side / L.side[1]);
  if (ej > 1) { v.protrude /= ej; v.side /= ej; }
  v.envelope = { ao: Math.min(1, e), jaw: Math.min(1, ej) };
  return v;
}
// translation needed for a protrusion (incisal forward movement, mm) and a side shift (incisal lateral movement, mm)
const incRest = () => app(jawT(OPEN.rest, 0, 0), incL());
function tForProtrude(p) { const z0 = incRest()[2]; let lo = 0, hi = HEAD.tMax; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; const T = jawT(OPEN.rest, m, m); if (app(T, incL())[2] - z0 < p) lo = m; else hi = m; } return lo; }
function tForSide(s) {
  const a = Math.abs(s); let lo = 0, hi = HEAD.tMax;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; const T = s > 0 ? jawT(OPEN.rest, 0, m) : jawT(OPEN.rest, m, 0); if (Math.abs(app(T, incL())[0] - incRest()[0]) < a) lo = m; else hi = m; }
  return lo;
}
// jaw angles from the solved input
function jawAngles(v) {
  const a0 = alphaForOpen(v.open), to = tOpen(a0), tp = v.protrude ? tForProtrude(v.protrude) : 0, ts = v.side ? tForSide(v.side) : 0;
  const tL = Math.min(HEAD.tMax, to + tp + (v.side < 0 ? ts : 0)), tR = Math.min(HEAD.tMax, to + tp + (v.side > 0 ? ts : 0));
  let alpha = a0;
  if ((tp || ts || v.open < 0) && teethGap(jawT(alpha, tL, tR)) < 0.3) {
    let lo = alpha, hi = alpha + 25;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (teethGap(jawT(m, tL, tR)) < 0.3) lo = m; else hi = m; }
    alpha = hi;
  }
  return { alpha, tL, tR, guided: alpha - a0 };
}
// atlanto-occipital transform in H coordinates (rest = identity)
function aoT(geo, nod, tilt) {
  const A = AO_H, Rn = axisAngle([1, 0, 0], nod * DEG), Tn = about(Rn, A);
  if (!tilt) return Tn;
  const sg = tilt > 0 ? 1 : -1, piv = add(geo.ao.tiltPivot, [0, 0, 0]); piv[0] *= sg;
  return comp(Tn, about(axisAngle([0, 0, 1], -tilt * DEG), piv));
}

// ------------------------------------------------------------------------------------------
// 8. Build and pose.
// ------------------------------------------------------------------------------------------
// The atlas fixes the head frame: its superior facets (approved) give the condyles' axis and curvature.
function aoGeometry(c1) {
  const at = c1.atlas, Rc = c1.R || [[1, 0, 0], [0, Math.cos(c1.psi), -Math.sin(c1.psi)], [0, Math.sin(c1.psi), Math.cos(c1.psi)]];
  const W = (l) => add(mv(Rc, l), c1.o);
  const facetC = [at.lmX - 2, at.lmH / 2 + 3.4, at.lmZ], fr = [6.5, 4.2, 10];                // the atlas' superior facet (spine-core)
  const bottomL = [facetC[0], facetC[1] - fr[1], facetC[2]], rSag = fr[2] * fr[2] / fr[1], rCor = fr[0] * fr[0] / fr[1];
  const axisW = W([0, bottomL[1] + rSag, facetC[2]]);
  const O_H = sub(axisW, AO_H);                                                            // head frame origin (world)
  const down = mv(Rc, [0, -1, 0]), tiltPivotW = W([facetC[0], bottomL[1] + rCor, facetC[2]]);
  return { O_H, ao: { xc: facetC[0], rBottom: rSag, tube: rCor, dir: down, tiltPivot: sub(tiltPivotW, O_H), axisW } };
}
function build(spine) {
  const c1 = spine.els.find((e) => e.id === "C1"), geo = aoGeometry(c1), O = geo.O_H;
  const W = (h) => add(h, O), Tr = jawT(OPEN.rest, 0, 0);
  const els = [
    { kind: "head", part: "cranium", id: "CRANIUM", name: "Cranium", region: "skull", side: "M", H: AO_H.slice(), o: W(AO_H), R: I3(), psi: 0, geo,
      joint: { atlantoOccipital: "C1", temporomandibular: "MANDIBLE" }, note: "21 fused bones: frontal, parietals, temporals, occipital, sphenoid, ethmoid, nasals, maxillae, zygomatics, lacrimals, palatines, inferior nasal conchae, vomer" },
    { kind: "head", part: "teethUpper", id: "TEETH_UPPER", name: "Upper teeth", region: "teeth", side: "M", H: AO_H.slice(), o: W(AO_H), R: I3(), psi: 0, geo, follows: "CRANIUM" },
    { kind: "head", part: "mandible", id: "MANDIBLE", name: "Mandible", region: "jaw", side: "M", H: MID0.slice(), o: W(app(Tr, MID0)), R: Tr.R, psi: 0, geo },
    { kind: "head", part: "teethLower", id: "TEETH_LOWER", name: "Lower teeth", region: "teeth", side: "M", H: MID0.slice(), o: W(app(Tr, MID0)), R: Tr.R, psi: 0, geo, follows: "MANDIBLE" },
  ];
  return { els, O_H: O, geo, rom: ROM, refs: REFS, open: { ...OPEN } };
}
// Posed head elements: c1T = the atlas' rigid motion from rest (world), a = pose.head. Returns element transforms and
// readouts.
function poseHead(restEls, c1T, a) {
  const v = solveInput(a), cr = restEls.find((e) => e.part === "cranium"), geo = cr.geo, O = geo.O_H;
  const toW = { R: I3(), t: O }, toH = { R: I3(), t: mul(O, -1) };
  const Tao = aoT(geo, v.nod, v.tilt), Tsk = comp(c1T, comp(toW, comp(Tao, toH)));     // world rest → world posed (cranium)
  const j = jawAngles(v), Tj = jawT(j.alpha, j.tL, j.tR), Tm = comp(Tsk, comp(toW, comp(Tj, toH)));   // world closed → world posed (mandible)
  const out = {};
  for (const el of restEls) {
    if (el.kind !== "head") continue;
    const T = el.part === "cranium" || el.part === "teethUpper" ? Tsk : Tm, Hw = add(el.H, O);
    out[el.id] = { o: app(T, Hw), R: el.part === "cranium" || el.part === "teethUpper" ? Tsk.R : Tm.R };
  }
  const iu = app(Tj, incU()), il = app(Tj, incL()), iu0 = incU(), il0 = app(jawT(OPEN.rest, 0, 0), incL());
  return { els: out, input: v, jaw: { alpha: j.alpha, tL: j.tL, tR: j.tR, guided: j.guided, opening: iu0[1] - il[1], protrusion: il[2] - il0[2], lateral: il[0] - il0[0], gap: teethGap(Tj) },
    ao: { nod: v.nod, tilt: v.tilt }, T: { skull: Tsk, jaw: Tm } };
}

const API = { P, LM, HEAD, ROM, REFS, TMJ, PATH, AO_H, UT, LT, OPEN, LINE_PARTS, build, compile, poseHead, solveInput, limits, ZERO_HEAD, headZero,
  jawT, jawAngles, aoT, teethGap, upperD, lowerD, cranium, mandible, boneAt, incU, incL, alphaForOpen, aoGeometry, TOOTH_NAMES, fdi, toothPart };
if (NODE) module.exports = API;
else root.HeadCore = API;
})(typeof self !== "undefined" ? self : this);
