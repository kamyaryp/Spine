// Leg core: both lower limbs — femur, patella, tibia, fibula, 7 tarsal bones, 5 metatarsals, 14 phalanges and the two
// hallux sesamoids per side — with their joints, reference ranges and the forward kinematics of the limb.
// Units: mm. Character space as everywhere: x = subject's left, y = up (floor 0), z = anterior.
//
// Construction. Every bone of the LEFT leg is built in one construction frame G: origin at the hip joint centre (centre of
// the acetabulum and femoral head, from the approved pelvis), world axes, the leg in relaxed standing (feet hip-width
// apart: the mechanical axis hip → knee → ankle is vertical; knee straight; foot flat, toes out 7°). The foot is drawn in a
// foot frame (origin at the ankle centre, u lateral, v up, w along the foot) turned out by the foot angle. Each element's
// local frame is G translated to the element's joint centre, so a rest or posed element is one rigid transform of G. The
// right leg is the exact mirror. Stable IDs, e.g. FEMUR_L, PATELLA_L, TIBIA_L, FIBULA_L, TALUS_L, CALCANEUS_L, NAVICULAR_L,
// CUBOID_L, CUN1_L … CUN3_L, MT1_L … MT5_L, PPT1_L … PPT5_L, MPT2_L … MPT5_L, DPT1_L … DPT5_L, SESF_M_L, SESF_L_L.
//
// Joints are rotations about the centres of curvature of their articular surfaces, and the opposing surfaces are carved
// from the same centres, so a joint space stays the same through its range: hip (head sphere), knee (femoral condyles as
// cylinders about the flexion axis), patellofemoral (trochlea as a spool about the patellar track centre), ankle
// (talar trochlea as a cylinder about the oblique talocrural axis; malleolar facets as planes across it), subtalar
// (posterior facet as a cylinder about the oblique subtalar axis, talar head as a sphere on the axis), MTP (metatarsal head
// sphere), IP (condylar spools).
(function (root) {
"use strict";
const NODE = typeof module !== "undefined" && module.exports;
const C = NODE ? require("./spine-core.js") : root.SpineCore;
const Pv = NODE ? require("./pelvis-core.js") : root.PelvisCore;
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
const rotvec = (w) => { const a = len(w); return a < 1e-12 ? I3() : axisAngle(w, a); };
const ID = () => ({ R: I3(), t: [0, 0, 0] });
const comp = (A, B) => ({ R: mm(A.R, B.R), t: add(mv(A.R, B.t), A.t) });
const app = (A, p) => add(mv(A.R, p), A.t);
const about = (R, p) => ({ R, t: sub(p, mv(R, p)) });
const MIR = [[-1, 0, 0], [0, 1, 0], [0, 0, 1]];
const mirT = (T) => ({ R: mm(MIR, mm(T.R, MIR)), t: mv(MIR, T.t) });
const R0 = (k, a) => axisAngle(k, a * DEG);

// ---------- parts (continue the skeleton's numbering after the arms, 64–100) ----------
const P = { FEM_HEAD: 101, FEM_NECK: 102, GREATER_TROCH: 103, LESSER_TROCH: 104, FEM_SHAFT: 105, MED_CONDYLE: 106, LAT_CONDYLE: 107,
  TROCHLEA: 108, NOTCH: 109, PATELLA: 110, TIB_MED: 111, TIB_LAT: 112, EMINENCE: 113, TIB_TUB: 114, TIB_SHAFT: 115, MED_MALL: 116,
  TIB_DISTAL: 117, FIB_HEAD: 118, FIB_SHAFT: 119, LAT_MALL: 120, TALUS_DOME: 121, TALUS_HEAD: 122, CALC_TUBER: 123, CALC_BODY: 124,
  NAVICULAR: 125, CUBOID: 126, CUN_MED: 127, CUN_INT: 128, CUN_LAT: 129, MT_BASE: 130, MT_SHAFT: 131, MT_HEAD: 132, MT5_TUB: 133,
  TPH_BASE: 134, TPH_SHAFT: 135, TPH_HEAD: 136, TPH_TUFT: 137, SESAMOID: 138 };
Object.assign(C.PART_NAMES, { 101: "Head of femur", 102: "Neck of femur", 103: "Greater trochanter", 104: "Lesser trochanter",
  105: "Shaft of femur (linea aspera)", 106: "Medial condyle and epicondyle", 107: "Lateral condyle and epicondyle", 108: "Patellar surface (trochlea)",
  109: "Intercondylar fossa", 110: "Patella", 111: "Medial tibial condyle (plateau)", 112: "Lateral tibial condyle (plateau)", 113: "Intercondylar eminence",
  114: "Tibial tuberosity", 115: "Shaft of tibia (anterior border)", 116: "Medial malleolus", 117: "Distal tibia (plafond, fibular notch)",
  118: "Head of fibula", 119: "Shaft of fibula", 120: "Lateral malleolus", 121: "Talus (trochlea and body)", 122: "Talus (neck and head)",
  123: "Calcaneal tuberosity", 124: "Calcaneus (body, sustentaculum tali)", 125: "Navicular", 126: "Cuboid", 127: "Medial cuneiform",
  128: "Intermediate cuneiform", 129: "Lateral cuneiform", 130: "Base of metatarsal", 131: "Shaft of metatarsal", 132: "Head of metatarsal",
  133: "Tuberosity of fifth metatarsal", 134: "Base of phalanx (toe)", 135: "Shaft of phalanx (toe)", 136: "Head of phalanx (toe)",
  137: "Tuberosity of distal phalanx (toe)", 138: "Sesamoid bone (hallux)" });

// ------------------------------------------------------------------------------------------
// 1. Reference data. Adult female, scaled toward 183 cm where a stature effect is expected.
//    Heights from the floor (Drillis & Contini 1966): knee 0.285 H, ankle 0.039 H. The hip joint centre is the approved
//    pelvis' (951.6 mm), so the knee flexion axis is set at 510 mm (0.279 H): the femur then measures ≈ 487 mm head to
//    condyles (26.6 % of stature; female long-bone ratios ≈ 26.6–27 %, Trotter & Gleser 1952 / Feldesman 1992) and the
//    tibia ≈ 410 mm (22.4 %; ≈ 22 %). Femoral head Ø 47 mm (the approved socket), neck–shaft angle 127° and anteversion 13°
//    (female means ≈ 127–130° and 13–15°), bicondylar width ≈ 79 mm, condyles r ≈ 21.5 mm about the flexion axis.
//    Patella 43 × 42 × 21 mm, patellar tendon ≈ 48 mm (Insall–Salvati ratio ≈ 1). Ankle (talocrural) axis through the
//    malleolar tips, 8° down laterally and 20° posterior laterally (Inman 1976); subtalar axis 42° up from the sole and
//    23° medial to the foot's long axis (Inman 1976). Foot 275 mm long (0.15 H), toes out 7°; heel pad ≈ 19 mm, forefoot
//    pad ≈ 10 mm (bones are kept off the floor by the soft tissue, which is not built).
// ------------------------------------------------------------------------------------------
const REFS = [
  "Trotter & Gleser 1952, Am J Phys Anthropol 10:463; Feldesman et al. 1990/1992 (femur and tibia length relative to stature)",
  "Drillis & Contini 1966 / Winter 2009, Biomechanics and Motor Control of Human Movement (knee 0.285 H, ankle 0.039 H, foot 0.152 H)",
  "Standring, Gray's Anatomy 42e (femur, patella, tibia, fibula, tarsus, metatarsus, phalanges, joints)",
  "Inman 1976, The Joints of the Ankle (talocrural axis through the malleolar tips; subtalar axis 42° / 23°)",
  "Yoshioka et al. 1987/1989; Kingsley & Olmsted 1948 (femoral neck–shaft angle and anteversion; female means)",
  "Insall & Salvati 1971 (patellar tendon length ≈ patella length)",
  "American Academy of Orthopaedic Surgeons 1965 / Greene & Heckman 1994; Roaas & Andersson 1982 (hip, knee and ankle ranges)",
  "Milgrom et al. 1985, Foot Ankle (subtalar inversion ≈ 22–32° by the AAOS technique); eversion ≈ 5–10° in most reports",
  "Norkin & White, Measurement of Joint Motion (toes: hallux MTP extension ≈ 70°, flexion ≈ 45°; lesser MTP ≈ 40°; IP flexion ≈ 50–80°)",
  "Prichasuk 1994; Uzel et al. 2006 (heel pad ≈ 17–19 mm, forefoot pad ≈ 10 mm)",
];
const LEG = { kneeH: 510, ankleH: 75, footOut: 7, headR: 23.5, neckShaft: 127, anteversion: 13, neckLen: 47,
  ankleAxis: { down: 8, back: 20 },
  // clearance caps (open review points). External rotation: with the hip straight the femoral neck meets the approved
  // pelvis' bone at the inferoposterior acetabular margin after ≈ 12°; flexion or abduction frees it (full range from ≈ 40°
  // flexion or 25° abduction), extension tightens it. Adduction: a straight leg meets the other leg after ≈ 5°; it may cross
  // in front of it from ≈ 45° of flexion (behind it the lesser trochanter meets the ischium).
  erCap: { neutral: 12, freeFlex: 40, freeAbd: 25 }, addCap: { neutral: 5, freeFlex: 45 }, subtalarAxis: { up: 42, medial: 23 }, tarsalGap: 1.0,
  restGap: { knee: 3.0, pf: 1.5, ankle: 1.5, malleolus: 1.5, subtalar: 1.5, tn: 1.5, mtp: 1.5, ip: 1.2 } };
// Active ranges, degrees from the clinical zero (standing). Controls reach 85 % of them, like everywhere else in the rig.
const ROM = {
  hip: { flexion: 120, extension: 30, abduction: 45, adduction: 30, internal: 45, external: 45 },
  knee: { flexion: 135 },
  ankle: { dorsiflexion: 20, plantarflexion: 50 },
  subtalar: { inversion: 25, eversion: 10 },
  toes: { hallux: { mtpExt: 70, mtpFlex: 45, ip: 75 }, lesser: { mtpExt: 40, mtpFlex: 40, pip: 60, dip: 45 } },
  approx: "AAOS mean active ranges; subtalar and toe ranges vary between reports (the values used are mid-range); the toe " +
    "split of the curl control into joints is an approximation; the knee is a hinge about a fixed axis (no screw-home " +
    "rotation or femoral roll-back); the midfoot (Chopart, Lisfranc) is rigid",
  refs: REFS,
};
const K = 0.85;

// ------------------------------------------------------------------------------------------
// 2. Key points of the left leg (G coordinates, origin at the hip joint centre)
// ------------------------------------------------------------------------------------------
const HJ = Pv.PELVIS.hjc;
const FLOOR = -HJ[1];
const KNEE = [0, LEG.kneeH - HJ[1], 0];                          // knee flexion axis centre (between the condyles)
const ANK = [0, LEG.ankleH - HJ[1], 0];                          // ankle centre (on the talocrural axis, centre of the trochlea)
const KAX = [1, 0, 0];                                            // knee flexion axis (horizontal, lateral)
const AAX = (() => { const d = LEG.ankleAxis.down * DEG, b = LEG.ankleAxis.back * DEG; return nrm([Math.cos(d) * Math.cos(b), -Math.sin(d), -Math.cos(d) * Math.sin(b)]); })();
// foot frame: u lateral, v up, w along the foot (out-toed by footOut)
const fo = LEG.footOut * DEG, FL = [Math.cos(fo), 0, -Math.sin(fo)], FU = [0, 1, 0], FW = [Math.sin(fo), 0, Math.cos(fo)];
const FD = (u, v, w) => add(add(mul(FL, u), mul(FU, v)), mul(FW, w));
const FT = (u, v, w) => add(ANK, FD(u, v, w));
const FAX = [FL, FU, FW];
// subtalar axis: anteromedial-dorsal from the posterolateral-plantar calcaneus, through the centre of the talar head
const STAX = (() => { const a = LEG.subtalarAxis.up * DEG, m = LEG.subtalarAxis.medial * DEG; return nrm(FD(-Math.sin(m) * Math.cos(a), Math.sin(a), Math.cos(m) * Math.cos(a))); })();
const THEAD = FT(-11, -20, 30), THEAD_R = 12;
// posterior talocalcaneal facet: part of a sphere centred on the subtalar axis (calcaneus convex, talus concave), so that
// rotation about the axis keeps the joint space
// (centre: the point of the axis under the facet, so the cap faces up)
const FACET = (() => { const F = FT(3, -25, -8), c = add(THEAD, mul(STAX, dot(sub(F, THEAD), FW) / dot(STAX, FW)));
  const d = sub(F, c); return { c, r: len(d), u: nrm(d) }; })();
// the facet is the cap of that sphere within 38° of its centre line (≈ 25 × 25 mm)
const inFacet = (p) => { const q = sub(p, FACET.c), l = len(q); return l < FACET.r + 14 && dot(q, FACET.u) > Math.cos(38 * DEG) * l; };
// patellofemoral: the patella glides on a spool about the track centre CT (trochlear groove, medial and lateral facets)
const CT = add(KNEE, [0, 4, 5]);
const TROCH = [{ x: [-28, -4], r: 27 }, { x: [-5, 7], r: 24.5 }, { x: [6, 31], r: 28.5 }];
const PAT0 = 20;                                                  // patella centre angle above the anterior direction at rest
const yP = KNEE[1] - 21.5 - LEG.restGap.knee;                    // tibial plateau
const yPl = ANK[1] + 20 + LEG.restGap.ankle;                     // tibial plafond
const TUB = [3, yP - 26, 27];                                     // patellar tendon insertion on the tibial tuberosity

// ---------- primitives (G coordinates) ----------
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
const fell = (u, v, w, r, part) => ellO(FT(u, v, w), FAX, r, part);          // ellipsoid in foot axes
const sph = (c, r, part) => ({ c, R: r + 1, part, d: (p) => len(sub(p, c)) - r });
function cyl(a, b, r, part, round = 0.8) {
  const ab = sub(b, a), L = len(ab), u = mul(ab, 1 / L), m = lerp(a, b, 0.5);
  return { c: m, R: L / 2 + r + 1, part, d(p) {
    const q = sub(p, m), h = dot(q, u), rr = len(sub(q, mul(u, h)));
    const dx = rr - (r - round), dy = Math.abs(h) - (L / 2 - round);
    return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - round; } };
}
// a primitive limited to a region (region(p) > 0 outside)
const within = (q, region) => ({ ...q, d: (p) => Math.max(q.d(p), region(p)) });
const frame = (d, hint) => { const n = nrm(sub(hint, mul(d, dot(hint, d)))); return { d, n, k: cross(d, n) }; };
function smin(a, b, k) { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b * (1 - h) + a * h - k * h * (1 - h); }
const cutSphere = (c, r) => (p) => len(sub(p, c)) - r;
const cutCapsule = (a, b, r) => { const q = capsule(a, b, r, r, 0); return (p) => q.d(p); };
// distance from an axis line (point o, unit direction u)
const axisDist = (p, o, u) => { const q = sub(p, o); return len(sub(q, mul(u, dot(q, u)))); };
const axial = (p, o, u) => dot(sub(p, o), u);

// ------------------------------------------------------------------------------------------
// 3. Bones (left side, G coordinates). Each: { id, name, region, seg, pivot, prims, cuts, trims, k }
// ------------------------------------------------------------------------------------------
const BONES = [];
const bone = (o) => { BONES.push({ cuts: [], trims: [], k: 1.6, ...o }); };

// femoral neck: from the head centre toward the shaft (lateral, down, back), at the neck–shaft angle and anteversion
const NECK = (() => {
  const shaftDown = nrm([-0.105, -0.995, 0]), ang = LEG.neckShaft * DEG;
  // in the frontal plane: the head direction makes the neck–shaft angle with the shaft (pointing down)
  let best = null; for (let f = 0; f <= 90; f += 0.01) { const v = [-Math.sin(f * DEG), Math.cos(f * DEG), 0]; const e = Math.abs(dot(v, shaftDown) - Math.cos(ang)); if (!best || e < best.e) best = { e, f }; }
  const f = best.f * DEG, a = LEG.anteversion * DEG;
  return nrm([-Math.sin(f) * Math.cos(a), Math.cos(f), Math.sin(f) * Math.sin(a)]);   // toward the head: medial, up, forward
})();
const S0 = mul(NECK, -LEG.neckLen);                               // neck axis meets the shaft axis
const SHAFT_AT = (y) => { const t = (y - S0[1]) / (KNEE[1] + 40 - S0[1]); return [S0[0] * (1 - t), y, S0[2] * (1 - t) + 7 * Math.sin(Math.PI * Math.max(0, Math.min(1, t)))]; };
// trochlea (patellar surface): spool about CT, limited to the front; over the notch only above the tibial eminence
const trochPrims = () => TROCH.map((s, i) => within(cyl(add(CT, [s.x[0] - CT[0], 0, 0]), add(CT, [s.x[1] - CT[0], 0, 0]), s.r, P.TROCHLEA, i === 1 ? 3 : 8),
  // the patellar surface covers the front of the femur down to ≈ 55° below the track centre; below that the condyles carry
  // the patella in deep flexion
  (p) => Math.max(KNEE[2] - 4 - p[2], (CT[1] - p[1]) * Math.cos(55 * DEG) - (p[2] - CT[2]) * Math.sin(55 * DEG),
    i === 1 ? Math.min(KNEE[1] - 8 - p[1], KNEE[2] + 12 - p[2]) : -1e9)));
const trochCuts = (g) => TROCH.map((s) => { const c = cutCapsule(add(CT, [s.x[0] - CT[0] - 2, 0, 0]), add(CT, [s.x[1] - CT[0] + 2, 0, 0]), s.r + g);
  return (p) => (p[0] >= s.x[0] - 1 && p[0] <= s.x[1] + 1 ? c(p) : 1e9); });
function femur() {
  const r = LEG.headR, prims = [sph([0, 0, 0], r, P.FEM_HEAD)];
  // neck: oval in section (taller than it is thick, ≈ 28 × 23 mm at its waist; head–neck ratio ≈ 0.5 front to back)
  { const sup = nrm(cross(NECK, [0, 0, 1])), ant = cross(NECK, sup), NA = [NECK, sup, ant];
    prims.push(ellO(mul(NECK, -19), NA, [17, 14, 11.5], P.FEM_NECK), ellO(mul(NECK, -34), NA, [14, 17, 14], P.FEM_NECK)); }
  prims.push(ell([48, -22, -10], [12, 20, 15], P.GREATER_TROCH), ell([32, -48, -9], [19, 26, 16], P.FEM_SHAFT));
  prims.push(ell(add(SHAFT_AT(-64), [-14, 0, -11]), [7, 10, 7], P.LESSER_TROCH));
  const ys = [-40, -90, -180, -270, -340, -385], rs = [16, 14.5, 13, 13, 14, 17];
  prims.push(...chain(ys.map(SHAFT_AT), rs, P.FEM_SHAFT));
  prims.push(...chain([-100, -200, -300, -360].map((y) => add(SHAFT_AT(y), [0, 0, -10.5])), [4, 4.5, 4.5, 3.5], P.FEM_SHAFT));   // linea aspera
  // distal femur: metaphysis widening into the condyles (cylinders about the flexion axis) and epicondyles
  prims.push(ell(add(KNEE, [0, 32, 4]), [33, 28, 19], P.FEM_SHAFT));   // metaphysis; the popliteal surface stays behind the condyles
  // condyles: in the sagittal plane circles about the flexion axis (the tibial plateaus are carved from the same axis),
  // rounded in the frontal plane
  prims.push(ell(add(KNEE, [-27, 0, -1]), [14.5, 21.5, 22.5], P.MED_CONDYLE), ell(add(KNEE, [25, 0, -1]), [14, 21, 22], P.LAT_CONDYLE));
  prims.push(ell(add(KNEE, [-41, 9, -3]), [5, 10, 10], P.MED_CONDYLE), ell(add(KNEE, [38, 7, -3]), [4, 9, 9], P.LAT_CONDYLE));
  prims.push(...trochPrims());
  // intercondylar fossa: open behind and below the flexion axis between the condyles (cruciates, tibial eminence)
  const notch = (p) => Math.max(axisDist(p, KNEE, KAX) - 26, Math.abs(p[0] - KNEE[0] + 1) - 11.5);
  bone({ id: "FEMUR", name: "Femur", region: "femur", seg: "FEMUR", pivot: [0, 0, 0], prims, k: 3,
    cuts: [(p) => Math.max(notch(p), p[1] - (KNEE[1] + 3), p[2] - (KNEE[2] + 3)), cutSphere(mul(NECK, r - 2), 4)],   // + fovea capitis
    cutParts: [P.NOTCH, P.FEM_HEAD], extra: { neckAxis: NECK } });
}
// patella at rest: on the spool, PAT0 above anterior; local axes x, t (up along the patella), n (out of the spool)
const PATC = (() => { const a = PAT0 * DEG, n = [0, Math.sin(a), Math.cos(a)], t = [0, Math.cos(a), -Math.sin(a)]; return { c: add(CT, mul(n, 38.5)), n, t }; })();
const APEX0 = sub(PATC.c, mul(PATC.t, 21));
function patella() {
  const { c, n, t } = PATC;
  // anterior body, apex, and the articular back that reaches into the trochlear spool: the spool cuts give it the median
  // ridge and the medial and lateral facets
  const prims = [ellO(add(c, mul(t, 3)), [[1, 0, 0], t, n], [21, 18, 10], P.PATELLA), ellO(add(c, mul(t, -12)), [[1, 0, 0], t, n], [13, 11, 8], P.PATELLA),
    ellO(sub(c, mul(n, 5)), [[1, 0, 0], t, n], [19, 17, 11], P.PATELLA)];
  bone({ id: "PATELLA", name: "Patella", region: "patella", seg: "PATELLA", pivot: CT, prims, k: 2, cuts: trochCuts(LEG.restGap.pf), cutParts: [P.PATELLA, P.PATELLA, P.PATELLA] });
}
function tibia() {
  const prims = [];
  prims.push(ell([-1, yP - 13, -2], [36, 13, 25], P.TIB_MED), ell([-1, yP - 24, -2], [32, 16, 23], P.TIB_MED), ell([0, yP - 42, -1], [25, 26, 20], P.TIB_SHAFT));
  prims.push(capsule([-6, yP + 1, -4], [-4, yP + 8, -4], 3.6, 2, P.EMINENCE), capsule([3, yP + 1, -4], [4, yP + 7.5, -4], 3.6, 2, P.EMINENCE));
  prims.push(ell([3, yP - 34, 18], [10, 15, 7], P.TIB_TUB));
  const sh = [[-1, yP - 36, 0], [-2, yP - 120, 2], [-3, yP - 220, 1], [-3, yP - 300, 0], [-2, yP - 350, -1], [-2, yPl + 16, -1]];
  prims.push(...chain(sh, [17, 12.5, 11.5, 12, 15, 19], P.TIB_SHAFT));
  prims.push(...chain(sh.slice(1, 5).map((p, i) => add(p, [0, 0, [9.5, 9, 9.5, 11][i]])), [3.5, 3.2, 3.2, 3], P.TIB_SHAFT));   // anterior border (shin)
  prims.push(ell([-2, yPl + 12, -1], [22, 15, 20], P.TIB_DISTAL));
  prims.push(capsule([-21, yPl + 8, 3], [-24, yPl - 20, 2], 8, 4.5, P.MED_MALL));
  const g = LEG.restGap, kc = (x0, x1, r) => cutCapsule(add(KNEE, [x0, 0, 0]), add(KNEE, [x1, 0, 0]), r);
  const med = kc(-44, -13, 21.5 + g.knee), lat = kc(11, 41, 21 + g.knee);
  bone({ id: "TIBIA", name: "Tibia", region: "leg", seg: "TIBIA", pivot: KNEE, prims, k: 6,
    cuts: [(p) => (p[0] < -10 ? med(p) : 1e9), (p) => (p[0] > 8 ? lat(p) : 1e9),             // plateaus (medial concave)
      (p) => Math.max(axisDist(p, ANK, AAX) - (20 + g.ankle), Math.abs(axial(p, ANK, AAX)) - (15 + g.malleolus)),   // plafond over the talar trochlea
      (p) => (p[1] < yPl + 2 ? -(axial(p, ANK, AAX) - (-15 - g.malleolus)) : 1e9)],               // medial malleolar facet
    cutParts: [P.TIB_MED, P.TIB_LAT, P.TIB_DISTAL, P.MED_MALL], extra: {} });
  BONES[BONES.length - 1].partFix = (p) => (p[0] > 4 && p[1] > yP - 26 ? P.TIB_LAT : null);
}
function fibula() {
  const prims = [ell([31, yP - 16, -14], [10, 10, 10], P.FIB_HEAD)];
  const sh = [[30, yP - 28, -14], [28, yP - 150, -12], [25, yP - 280, -10], [25, yPl + 20, -9]];
  prims.push(...chain(sh, [7, 6, 6, 8], P.FIB_SHAFT));
  prims.push(ell([25, ANK[1] + 4, -9], [7.5, 16, 10], P.LAT_MALL), capsule([25, ANK[1] - 2, -9], [24, ANK[1] - 11, -11], 6, 4, P.LAT_MALL));
  bone({ id: "FIBULA", name: "Fibula", region: "leg", seg: "TIBIA", pivot: KNEE, prims, k: 2.4,
    cuts: [(p) => (p[1] < yPl + 6 ? axial(p, ANK, AAX) - (15 + LEG.restGap.malleolus) : 1e9)], cutParts: [P.LAT_MALL] });
}
function talus() {
  const prims = [within(cyl(sub(ANK, mul(AAX, 15)), add(ANK, mul(AAX, 15)), 20, P.TALUS_DOME, 3), (p) => -(dot(sub(p, ANK), FU) + 6))];
  prims.push(fell(0, -11, -4, [14, 15, 19], P.TALUS_DOME), fell(2, -20, -9, [13, 8, 14], P.TALUS_DOME), fell(3, -15, -22, [6, 5, 5], P.TALUS_DOME), fell(14, -18, -2, [5, 6, 6], P.TALUS_DOME));
  prims.push(capsule(FT(-4, -12, 12), sub(THEAD, FD(0, 0, 4)), 11, 10, P.TALUS_HEAD), sph(THEAD, THEAD_R, P.TALUS_HEAD));
  const gs = LEG.restGap.subtalar;
  bone({ id: "TALUS", name: "Talus", region: "tarsus", seg: "TALUS", pivot: ANK, prims, k: 2,
    cuts: [(p) => (inFacet(p) ? len(sub(p, FACET.c)) - (FACET.r + gs / 2) : 1e9)],   // posterior facet (concave)
    cutParts: [P.TALUS_DOME] });
}
function foot() {
  const gs = LEG.restGap.subtalar, b = (id, name, part, prims, extra = {}) => bone({ id, name, region: extra.region || "tarsus", seg: "FOOT", pivot: THEAD, prims, k: extra.k || 2, ...extra });
  // calcaneus: tuberosity, body, anterior process, sustentaculum tali; its posterior facet is the cylinder about the subtalar
  // axis (convex), the middle and anterior facets a sphere about the talar head
  b("CALCANEUS", "Calcaneus", P.CALC_BODY, [fell(3, -41, -45, [13, 16, 13], P.CALC_TUBER), fell(1, -50, -40, [12, 7, 13], P.CALC_TUBER),
    fell(4, -37, -16, [14, 13, 25], P.CALC_BODY), fell(3, -34, -9, [13, 11, 15], P.CALC_BODY), fell(9, -40, 10, [12, 10, 13], P.CALC_BODY), fell(-14, -31, 3, [8, 4, 9], P.CALC_BODY)],
    { k: 6, cuts: [cutSphere(THEAD, THEAD_R + gs)], cutParts: [P.CALC_BODY],
      trims: [(p) => (inFacet(p) ? len(sub(p, FACET.c)) - (FACET.r - gs / 2) : -1e9)] });
  b("NAVICULAR", "Navicular", P.NAVICULAR, [fell(-17, -22, 47, [15, 11, 8], P.NAVICULAR), fell(-30, -28, 44, [6, 6, 6], P.NAVICULAR)],
    { cuts: [cutSphere(THEAD, THEAD_R + LEG.restGap.tn)], cutParts: [P.NAVICULAR] });
  b("CUBOID", "Cuboid", P.CUBOID, [fell(16, -37, 40, [11.5, 11, 15], P.CUBOID), fell(19, -42, 50, [9, 6, 8], P.CUBOID)]);
  b("CUN1", "Medial cuneiform", P.CUN_MED, [fell(-26, -30, 62, [8, 14, 10], P.CUN_MED)]);
  b("CUN2", "Intermediate cuneiform", P.CUN_INT, [fell(-12, -24, 60, [6.5, 10, 8], P.CUN_INT)]);
  b("CUN3", "Lateral cuneiform", P.CUN_LAT, [fell(1, -27, 62, [7, 11, 9.5], P.CUN_LAT)]);
}
// metatarsal rays (foot coordinates): base, head centre, head radius, shaft radius, phalanx lengths, toe direction
const RAYS = {
  1: { base: [-25, -36, 76], head: [-31, -48, 134], rh: 10.5, sr: 6.5, ph: [31, null, 24], dir: [0.12, -0.2, 1] },
  2: { base: [-12, -31, 74], head: [-12, -55, 148], rh: 7.5, sr: 4.3, ph: [24, 11, 9], dir: [0.0, -0.08, 1] },
  3: { base: [1, -33, 74], head: [4, -56, 143], rh: 7, sr: 4.1, ph: [21, 9.5, 8.5], dir: [0.08, -0.08, 1] },
  4: { base: [12, -37, 70], head: [18, -57, 136], rh: 6.8, sr: 4, ph: [19, 8.5, 8], dir: [0.16, -0.08, 1] },
  5: { base: [24, -42, 60], head: [32, -58, 124], rh: 6.5, sr: 4.3, ph: [16, 6.5, 7.5], dir: [0.28, -0.08, 1] },
};
const TOES = [1, 2, 3, 4, 5];
const TNAME = { 1: "great toe", 2: "second toe", 3: "third toe", 4: "fourth toe", 5: "little toe" };
const TG = {};
for (const i of TOES) {
  const r = RAYS[i], d = nrm(FD(...r.dir)), fr = frame(d, FD(0, -1, 0)), g = LEG.restGap;
  const mtp = FT(...r.head), rh1 = i === 1 ? 6 : [0, 0, 3.4, 3.2, 3.0, 2.8][i], rh2 = [0, 0, 2.8, 2.6, 2.5, 2.3][i];
  const p1b = add(mtp, mul(d, r.rh + g.mtp)), j1 = add(p1b, mul(d, r.ph[0] - rh1));
  let p2b = null, j2 = null, p3b;
  if (i === 1) p3b = add(j1, mul(d, rh1 + g.ip));
  else { p2b = add(j1, mul(d, rh1 + g.ip)); j2 = add(p2b, mul(d, r.ph[1] - rh2)); p3b = add(j2, mul(d, rh2 + g.ip)); }
  TG[i] = { ...fr, base: FT(...r.base), mtp, rh: r.rh, sr: r.sr, p1b, j1, rh1, p2b, j2, rh2, p3b, tip: add(p3b, mul(d, r.ph[2])), ph: r.ph };
}
function metatarsals() {
  for (const i of TOES) {
    const g = TG[i], ax = nrm(sub(g.mtp, g.base)), f = frame(ax, FD(0, -1, 0)), A3 = [f.k, f.d, f.n];
    const b0 = add(g.base, mul(ax, 3)), e0 = sub(g.mtp, mul(ax, 4)), mid = sub(lerp(b0, e0, 0.5), mul(f.n, 1.5));
    const prims = [ellO(b0, A3, i === 1 ? [9, 8, 12] : [6, 6.5, 8.5], P.MT_BASE), ...chain([b0, mid, e0], [g.sr + 0.8, g.sr, g.sr + 0.6], P.MT_SHAFT),
      ellO(g.mtp, [g.k, g.d, g.n], [g.rh * 0.9, g.rh, g.rh], P.MT_HEAD)];   // round about the MTP flexion axis
    if (i === 5) prims.push(fell(33, -45, 55, [6, 6, 7], P.MT5_TUB));
    bone({ id: `MT${i}`, name: `Metatarsal ${["", "I (great toe)", "II", "III", "IV", "V"][i]}`, region: "metatarsus", seg: "FOOT", pivot: THEAD, prims, k: 1.6 });
  }
}
function toes() {
  const gp = LEG.restGap;
  for (const i of TOES) {
    const g = TG[i], { d, n, k } = g, A3 = [k, d, n];
    const pr1 = i === 1 ? 7 : [0, 0, 3.8, 3.6, 3.4, 3.3][i], b1 = add(g.p1b, mul(d, i === 1 ? 4 : 3));
    const pp = [ellO(b1, A3, [pr1 + (i === 1 ? 2.5 : 1.6), i === 1 ? 4.5 : 3.2, pr1 + 1], P.TPH_BASE),
      ...chain([b1, sub(lerp(b1, g.j1, 0.5), mul(n, 0.3)), sub(g.j1, mul(d, 2))], [pr1, pr1 - 0.8, pr1 - 0.4], P.TPH_SHAFT),
      capsule(sub(g.j1, mul(k, g.rh1 * 0.55)), add(g.j1, mul(k, g.rh1 * 0.55)), g.rh1, g.rh1, P.TPH_HEAD)];
    bone({ id: `PPT${i}`, name: `Proximal phalanx, ${TNAME[i]}`, region: "toes", seg: `PPT${i}`, pivot: g.mtp, prims: pp,
      cuts: [cutSphere(g.mtp, g.rh + gp.mtp)], cutParts: [P.TPH_BASE], k: 1.1 });
    if (i !== 1) {
      const b2 = add(g.p2b, mul(d, 2.2)), pr2 = [0, 0, 3.0, 2.8, 2.7, 2.5][i];
      const mp = [ellO(b2, A3, [pr2 + 1.4, 2.4, pr2 + 0.6], P.TPH_BASE), capsule(b2, sub(g.j2, mul(d, 1.2)), pr2, pr2 - 0.2, P.TPH_SHAFT),
        capsule(sub(g.j2, mul(k, g.rh2 * 0.55)), add(g.j2, mul(k, g.rh2 * 0.55)), g.rh2, g.rh2, P.TPH_HEAD)];
      bone({ id: `MPT${i}`, name: `Middle phalanx, ${TNAME[i]}`, region: "toes", seg: `MPT${i}`, pivot: g.j1, prims: mp,
        cuts: [cutCapsule(sub(g.j1, mul(k, 6)), add(g.j1, mul(k, 6)), g.rh1 + gp.ip)], cutParts: [P.TPH_BASE], k: 0.9 });
    }
    const jp = i === 1 ? g.j1 : g.j2, rhp = i === 1 ? g.rh1 : g.rh2, L3 = g.ph[2], b3 = add(g.p3b, mul(d, 2));
    const pr3 = i === 1 ? 5.5 : [0, 0, 2.6, 2.5, 2.4, 2.3][i], tuft = add(g.p3b, mul(d, L3 - (i === 1 ? 5 : 3)));
    const dp = [ellO(b3, A3, [pr3 + 1.4, 2.2, pr3 + 0.4], P.TPH_BASE), capsule(b3, sub(tuft, mul(d, 1)), pr3 - 0.4, pr3 - 1, P.TPH_SHAFT),
      ellO(add(tuft, mul(n, 0.3)), A3, [pr3 + (i === 1 ? 1.5 : 0.6), i === 1 ? 5 : 3, pr3 * 0.7], P.TPH_TUFT)];
    bone({ id: `DPT${i}`, name: `Distal phalanx, ${TNAME[i]}`, region: "toes", seg: `DPT${i}`, pivot: jp, prims: dp,
      cuts: [cutCapsule(sub(jp, mul(k, 8)), add(jp, mul(k, 8)), rhp + gp.ip)], cutParts: [P.TPH_BASE], k: 0.9 });
  }
  // hallux sesamoids: in the plantar plate under the head of MT1 (they glide around the head by half the MTP angle)
  const g = TG[1];
  for (const [id, s, nm] of [["SESF_M", -1, "Medial (tibial) sesamoid"], ["SESF_L", 1, "Lateral (fibular) sesamoid"]]) {
    const c = add(add(g.mtp, mul(g.n, g.rh * Math.sqrt(1 - (5.5 / (0.9 * g.rh)) ** 2) + LEG.restGap.mtp + 3.4)), add(mul(g.k, 5.5 * s), mul(g.d, -2)));
    bone({ id, name: nm, region: "toes", seg: "SES1", pivot: g.mtp, prims: [ellO(c, [g.k, g.d, g.n], [4.2, 5.5, 3.4], P.SESAMOID)], k: 0.8 });
  }
}
femur(); patella(); tibia(); fibula(); talus(); foot(); metatarsals(); toes();
const BONE = Object.fromEntries(BONES.map((b) => [b.id, b]));
// joint spaces between the bones of one rigid segment (tibia–fibula; calcaneus, navicular, cuboid, cuneiforms and
// metatarsal bases): where two raw shapes would overlap, the overlap is split along the surface where both are equally
// deep, leaving LEG.tarsalGap (as in the carpus)
function rawOf(b) {
  const pr = b.prims, bx = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const q of pr) for (let i = 0; i < 3; i++) { bx[i] = Math.min(bx[i], q.c[i] - q.R); bx[i + 3] = Math.max(bx[i + 3], q.c[i] + q.R); }
  const d = (p) => { let v = 1e9; for (const q of pr) { const w = q.d(p); v = v === 1e9 ? w : smin(v, w, q.k || b.k); } return v; };
  return { d, bx };
}
for (const ids of [["TIBIA", "FIBULA"], ["CALCANEUS", "NAVICULAR", "CUBOID", "CUN1", "CUN2", "CUN3", "MT1", "MT2", "MT3", "MT4", "MT5"]]) {
  const g = LEG.tarsalGap, raw = Object.fromEntries(ids.map((id) => [id, rawOf(BONE[id])]));
  const near = (a, b) => [0, 1, 2].every((i) => a.bx[i] <= b.bx[i + 3] + g && b.bx[i] <= a.bx[i + 3] + g);
  for (const a of ids) for (const b of ids) {
    if (a === b || !near(raw[a], raw[b])) continue;
    const A = raw[a], B = raw[b], bx = B.bx;
    BONE[a].trims.push((p) => {
      if (p[0] < bx[0] - g || p[1] < bx[1] - g || p[2] < bx[2] - g || p[0] > bx[3] + g || p[1] > bx[4] + g || p[2] > bx[5] + g) return -1e9;
      return (A.d(p) - B.d(p) + g) / 2;
    });
  }
}

// ---------- compile (as the arm: smooth union minus cuts within trims; chunked) ----------
const CACHE = {};
function shapeOf(id) {
  if (CACHE[id]) return CACHE[id];
  const b = BONE[id], prims = b.prims, K0 = b.k;
  const evalList = (p, list) => {
    let d = 1e9;
    for (let i = 0; i < list.length; i++) { const v = list[i].d(p); d = d === 1e9 ? v : smin(d, v, list[i].k || K0); }
    for (const c of b.cuts) { const v = -c(p); if (v > d) d = v; }
    for (const t of b.trims) { const v = t(p); if (v > d) d = v; }
    return d;
  };
  const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  const pb = prims.map((q) => { const r = q.R; return [q.c[0] - r, q.c[1] - r, q.c[2] - r, q.c[0] + r, q.c[1] + r, q.c[2] + r]; });
  for (const a of pb) for (let i = 0; i < 3; i++) { box[i] = Math.min(box[i], a[i]); box[i + 3] = Math.max(box[i + 3], a[i + 3]); }
  const ext = [0, 1, 2].map((i) => box[i + 3] - box[i]), ax = ext.indexOf(Math.max(...ext)), n = Math.max(1, Math.ceil(ext[ax] / 26));
  const chunks = [];
  for (let s = 0; s < n; s++) {
    const lo = box[ax] + (ext[ax] * s) / n, hi = box[ax] + (ext[ax] * (s + 1)) / n, pad = K0 + 1.5;
    const list = prims.filter((q, i) => pb[i][ax] <= hi + pad && pb[i][ax + 3] >= lo - pad);
    if (!list.length) continue;
    const cb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const q of list) { const a = pb[prims.indexOf(q)]; for (let i = 0; i < 3; i++) { cb[i] = Math.min(cb[i], a[i]); cb[i + 3] = Math.max(cb[i + 3], a[i + 3]); } }
    cb[ax] = Math.max(cb[ax], lo - 0.5); cb[ax + 3] = Math.min(cb[ax + 3], hi + 0.5);
    chunks.push({ box: cb, f: (p) => evalList(p, list) });
  }
  const full = (p) => evalList(p, prims);
  const partAt = (p) => {
    if (b.partFix) { const f = b.partFix(p); if (f) { let best = 1e9, part = prims[0].part; for (const q of prims) { const v = q.d(p); if (v < best) { best = v; part = q.part; } } if (part === P.TIB_MED) return f; } }
    for (let i = 0; i < b.cuts.length; i++) if (Math.abs(b.cuts[i](p)) < 1.0 && b.cutParts && b.cutParts[i]) return b.cutParts[i];
    let best = 1e9, part = prims[0].part; for (const q of prims) { const v = q.d(p); if (v < best) { best = v; part = q.part; } } return part;
  };
  return (CACHE[id] = { full, chunks, box, partAt });
}
function compile(el) {
  const S = shapeOf(el.bone), O = BONE[el.bone].pivot, sg = el.mirror ? -1 : 1;
  const toG = (x, y, z) => [sg * x + O[0], y + O[1], z + O[2]];
  const toL = (c) => (sg > 0 ? [c[0] - O[0], c[1] - O[1], c[2] - O[2], c[3] - O[0], c[4] - O[1], c[5] - O[2]]
    : [-(c[3] - O[0]), c[1] - O[1], c[2] - O[2], -(c[0] - O[0]), c[4] - O[1], c[5] - O[2]]);
  return { sdf: (x, y, z) => S.full(toG(x, y, z)), partAt: (x, y, z) => S.partAt(toG(x, y, z)), box: toL(S.box),
    chunks: S.chunks.map((c) => ({ box: toL(c.box), sdf: (x, y, z) => c.f(toG(x, y, z)) })) };
}
C.registerKind && C.registerKind("leg", compile);

// ------------------------------------------------------------------------------------------
// 4. Kinematics (left leg, G coordinates). Clinical joint angles q → rigid transform of every segment.
//    Knee: flexion about the fixed condylar axis. Patella: on the trochlear spool about CT, at the angle where the
//    patellar tendon keeps its rest length. Ankle: plantarflexion (+) about the oblique talocrural axis. Subtalar: inversion
//    (+) of the calcaneus and forefoot under the talus about the oblique subtalar axis. Toes: MTP flexion (+) about the
//    metatarsal head, PIP / DIP / IP flexion about their condylar axes.
// ------------------------------------------------------------------------------------------
const TENDON = len(sub(APEX0, TUB));
function patellaAngle(knee) {
  const tub = add(KNEE, mv(R0(KAX, knee), sub(TUB, KNEE)));
  const f = (phi) => len(sub(add(CT, mv(R0(KAX, phi), sub(APEX0, CT))), tub)) - TENDON;
  let a = -30, b = 160, fa = f(a);
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2, fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; }
  return (a + b) / 2;
}
// subtalar inversion turns the sole medially: rotation about the subtalar axis (pointing anteromedially and up) by +angle
const INV_SIGN = (() => { const s = mv(R0(STAX, 10), FD(0, -1, 0)); return dot(s, FL) < 0 ? 1 : -1; })();
function chainT(q) {
  const S = { FEMUR: ID() };
  S.TIBIA = about(R0(KAX, q.knee), KNEE);
  S.PATELLA = about(R0(KAX, patellaAngle(q.knee)), CT);
  S.TALUS = comp(S.TIBIA, about(R0(AAX, q.ankle), ANK));
  S.FOOT = comp(S.TALUS, about(R0(STAX, INV_SIGN * q.subtalar), THEAD));
  for (const i of TOES) {
    const g = TG[i], t = q.t[i];
    S[`PPT${i}`] = comp(S.FOOT, about(R0(g.k, t.mtp), g.mtp));
    if (i === 1) S.SES1 = comp(S.FOOT, about(R0(g.k, t.mtp / 2), g.mtp));   // sesamoids glide under the head by half the MTP angle
    if (i === 1) S.DPT1 = comp(S.PPT1, about(R0(g.k, t.ip), g.j1));
    else { S[`MPT${i}`] = comp(S[`PPT${i}`], about(R0(g.k, t.pip), g.j1)); S[`DPT${i}`] = comp(S[`MPT${i}`], about(R0(g.k, t.dip), g.j2)); }
  }
  return S;
}

// relaxed standing: hip and knee neutral (knee straight), ankle neutral, foot flat; toes resting with the lesser toes
// slightly flexed at the PIP joints, so the toe tips reach toward the floor
const REST = {
  hip: { flex: 0, abd: 0, rot: 0 }, knee: 0, ankle: 0, subtalar: 0,
  t: { 1: { mtp: 0, ip: 0 }, 2: { mtp: 0, pip: 12, dip: 4 }, 3: { mtp: 0, pip: 12, dip: 4 }, 4: { mtp: 0, pip: 12, dip: 4 }, 5: { mtp: 0, pip: 10, dip: 4 } },
};
// targets of the toe control at its ends (85 % of the ranges): toes up (MTP extended) and toes curled
const lim = {
  up: { 1: { mtp: -K * ROM.toes.hallux.mtpExt, ip: 0 }, lesser: { mtp: -K * ROM.toes.lesser.mtpExt, pip: 0, dip: 0 } },
  curl: { 1: { mtp: K * ROM.toes.hallux.mtpFlex, ip: K * ROM.toes.hallux.ip }, lesser: { mtp: K * ROM.toes.lesser.mtpFlex, pip: K * ROM.toes.lesser.pip, dip: K * ROM.toes.lesser.dip } },
};
const blend = (r, a, b, c) => (c >= 0 ? r + (b - r) * c : r + (r - a) * c);
const clampN = (v, a, b) => Math.max(a, Math.min(b, +v || 0));
// limits of the controls (changes from relaxed standing): hip flexion / abduction / internal rotation (+), knee flexion,
// ankle plantarflexion (+, "point") / dorsiflexion (−, "flex"), subtalar inversion (+) / eversion (−), toes −1 (up) … +1 (curled)
function limits() {
  const h = ROM.hip, r = REST.hip;
  return {
    flex: [-K * h.extension - r.flex, K * h.flexion - r.flex], abd: [-K * h.adduction - r.abd, K * h.abduction - r.abd], rot: [-K * h.external - r.rot, K * h.internal - r.rot],
    knee: [-REST.knee, K * ROM.knee.flexion - REST.knee],
    ankle: [-K * ROM.ankle.dorsiflexion - REST.ankle, K * ROM.ankle.plantarflexion - REST.ankle],
    subtalar: [-K * ROM.subtalar.eversion - REST.subtalar, K * ROM.subtalar.inversion - REST.subtalar],
    toes: [-1, 1],
  };
}
const ZERO_LEG = () => ({ flex: 0, abd: 0, rot: 0, knee: 0, ankle: 0, subtalar: 0, toes: 0 });
const legZero = (a) => !a || Object.values(a).every((v) => !v);
// clearance caps (LEG.erCap / LEG.addCap): the external rotation and adduction available at a hip flexion and abduction
function hipCaps(fl, ab) {
  const sm = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); }, ec = LEG.erCap, ac = LEG.addCap, erFull = K * ROM.hip.external;
  const er = fl >= 0 ? ec.neutral + (erFull - ec.neutral) * sm(Math.max(fl / ec.freeFlex, ab / ec.freeAbd))
    : Math.max(0, ec.neutral * (1 + fl / 30)) + (erFull - ec.neutral) * sm(ab / ec.freeAbd);
  return { er, add: ac.neutral + (K * ROM.hip.adduction - ac.neutral) * sm(fl / ac.freeFlex) };
}
function solveInput(a) {
  const L = limits(), v = { ...ZERO_LEG(), ...(a || {}) };
  for (const k of Object.keys(L)) v[k] = clampN(v[k], L[k][0], L[k][1]);
  const env = (keys) => { const n = Math.hypot(...keys.map((k) => v[k] / (v[k] >= 0 ? L[k][1] : -L[k][0]) || 0)); if (n > 1) keys.forEach((k) => { v[k] /= n; }); return n; };
  const hipEnv = env(["flex", "abd", "rot"]), footEnv = env(["ankle", "subtalar"]);
  const { er: erMax, add: addMax } = hipCaps(v.flex + REST.hip.flex, v.abd + REST.hip.abd), ab = v.abd + REST.hip.abd;
  const capped = { rot: v.rot + REST.hip.rot < -erMax, abd: ab < -addMax };
  if (capped.rot) v.rot = -erMax - REST.hip.rot;
  if (capped.abd) v.abd = -addMax - REST.hip.abd;
  return { ...v, envelope: { hip: hipEnv, foot: footEnv }, capped };
}
function jointAngles(v) {
  const q = { knee: REST.knee + v.knee, ankle: REST.ankle + v.ankle, subtalar: REST.subtalar + v.subtalar, t: {} };
  q.t[1] = { mtp: blend(REST.t[1].mtp, lim.up[1].mtp, lim.curl[1].mtp, v.toes), ip: blend(REST.t[1].ip, lim.up[1].ip, lim.curl[1].ip, v.toes) };
  for (const i of [2, 3, 4, 5]) { const r = REST.t[i], u = lim.up.lesser, c = lim.curl.lesser;
    q.t[i] = { mtp: blend(r.mtp, u.mtp, c.mtp, v.toes), pip: blend(r.pip, u.pip, c.pip, v.toes), dip: blend(r.dip, u.dip, c.dip, v.toes) }; }
  return q;
}
// femur orientation (left): flexion about −x and abduction about +z (one rotation vector) after internal rotation about
// the mechanical axis (hip → knee centre)
const MECH = nrm(KNEE);
const hipR = (flex, abd, ir) => mm(rotvec([-flex * DEG, 0, abd * DEG]), axisAngle(MECH, ir * DEG));

// ------------------------------------------------------------------------------------------
// 5. Build and pose. The femoral head sits in the approved acetabulum (socket radius = head + 1 mm joint space).
// ------------------------------------------------------------------------------------------
const segOf = (b) => b.seg;
function build(pelvis) {
  const H0 = { R: I3(), t: HJ.slice() }, q0 = jointAngles(solveInput(ZERO_LEG())), S0T = chainT(q0);
  const els = [];
  for (const side of ["L", "R"]) for (const b of BONES) {
    const T = comp(H0, S0T[segOf(b)]), Ts = side === "L" ? T : mirT(T);
    els.push({ kind: "leg", bone: b.id, id: `${b.id}_${side}`, name: `${b.name} ${side === "L" ? "left" : "right"}`, region: b.region, side,
      o: app(Ts, side === "L" ? b.pivot : mv(MIR, b.pivot)), R: Ts.R, psi: 0, mirror: side === "R", seg: segOf(b) });
  }
  return { els, HJ: HJ.slice(), q0, rom: ROM, refs: REFS, key: { KNEE, ANK, CT, THEAD, AAX, STAX, KAX, TUB, APEX0, tendon: TENDON }, toes: TG };
}
// Posed leg elements (left computed, right mirrored). The leg controls are relative to standing: the femur keeps its
// orientation in space when the pelvis tilts, hikes or turns (the hip joint takes that motion), and it moves with the
// posed hip joint centre. Returns element transforms and joint readouts (hip angles relative to the pelvis).
function poseLeg(restEls, side, hipT, a) {
  const v = solveInput(a), q = jointAngles(v), S = chainT(q), L = side === "L";
  const Tp = L ? hipT : mirT(hipT), Hw = app(Tp, HJ);
  const Q = hipR(v.flex + REST.hip.flex, v.abd + REST.hip.abd, v.rot + REST.hip.rot), H = { R: Q, t: Hw };
  const out = {};
  for (const el of restEls) {
    if (el.kind !== "leg" || el.side !== side) continue;
    const b = BONE[el.bone], T = comp(H, S[segOf(b)]), Tw = L ? T : mirT(T);
    out[el.id] = { o: app(Tw, L ? b.pivot : mv(MIR, b.pivot)), R: Tw.R };
  }
  // hip relative to the pelvis (rest = 0): flexion, abduction, rotation read from the relative rotation
  const Rrel = mm(tr(Tp.R), Q), dn = mv(Rrel, MECH), fwd = mv(Rrel, [0, 0, 1]);
  const hip = { flex: Math.atan2(dn[2], -dn[1]) / DEG, abd: Math.asin(Math.max(-1, Math.min(1, dn[0]))) / DEG, total: Math.acos(Math.max(-1, Math.min(1, (Rrel[0][0] + Rrel[1][1] + Rrel[2][2] - 1) / 2))) / DEG, fwd };
  return { els: out, input: v, q, hip, HJ: L ? Hw : mv(MIR, Hw), patella: patellaAngle(q.knee) };
}
// sole frame for later ground contact: a point under the foot on the floor plane at rest, the sole normal (down) and the
// foot's long axis
function soleFrame(els, side) {
  const E = Object.fromEntries(els.map((e) => [e.id, e])), e = E[`CALCANEUS_${side}`], b = BONE.CALCANEUS;
  const w = (pG) => { const l = sub(pG, b.pivot); return C.toWorld(e, side === "L" ? l : [-l[0], l[1], l[2]]); };
  const o = w(FT(0, -LEG.ankleH, 70)), heel = w(FT(0, -LEG.ankleH, -60)), toe = w(FT(0, -LEG.ankleH, 200)), up = w(FT(0, 0, 70));
  return { parent: `CALCANEUS_${side}`, o, normal: nrm(sub(o, up)), axis: nrm(sub(toe, heel)), heel, toe };
}

const API = { P, LEG, ROM, REFS, REST, BONES, BONE, TG, KEY: { KNEE, ANK, CT, THEAD, AAX, STAX, KAX, TUB, APEX0, FLOOR, HJ }, build, compile, poseLeg,
  solveInput, hipCaps, jointAngles, chainT, limits, ZERO_LEG, legZero, soleFrame, patellaAngle, hipR, shapeOf, lim, FT, FD, TENDON };
if (NODE) module.exports = API;
else root.LegCore = API;
})(typeof self !== "undefined" ? self : this);
