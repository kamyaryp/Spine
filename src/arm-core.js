// Arm core: both upper limbs — humerus, ulna, radius, 8 carpal bones, 5 metacarpals, 14 phalanges and the two thumb
// sesamoids per side — with their joints, reference ranges and the forward kinematics of the limb.
// Units: mm. Character space as everywhere: x = subject's left, y = up (floor 0), z = anterior.
//
// Construction. Every bone of the LEFT arm is built in one anatomical construction frame A (arm hanging, elbow straight,
// palm forward, fingers straight): origin at the glenohumeral (GH) joint centre = centre of the humeral head, x lateral,
// y up, z anterior. The forearm and hand are drawn in a forearm frame F (origin at the elbow centre, forearm axis −y)
// that sits in A at the carrying angle. Each element's local frame is A translated to the element's joint centre, so a
// rest or posed element is one rigid transform of A. The right arm is the exact mirror. Stable IDs, e.g. HUMERUS_L,
// ULNA_L, RADIUS_L, SCAPHOID_L … HAMATE_L, MC1_L … MC5_L, PP1_L … PP5_L, MP2_L … MP5_L, DP1_L … DP5_L, SES_R_L, SES_U_L.
//
// Joints are rotations about the centres of curvature of their articular surfaces, and the opposing surfaces are carved
// from the same centres, so a joint space stays the same through its range: GH (head sphere), humeroulnar (trochlea
// about the flexion axis), humeroradial (capitulum sphere), proximal and distal radioulnar (forearm axis), wrist
// (capitate head), MCP (metacarpal head sphere), PIP / DIP / IP (condylar spools), thumb CMC (saddle, as a sphere).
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
const rotvec = (w) => { const a = len(w); return a < 1e-12 ? I3() : axisAngle(w, a); };
const ID = () => ({ R: I3(), t: [0, 0, 0] });
const comp = (A, B) => ({ R: mm(A.R, B.R), t: add(mv(A.R, B.t), A.t) });
const app = (A, p) => add(mv(A.R, p), A.t);
const about = (R, p) => ({ R, t: sub(p, mv(R, p)) });           // rotation R about the point p
const MIR = [[-1, 0, 0], [0, 1, 0], [0, 0, 1]];
const mirT = (T) => ({ R: mm(MIR, mm(T.R, MIR)), t: mv(MIR, T.t) });

// ---------- parts (continue the skeleton's numbering) ----------
const P = { HUM_HEAD: 64, GREATER_TUB: 65, LESSER_TUB: 66, HUM_SHAFT: 67, DELTOID_TUB: 68, CAPITULUM: 69, TROCHLEA: 70,
  MED_EPI: 71, LAT_EPI: 72, HUM_FOSSA: 73, OLECRANON: 74, CORONOID: 75, TROCH_NOTCH: 76, ULNA_SHAFT: 77, ULNA_HEAD: 78,
  ULNA_STYLOID: 79, RAD_HEAD: 80, RAD_NECK: 81, RAD_SHAFT: 82, RAD_DISTAL: 83, RAD_STYLOID: 84,
  SCAPHOID: 85, LUNATE: 86, TRIQUETRUM: 87, PISIFORM: 88, TRAPEZIUM: 89, TRAPEZOID: 90, CAPITATE: 91, HAMATE: 92,
  MC_BASE: 93, MC_SHAFT: 94, MC_HEAD: 95, PH_BASE: 96, PH_SHAFT: 97, PH_HEAD: 98, PH_TUFT: 99, SESAMOID: 100 };
Object.assign(C.PART_NAMES, { 64: "Head of humerus", 65: "Greater tubercle", 66: "Lesser tubercle and intertubercular groove", 67: "Shaft of humerus",
  68: "Deltoid tuberosity", 69: "Capitulum", 70: "Trochlea", 71: "Medial epicondyle", 72: "Lateral epicondyle", 73: "Olecranon and coronoid fossae",
  74: "Olecranon", 75: "Coronoid process", 76: "Trochlear notch and radial notch", 77: "Shaft of ulna", 78: "Head of ulna", 79: "Ulnar styloid process",
  80: "Head of radius", 81: "Neck and radial tuberosity", 82: "Shaft of radius", 83: "Distal radius (carpal surface, ulnar notch)", 84: "Radial styloid process",
  85: "Scaphoid", 86: "Lunate", 87: "Triquetrum", 88: "Pisiform", 89: "Trapezium", 90: "Trapezoid", 91: "Capitate", 92: "Hamate (and hook)",
  93: "Base of metacarpal", 94: "Shaft of metacarpal", 95: "Head of metacarpal", 96: "Base of phalanx", 97: "Shaft of phalanx", 98: "Head of phalanx (condyles)",
  99: "Tuberosity of distal phalanx (tuft)", 100: "Sesamoid bone" });

// ------------------------------------------------------------------------------------------
// 1. Reference data. Adult female, scaled toward 183 cm where a stature effect is expected.
//    Lengths: female long-bone means relative to stature (humerus ≈ 18.8 %, ulna ≈ 14.8 %, radius ≈ 13.5 % of stature;
//    Trotter & Gleser 1952 female sample, cross-checked with their stature regressions, which give 372 / 293 / 270 mm
//    for 183 cm — the model stays within about two standard errors). Humeral head ≈ 44 mm (female vertical head
//    diameter ≈ 41–43 mm), biepicondylar width ≈ 62 mm, neck–shaft angle 135°, retroversion ≈ 25° (17–30° reported),
//    carrying angle 13° (female means 13–16°, split about evenly between the humeral trochlea and the ulna).
//    Segment check: GH → elbow 311 mm (elbow at ≈ 0.63 H), elbow → wrist 261 mm (Drillis & Contini: 0.146 H = 267).
//    Hand: metacarpal and phalangeal lengths from adult reference values (Buryanov & Kotiuk 2010 proportions; female
//    phalanges ≈ 8 % shorter than male, e.g. PP1 25.8 vs 28.0 mm), scaled; hand length ≈ 0.107 H.
// ------------------------------------------------------------------------------------------
const REFS = [
  "Trotter & Gleser 1952, Am J Phys Anthropol 10:463 (long-bone lengths and stature, female sample)",
  "Drillis & Contini 1966 / Winter 2009, Biomechanics and Motor Control of Human Movement (segment lengths relative to stature)",
  "Buryanov & Kotiuk 2010, Int J Morphol 28:755 (proportions of hand segments)",
  "Standring, Gray's Anatomy 42e (humerus, radius, ulna, carpus, metacarpals, phalanges, joints)",
  "Youm et al. 1978, J Bone Joint Surg 60A:423 (wrist rotation centre in the head of the capitate)",
  "American Academy of Orthopaedic Surgeons 1965 / Greene & Heckman 1994 (joint motion: shoulder, elbow, forearm, wrist, digits)",
  "Soucie et al. 2011, Haemophilia 17:500 (normal joint ROM by sex and age, CDC)",
  "Hume et al. 1990, J Hand Surg 15A:240 (active finger motion in daily activities: MCP 100°, PIP 105°, DIP 85°; thumb MCP 56°, IP 73°)",
  "Cooney et al. 1981, J Bone Joint Surg 63A:1371 (thumb CMC: flexion–extension 53°, abduction–adduction 42°, rotation 17°)",
  "Inman, Saunders & Abbott 1944; Ludewig et al. 2009, J Bone Joint Surg 91A:378; McClure et al. 2001 (scapulohumeral rhythm ≈ 2:1 to 2.4:1)",
  "Lee & Jung 2015 (resting hand posture: PIP flexed most, DIP least); El-Shennawy et al. 2001 (ring / little CMC flexion)",
];
// abductionCap: humerothoracic abduction control limit (see limits()). In the raised-arm girdle mode (thorax-rig.js) the
// scapula turns up ≈ 22–23° (in vivo 45–50°: the resting scapula's internal rotation is too low, open review point), and
// the greater tubercle meets the acromion beyond ≈ 110°. Adding humeral external rotation did not help at this upward
// rotation (tested: clearance worse), so abduction is capped rather than coupled.
const ARM = { abductionCap: 110, carrying: 13, axisTilt: 6.5, headR: 22, retroversion: 25, neckShaft: 135, wristR: 17, wristGap: 1.5, carpalGap: 1.0,
  restGap: { gh: 1.5, elbow: 1.0, radioulnar: 0.9, mcp: 1.5, ip: 1.2 } };
// Active ranges, degrees from the clinical zero (anatomical position; forearm zero = thumb up, mid-position).
// Controls reach SETTINGS.conservative (85 %) of them, like everywhere else in the rig.
const ROM = {
  shoulder: { flexion: 180, extension: 60, abduction: 180, adduction: 30, internal: 70, external: 90 },
  elbow: { flexion: 150, extension: 0 },
  forearm: { pronation: 80, supination: 80 },
  wrist: { flexion: 80, extension: 70, radial: 20, ulnar: 30 },
  mcp: { flexion: [90, 90, 90, 95], extension: 20, abduction: 20 },      // index, middle, ring, little
  pip: { flexion: 100 }, dip: { flexion: 80 },
  cmc45: { ring: 10, little: 20 },                                       // CMC flexion of the ring and little metacarpals (cupping)
  thumb: { cmcFlexion: 25, cmcExtension: 25, cmcAbduction: 40, cmcRotation: 17, mcp: 56, ip: 73 },
  rhythm: { scapularShare: 0.29, clavicleElevation: 0.08, clavicleRetraction: 0.12 },   // per degree of humeral elevation
  approx: "AAOS / Soucie ranges (mean active, not mean + SD); finger and thumb split of the controls into joints and the " +
    "scapulohumeral rhythm coefficients are approximations; the wrist rotates as one unit about the capitate head " +
    "(radiocarpal / midcarpal sharing, Sarrafian 1977, is not modelled); anatomical position = 90° supination",
  refs: REFS,
};
const K = 0.85;

// ------------------------------------------------------------------------------------------
// 2. Construction frame A (left arm). Elbow centre E, flexion axis EAX (tilted by half the carrying angle); forearm
//    frame F placed at the full carrying angle (distal end lateral).
// ------------------------------------------------------------------------------------------
const E_A = [4, -311, 9];
const EAX = nrm([Math.cos(ARM.axisTilt * DEG), Math.sin(ARM.axisTilt * DEG), 0]);
const RF = axisAngle([0, 0, 1], ARM.carrying * DEG);
const F = (p) => add(E_A, mv(RF, p));                 // forearm / hand construction coordinates → A
const Fd = (v) => mv(RF, v);                          // directions
const eF = mv(tr(RF), EAX);                           // elbow axis in F
const CC_F = mul(eF, 12);                             // capitulum centre (F)
const UH_F = [-5, -237, -1];                          // ulnar head centre (F), on the forearm rotation axis
const UAX_F = nrm(sub(UH_F, CC_F));                   // forearm rotation axis, capitulum → ulnar head (distal)
const RH_F = add(CC_F, mul(UAX_F, 15));               // radial head centre
const W_F = [4, -261, 1];                             // wrist rotation centre: head of the capitate
const KEY = { GH: [0, 0, 0], E: E_A, CC: F(CC_F), UH: F(UH_F), UAX: Fd(UAX_F), RH: F(RH_F), W: F(W_F), EAX };

// ---------- primitives (A coordinates) ----------
function capsule(a, b, ra, rb, part) {
  const ab = sub(b, a), L2 = dot(ab, ab) || 1e-9;
  return { c: lerp(a, b, 0.5), R: Math.sqrt(L2) / 2 + Math.max(ra, rb) + 1, part, d(p) {
    const h = Math.max(0, Math.min(1, dot(sub(p, a), ab) / L2)); return len(sub(p, add(a, mul(ab, h)))) - (ra + (rb - ra) * h); } };
}
function chain(pts, rs, part) { const out = []; for (let i = 0; i < pts.length - 1; i++) out.push(capsule(pts[i], pts[i + 1], rs[i], rs[i + 1], part)); return out; }
function ellO(c, axes, r, part) {      // oriented ellipsoid: axes = 3 unit vectors, r = radii along them
  return { c, R: Math.max(...r) + 1, part, d(p) {
    const q = sub(p, c), x = dot(q, axes[0]) / r[0], y = dot(q, axes[1]) / r[1], z = dot(q, axes[2]) / r[2];
    const k0 = Math.sqrt(x * x + y * y + z * z), k1 = Math.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2);
    return k0 * (k0 - 1) / Math.max(k1, 1e-6); } };
}
const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], AXF = AX.map(Fd);
const ell = (c, r, part, axes) => ellO(c, axes || AX, r, part);
const sph = (c, r, part) => ({ c, R: r + 1, part, d: (p) => len(sub(p, c)) - r });
function cyl(a, b, r, part, round = 0.8) {       // capped cylinder with rounded rim, along a → b
  const ab = sub(b, a), L = len(ab), u = mul(ab, 1 / L), m = lerp(a, b, 0.5);
  return { c: m, R: L / 2 + r + 1, part, d(p) {
    const q = sub(p, m), h = dot(q, u), rr = len(sub(q, mul(u, h)));
    const dx = rr - (r - round), dy = Math.abs(h) - (L / 2 - round);
    return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - round; } };
}
const frame = (d, upHint) => { const n = nrm(sub(upHint, mul(d, dot(upHint, d)))); return { d, n, k: cross(d, n) }; };
function smin(a, b, k) { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b * (1 - h) + a * h - k * h * (1 - h); }
// cut helpers: return a signed distance of the volume to remove
const cutSphere = (c, r) => (p) => len(sub(p, c)) - r;
const cutCapsule = (a, b, r) => { const q = capsule(a, b, r, r, 0); return (p) => q.d(p); };
const cutEll = (c, r, axes) => { const q = ellO(c, axes || AX, r, 0); return (p) => q.d(p); };

// ------------------------------------------------------------------------------------------
// 3. Bones (left side, A coordinates). Each: { id, name, region, seg, pivot, prims, cuts, trims, k }
// ------------------------------------------------------------------------------------------
const BONES = [];
const bone = (o) => { BONES.push({ cuts: [], trims: [], k: 1.6, ...o }); };

// ulnar processes that enter the humeral fossae (shared by the ulna and the fossae carved for them)
const OLE = { c: [-4, 4, -12], r: [9, 13, 8] }, COR = { c: [-4, -11, 9], r: [7.5, 6, 8.5] };
const notchCut = () => { const e = eF; return cutCapsule(F(mul(e, 0)), F(mul(e, -24)), 12.5 + ARM.restGap.elbow); };
function humerus() {
  const r = ARM.headR, NS = (180 - ARM.neckShaft) * DEG, RV = ARM.retroversion * DEG;
  const hA = nrm([-Math.sin(NS) * Math.cos(RV), Math.cos(NS), -Math.sin(NS) * Math.sin(RV)]);     // head axis: medial, up, back
  const head = { c: [0, 0, 0], R: r + 2, part: P.HUM_HEAD, d: (p) => Math.max(len(p) - r, -(dot(p, hA) + 6)) };
  const E = E_A, e = EAX, prims = [head];
  prims.push(capsule(mul(hA, -3), [6, -24, 2], 15, 13.5, P.HUM_SHAFT));                         // anatomical / surgical neck
  prims.push(ell([17, -6, -2], [8.5, 15, 13], P.GREATER_TUB), ell([5, -15, 14], [6.5, 9, 6], P.LESSER_TUB));
  prims.push(...chain([[6, -26, 2], [7, -60, 2], [7, -120, 1], [6, -180, 0], [5, -232, -1], [5, -262, -1]], [13, 11.2, 10.4, 10, 10, 11], P.HUM_SHAFT));
  prims.push(ell([15, -138, 3], [4, 20, 6], P.DELTOID_TUB));
  // distal humerus: flattened, widening into the condyles; supracondylar ridges to the epicondyles
  prims.push(ell([4, -283, -1], [23, 26, 9], P.HUM_SHAFT));
  prims.push(capsule([13, -238, -1], [25, -300, -4], 4.5, 5, P.LAT_EPI), capsule([-4, -238, -1], [-21, -298, -4], 4.5, 5.5, P.MED_EPI));
  prims.push(ell(add(E, [22, 6, -4]), [5, 8, 6], P.LAT_EPI), ell(add(E, [-27, 6, -6]), [8, 8.5, 7], P.MED_EPI));
  // articular condyle: capitulum (sphere) and trochlea (spool about the flexion axis, deeper medial lip)
  const cc = add(E, mul(e, 12));
  prims.push(sph(cc, 11, P.CAPITULUM));
  prims.push(Object.assign(capsule(add(E, mul(e, -13)), add(E, mul(e, -21)), 12.5, 12.5, P.TROCHLEA), { k: 0.8 }),
    Object.assign(capsule(add(E, mul(e, -2)), add(E, mul(e, -10)), 10.6, 10.6, P.TROCHLEA), { k: 0.8 }),
    Object.assign(capsule(add(E, mul(e, 0)), add(E, mul(e, 2)), 10, 10, P.TROCHLEA), { k: 0.8 }));   // lateral lip, clear of the radial head
  bone({ id: "HUMERUS", name: "Humerus", region: "humerus", seg: "humerus", pivot: [0, 0, 0], prims, k: 2.4,
    cuts: [cutCapsule([11, -4, 18], [9, -55, 13], 3.2),                                      // intertubercular (bicipital) groove
      cutEll([1, -297, -7], [11.5, 14.5, 7.5]),                                                // olecranon fossa (posterior)
      cutEll([1, -296, 12], [7, 7, 4]),                                                         // coronoid fossa (anterior)
      // the fossae also take the olecranon in full extension and the coronoid in full flexion, with the joint space
      // (the processes as built in the ulna, outside the trochlear notch)
      ...(() => { const nc = notchCut(), g = ARM.restGap.elbow, ole = cutEll(F(OLE.c), OLE.r.map((v) => v + g), AXF), cor = cutEll(F(COR.c), COR.r.map((v) => v + g), AXF);
        const Rf = axisAngle(mul(EAX, -1), K * ROM.elbow.flexion * DEG), back = (q) => add(mv(tr(Rf), sub(q, E)), E);
        return [(q) => Math.max(ole(q), -nc(q)), (q) => { const u = back(q); return Math.max(cor(u), -nc(u)); }]; })()],
    cutParts: [P.LESSER_TUB, P.HUM_FOSSA, P.HUM_FOSSA, P.HUM_FOSSA, P.HUM_FOSSA], extra: { headAxis: hA, capitulum: cc } });
}
function ulna() {
  const prims = [], e = eF;
  prims.push(ell(F([-6, -6, -3]), [11, 17, 12.5], P.TROCH_NOTCH, AXF));
  prims.push(ell(F(OLE.c), OLE.r, P.OLECRANON, AXF));
  prims.push(ell(F(COR.c), COR.r, P.CORONOID, AXF));
  // shaft posteromedial to the forearm rotation axis, so the radius passes in front of it in pronation
  prims.push(...chain([[-6, -20, -6], [-7, -70, -13], [-7, -140, -9], [-6, -200, -5], [-5, -228, -2]].map(F), [8.5, 7.2, 6.2, 5.8, 6.4], P.ULNA_SHAFT));
  prims.push(sph(F(UH_F), 8, P.ULNA_HEAD));
  prims.push(capsule(F([-9.5, -239, -5]), F([-10.5, -250, -5.5]), 3.2, 2, P.ULNA_STYLOID));
  const tubSweep = 6.4 + 5 + ARM.restGap.radioulnar;                                          // reach of the radial tuberosity from the axis
  bone({ id: "ULNA", name: "Ulna", region: "forearm", seg: "ulna", pivot: E_A, prims, k: 2.2,
    cuts: [notchCut(),                                                                          // trochlear notch: around the trochlea
      cutCapsule(F(add(CC_F, mul(UAX_F, 9))), F(add(CC_F, mul(UAX_F, 22))), 10.5 + ARM.restGap.radioulnar),   // radial notch
      cutSphere(KEY.W, ARM.wristR + 1.5),                                                      // room for the triangular fibrocartilage
      cutCapsule(F(add(CC_F, mul(UAX_F, 33))), F(add(CC_F, mul(UAX_F, 47))), tubSweep)],        // hollow below the radial notch for the tuberosity
    cutParts: [P.TROCH_NOTCH, P.TROCH_NOTCH, P.ULNA_HEAD, P.ULNA_SHAFT] });
}
function radius() {
  const prims = [], ax = (t) => add(CC_F, mul(UAX_F, t));
  prims.push(cyl(F(ax(9)), F(ax(21)), 10.5, P.RAD_HEAD, 1.6));
  prims.push(capsule(F(ax(20)), F(ax(33)), 7, 6.6, P.RAD_NECK));
  const tub = add(ax(40), [-5, 0, 4]);
  prims.push(ell(F(tub), [5, 8, 5], P.RAD_NECK, AXF));
  // shaft: bowed laterally, widening distally into the carpal end (continuous with the distal ellipsoid)
  prims.push(...chain([ax(32), [14, -70, 2], [22, -120, 2], [24, -170, 2], [21, -200, 1.5], [14, -224, 0.5]].map(F), [6.6, 6.2, 6.2, 7, 8.5, 10.5], P.RAD_SHAFT));
  prims.push(ell(F([9, -234, 0]), [15.5, 10, 10.5], P.RAD_DISTAL, AXF));
  prims.push(capsule(F([18, -230, -1]), F([21, -253, 1]), 5.5, 3, P.RAD_STYLOID));
  bone({ id: "RADIUS", name: "Radius", region: "forearm", seg: "radius", pivot: F(RH_F), prims, k: 2.2,
    cuts: [cutSphere(KEY.CC, 11 + ARM.restGap.elbow),                                        // fovea of the head on the capitulum
      cutSphere(KEY.UH, 8 + ARM.restGap.radioulnar),                                           // ulnar notch (distal radioulnar joint)
      cutCapsule(sub(KEY.UH, mul(KEY.UAX, 18)), sub(KEY.UH, mul(KEY.UAX, 4)), 6.4 + ARM.restGap.radioulnar + 0.6),   // around the ulna above its head, any pronation
      cutSphere(KEY.W, ARM.wristR)],                                                            // carpal (radiocarpal) surface
    cutParts: [P.RAD_HEAD, P.RAD_DISTAL, P.RAD_DISTAL, P.RAD_DISTAL] });
}

// ---------- hand (F coordinates; palm +z, fingers −y, thumb +x in the anatomical position) ----------
// metacarpal rays: base point, direction, length, head radius
const RAYS = {
  2: { base: [12, -285, 1], dir: [0.17, -1, 0.07], L: 65, rh: 7, ph: [38, 22, 16] },
  3: { base: [3, -286, 0], dir: [0.03, -1, 0.05], L: 62, rh: 7.5, ph: [43, 27, 18] },
  4: { base: [-6, -284, 0], dir: [-0.1, -1, 0.08], L: 55, rh: 6.5, ph: [40, 26, 18] },
  5: { base: [-13, -281, 2], dir: [-0.22, -1, 0.12], L: 51, rh: 6, ph: [32, 18, 16] },
  1: { base: [25.5, -283, 10], dir: [0.6, -0.76, 0.2], L: 42, rh: 6.5, ph: [29, null, 21] },
};
const DIGITS = [1, 2, 3, 4, 5];
const DNAME = { 1: "thumb", 2: "index finger", 3: "middle finger", 4: "ring finger", 5: "little finger" };
// digit geometry in A: joint centres (MCP, PIP, DIP / IP) and frames (d distal, n palmar, k flexion axis)
const DG = {};
for (const i of DIGITS) {
  const r = RAYS[i], d = nrm(Fd(nrm(r.dir))), base = F(r.base);
  const pal = i === 1 ? Fd(nrm([-0.62, 0.05, 0.78])) : Fd([0, 0, 1]);
  const fr = frame(d, pal);
  const mcp = add(base, mul(d, r.L - r.rh));
  const g = ARM.restGap, rh1 = i === 1 ? 5 : [0, 0, 4.6, 5, 4.6, 4][i], rh2 = [0, 0, 3.8, 4.1, 3.9, 3.4][i];
  const p1b = add(mcp, mul(d, r.rh + g.mcp)), j1 = add(p1b, mul(d, r.ph[0] - rh1));
  let p2b = null, j2 = null, p3b;
  if (i === 1) p3b = add(j1, mul(d, rh1 + g.ip));
  else { p2b = add(j1, mul(d, rh1 + g.ip)); j2 = add(p2b, mul(d, r.ph[1] - rh2)); p3b = add(j2, mul(d, rh2 + g.ip)); }
  DG[i] = { ...fr, base, mcp, rh: r.rh, p1b, j1, rh1, p2b, j2, rh2, p3b, tip: add(p3b, mul(d, r.ph[2])), L: r.L, ph: r.ph };
}
const CMC1 = add(DG[1].base, mul(DG[1].d, 2.5));            // thumb CMC centre, just inside the base of MC1

function carpus() {
  const W = KEY.W, gap = ARM.wristGap, inR = ARM.wristR - gap;
  // proximal surfaces of the carpus lie on a sphere about the wrist centre (radiocarpal joint space), distal parts free
  const prox = (p) => Math.min(len(sub(p, W)) - inR, dot(sub(p, W), Fd([0, 1, 0])) + 2);   // removed: proximal of the plane AND outside the sphere
  const capHead = cutSphere(W, 7 + 1.0);
  const b = (id, name, part, prims, cuts = [], extra = {}) => bone({ id, name, region: "carpus", seg: "carpus", pivot: W, prims, cuts, trims: [prox], k: 1.2, cutParts: cuts.map(() => part), ...extra });
  b("SCAPHOID", "Scaphoid", P.SCAPHOID, [capsule(F([14, -250, -1]), F([19, -267, 5]), 6.4, 5.6, P.SCAPHOID), ell(F([20.5, -270, 8.5]), [4.6, 4.6, 4.4], P.SCAPHOID, AXF)], [capHead]);
  b("LUNATE", "Lunate", P.LUNATE, [ell(F([4, -251.5, 0.5]), [7.6, 7, 9.2], P.LUNATE, AXF)], [capHead]);
  b("TRIQUETRUM", "Triquetrum", P.TRIQUETRUM, [ell(F([-9.5, -257, -1.5]), [6.6, 7, 7.2], P.TRIQUETRUM, AXF)], [capHead]);
  b("PISIFORM", "Pisiform", P.PISIFORM, [ell(F([-10.5, -259, 9.5]), [4.6, 5.6, 4.4], P.PISIFORM, AXF)]);
  const mc1Cup = cutSphere(CMC1, 5.6 + 1.2);
  b("TRAPEZIUM", "Trapezium", P.TRAPEZIUM, [ell(F([21, -276, 5.5]), [7.4, 8, 7.6], P.TRAPEZIUM, AXF), ell(F([24, -278, 11]), [4, 4.5, 3.5], P.TRAPEZIUM, AXF)], [mc1Cup]);
  b("TRAPEZOID", "Trapezoid", P.TRAPEZOID, [ell(F([11.5, -277.5, 0.5]), [5.6, 7, 7.6], P.TRAPEZOID, AXF)]);
  b("CAPITATE", "Capitate", P.CAPITATE, [sph(W, 7, P.CAPITATE), ell(F([3.5, -273, -0.5]), [7.6, 12, 8.6], P.CAPITATE, AXF)]);
  b("HAMATE", "Hamate", P.HAMATE, [ell(F([-7.5, -274, 0]), [7, 9.6, 8.6], P.HAMATE, AXF), capsule(F([-8.5, -276, 7]), F([-8.5, -279, 14.5]), 3.4, 2.4, P.HAMATE)], [capHead]);
}
function digits() {
  for (const i of DIGITS) {
    const g = DG[i], { d, n, k } = g, A3 = [k, d, n], sfx = String(i), gp = ARM.restGap;
    // metacarpal: base block, slender shaft bowed dorsally, rounded head (wider on its palmar side)
    const mcBase = add(g.base, mul(d, 5)), mcEnd = sub(g.mcp, mul(d, 4)), mid = sub(lerp(mcBase, mcEnd, 0.5), mul(n, 1.2));
    const sr = i === 1 ? 4.4 : i === 3 ? 4.1 : i === 2 ? 4.2 : 3.6;
    const mc = [ellO(mcBase, A3, i === 1 ? [7, 5.5, 6.5] : [6.4, 6, 7.2], P.MC_BASE), ...chain([mcBase, mid, mcEnd], [sr + 0.6, sr, sr + 0.4], P.MC_SHAFT),
      ellO(add(g.mcp, mul(n, 0.8)), A3, [g.rh * 0.92, g.rh, g.rh * 1.08], P.MC_HEAD)];
    // MC1 base: the saddle on the trapezium, modelled as a cap of the sphere about the CMC centre (the trapezium's facet is
    // carved from the same centre, 1.2 mm further out)
    const mcTrims = i === 1 ? [(p) => (dot(sub(p, CMC1), d) < 2 ? len(sub(p, CMC1)) - 5.6 : -100)] : [];
    bone({ id: `MC${sfx}`, name: `Metacarpal ${["", "I (thumb)", "II (index)", "III (middle)", "IV (ring)", "V (little)"][i]}`, region: "hand", seg: `MC${sfx}`, pivot: i === 1 ? CMC1 : g.base,
      prims: mc, trims: mcTrims, k: 1.4, cutParts: [] });
    // proximal phalanx: base cupped around the metacarpal head, shaft flat on its palmar side, bicondylar head (spool)
    const p1End = add(g.j1, mul(d, 0)), b1 = add(g.p1b, mul(d, 3.2));
    const pr1 = i === 1 ? 4.0 : [0, 0, 3.7, 3.9, 3.7, 3.2][i];
    const pp = [ellO(b1, A3, [pr1 + 2.6, 3.6, pr1 + 1.2], P.PH_BASE), ...chain([b1, sub(lerp(b1, p1End, 0.5), mul(n, 0.4)), sub(p1End, mul(d, 2))], [pr1, pr1 - 0.5, pr1 - 0.2], P.PH_SHAFT),
      capsule(sub(g.j1, mul(k, g.rh1 * 0.55)), add(g.j1, mul(k, g.rh1 * 0.55)), g.rh1, g.rh1, P.PH_HEAD)];
    bone({ id: `PP${sfx}`, name: `Proximal phalanx, ${DNAME[i]}`, region: "fingers", seg: `PP${sfx}`, pivot: g.mcp, prims: pp,
      cuts: [cutSphere(g.mcp, g.rh + gp.mcp)], cutParts: [P.PH_BASE], k: 1.1 });
    if (i !== 1) {
      const b2 = add(g.p2b, mul(d, 2.6)), p2End = g.j2, pr2 = [0, 0, 3.0, 3.2, 3.1, 2.6][i];
      const mp = [ellO(b2, A3, [pr2 + 2.2, 3.0, pr2 + 1.0], P.PH_BASE), ...chain([b2, sub(lerp(b2, p2End, 0.5), mul(n, 0.3)), sub(p2End, mul(d, 1.5))], [pr2, pr2 - 0.4, pr2 - 0.1], P.PH_SHAFT),
        capsule(sub(g.j2, mul(k, g.rh2 * 0.55)), add(g.j2, mul(k, g.rh2 * 0.55)), g.rh2, g.rh2, P.PH_HEAD)];
      bone({ id: `MP${sfx}`, name: `Middle phalanx, ${DNAME[i]}`, region: "fingers", seg: `MP${sfx}`, pivot: g.j1, prims: mp,
        cuts: [cutCapsule(sub(g.j1, mul(k, 6)), add(g.j1, mul(k, 6)), g.rh1 + gp.ip)], cutParts: [P.PH_BASE], k: 1.0 });
    }
    // distal phalanx: base, short waist, flattened tuft (spade) at the tip
    const jp = i === 1 ? g.j1 : g.j2, rhp = i === 1 ? g.rh1 : g.rh2, L3 = g.ph[2], b3 = add(g.p3b, mul(d, 2.2));
    const pr3 = i === 1 ? 3.6 : [0, 0, 2.6, 2.8, 2.7, 2.3][i], tuft = add(g.p3b, mul(d, L3 - 3.4));
    const dp = [ellO(b3, A3, [pr3 + 1.8, 2.6, pr3 + 0.6], P.PH_BASE), capsule(b3, sub(tuft, mul(d, 1.5)), pr3 - 0.3, pr3 - 1.1, P.PH_SHAFT),
      ellO(add(tuft, mul(n, 0.4)), A3, [pr3 + 0.9, 3.4, pr3 * 0.62], P.PH_TUFT)];
    bone({ id: `DP${sfx}`, name: `Distal phalanx, ${DNAME[i]}`, region: "fingers", seg: `DP${sfx}`, pivot: jp, prims: dp,
      cuts: [cutCapsule(sub(jp, mul(k, 6)), add(jp, mul(k, 6)), rhp + gp.ip)], cutParts: [P.PH_BASE], k: 0.9 });
  }
  // thumb sesamoids: in the palmar plate of the MCP joint, gliding on the head of MC1 (they move with the proximal phalanx)
  const g = DG[1];
  for (const [id, s, nm] of [["SES_R", 1, "Radial sesamoid (thumb)"], ["SES_U", -1, "Ulnar sesamoid (thumb)"]]) {
    const c = add(add(g.mcp, mul(g.n, g.rh + 1.5 + 3)), add(mul(g.k, 3.6 * s), mul(g.d, 1.5)));
    bone({ id, name: nm, region: "fingers", seg: "PP1", pivot: g.mcp, prims: [ellO(c, [g.k, g.d, g.n], [3.0, 3.8, 2.6], P.SESAMOID)], k: 0.8 });
  }
}
humerus(); ulna(); radius(); carpus(); digits();
const BONE = Object.fromEntries(BONES.map((b) => [b.id, b]));
// Joint spaces between neighbouring carpals and metacarpal bases (intercarpal, carpometacarpal and intermetacarpal joints):
// where two raw shapes would overlap, the overlap is split along the surface where both are equally deep, leaving
// ARM.carpalGap between them. These bones keep their rest relation (the carpus is one segment; MC4 / MC5 tilt about
// their bases by at most 8.5° / 17°), so the split surfaces stay congruent.
function rawOf(b) {
  const pr = b.prims, bx = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const q of pr) for (let i = 0; i < 3; i++) { bx[i] = Math.min(bx[i], q.c[i] - q.R); bx[i + 3] = Math.max(bx[i + 3], q.c[i] + q.R); }
  const d = (p) => { let v = 1e9; for (const q of pr) { const w = q.d(p); v = v === 1e9 ? w : smin(v, w, q.k || b.k); } return v; };
  return { d, bx };
}
{
  const ids = ["SCAPHOID", "LUNATE", "TRIQUETRUM", "PISIFORM", "TRAPEZIUM", "TRAPEZOID", "CAPITATE", "HAMATE", "MC2", "MC3", "MC4", "MC5"], g = ARM.carpalGap;
  const raw = Object.fromEntries(ids.map((id) => [id, rawOf(BONE[id])]));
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

// ---------- compile: smooth union of a bone's primitives, minus its cuts, within its trims; chunked for the renderer ----------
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
  // chunks: slices along the longest axis, each with the primitives that reach it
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
    for (let i = 0; i < b.cuts.length; i++) if (Math.abs(b.cuts[i](p)) < 1.0 && b.cutParts && b.cutParts[i]) return b.cutParts[i];
    let best = 1e9, part = prims[0].part; for (const q of prims) { const v = q.d(p); if (v < best) { best = v; part = q.part; } } return part;
  };
  return (CACHE[id] = { full, chunks, box, partAt });
}
function compile(el) {
  const S = shapeOf(el.bone), O = BONE[el.bone].pivot, sg = el.mirror ? -1 : 1;
  const toA = (x, y, z) => [sg * x + O[0], y + O[1], z + O[2]];
  const sdf = (x, y, z) => S.full(toA(x, y, z));
  const toL = (c) => (sg > 0 ? [c[0] - O[0], c[1] - O[1], c[2] - O[2], c[3] - O[0], c[4] - O[1], c[5] - O[2]]
    : [-(c[3] - O[0]), c[1] - O[1], c[2] - O[2], -(c[0] - O[0]), c[4] - O[1], c[5] - O[2]]);
  return { sdf, partAt: (x, y, z) => S.partAt(toA(x, y, z)), box: toL(S.box),
    chunks: S.chunks.map((c) => ({ box: toL(c.box), sdf: (x, y, z) => c.f(toA(x, y, z)) })) };
}
C.registerKind && C.registerKind("arm", compile);

// ------------------------------------------------------------------------------------------
// 4. Kinematics (left arm, A coordinates). Clinical joint angles q → rigid transform of every segment.
//    Elbow: flexion about the trochlear axis. Forearm: pronation of the radius about the capitulum → ulnar-head axis
//    (anatomical position = 90° supination). Wrist: flexion about the radius' transverse axis and deviation about the
//    hand's dorsopalmar axis, both through the capitate head. Fingers: MCP abduction then flexion about the metacarpal
//    head, PIP and DIP flexion about their condylar axes; ring and little CMC flexion; thumb CMC (in-plane flexion,
//    palmar abduction, axial pronation), MCP and IP.
// ------------------------------------------------------------------------------------------
const R0 = (k, a) => axisAngle(k, a * DEG);
function chainT(q) {
  const S = { HUMERUS: ID() };
  S.ULNA = about(R0(mul(EAX, -1), q.elbow), E_A);
  S.RADIUS = comp(S.ULNA, about(R0(KEY.UAX, 90 + q.pron), KEY.CC));
  const Rw = mm(R0(Fd([-1, 0, 0]), q.wflex), R0(Fd([0, 0, -1]), q.wdev));
  S.CARPUS = comp(S.RADIUS, about(Rw, KEY.W));
  for (const i of [2, 3, 4, 5]) {
    const g = DG[i], f = q.f[i];
    const MC = i === 4 || i === 5 ? comp(S.CARPUS, about(R0(g.k, f.cmc || 0), g.base)) : S.CARPUS;
    S[`MC${i}`] = MC;
    S[`PP${i}`] = comp(MC, about(mm(R0(g.n, f.abd), R0(g.k, f.mcp)), g.mcp));
    S[`MP${i}`] = comp(S[`PP${i}`], about(R0(g.k, f.pip), g.j1));
    S[`DP${i}`] = comp(S[`MP${i}`], about(R0(g.k, f.dip), g.j2));
  }
  const g = DG[1], t = q.thumb, zF = Fd([0, 0, 1]);
  const Rc = mm(R0(mul(zF, -1), t.cmcF), mm(R0(cross(g.d, zF), t.cmcA), R0(g.d, t.cmcR)));
  S.MC1 = comp(S.CARPUS, about(Rc, CMC1));
  S.PP1 = comp(S.MC1, about(R0(g.k, t.mcp), g.mcp));
  S.DP1 = comp(S.PP1, about(R0(g.k, t.ip), g.j1));
  return S;
}
const segOf = (b) => (b.seg === "carpus" ? "CARPUS" : b.seg === "humerus" ? "HUMERUS" : b.seg === "ulna" ? "ULNA" : b.seg === "radius" ? "RADIUS" : b.seg);

// relaxed standing: elbow slightly bent, forearm in mid-position (palm toward the thigh), wrist neutral, fingers in the
// resting cascade (flexion increasing from index to little finger; PIP flexed most, DIP least), thumb resting beside the
// index finger. Values are approximations of the reported resting posture.
const REST = {
  shoulder: { flex: -2, abd: 0, ir: 32 },          // humerothoracic, clinical (internal rotation from the frontal plane)
  elbow: 12, pron: 0, wflex: 4, wdev: 6,
  f: { 2: { mcp: 10, abd: -4, pip: 20, dip: 8, cmc: 0 }, 3: { mcp: 13, abd: 0, pip: 24, dip: 10, cmc: 0 },
    4: { mcp: 16, abd: 2, pip: 28, dip: 12, cmc: 2 }, 5: { mcp: 20, abd: 6, pip: 32, dip: 14, cmc: 3 } },
  thumb: { cmcF: 2, cmcA: 0, cmcR: 4, mcp: 8, ip: 8 },
};
// targets of the simple hand controls at their ends (85 % of the joint ranges): fist, open hand, spread, thumb
const lim = {
  fist: { 2: { mcp: K * ROM.mcp.flexion[0], pip: K * ROM.pip.flexion, dip: K * ROM.dip.flexion, cmc: 0 }, 3: { mcp: K * ROM.mcp.flexion[1], pip: K * ROM.pip.flexion, dip: K * ROM.dip.flexion, cmc: 0 },
    4: { mcp: K * ROM.mcp.flexion[2], pip: K * ROM.pip.flexion, dip: K * ROM.dip.flexion, cmc: K * ROM.cmc45.ring }, 5: { mcp: K * ROM.mcp.flexion[3], pip: K * ROM.pip.flexion, dip: K * ROM.dip.flexion, cmc: K * ROM.cmc45.little } },
  open: { mcp: -K * ROM.mcp.extension, pip: 0, dip: 0, cmc: 0 },
  spread: { 2: K * ROM.mcp.abduction, 3: 0, 4: -K * ROM.mcp.abduction * 0.7, 5: -K * ROM.mcp.abduction },
  together: { 2: -8, 3: 0, 4: 4, 5: 11 },          // the metacarpals diverge; adducted fingers lie side by side
  oppose: { cmcF: K * ROM.thumb.cmcFlexion, cmcA: K * ROM.thumb.cmcAbduction, cmcR: K * ROM.thumb.cmcRotation, mcp: K * ROM.thumb.mcp * 0.75, ip: K * ROM.thumb.ip * 0.6 },
  outThumb: { cmcF: -K * ROM.thumb.cmcExtension, cmcA: K * ROM.thumb.cmcAbduction * 0.35, cmcR: 0, mcp: 0, ip: 0 },
};
const blend = (r, a, b, c) => (c >= 0 ? r + (b - r) * c : r + (r - a) * c);   // c ∈ [−1, 1]: −1 → a, 0 → rest r, +1 → b
const clampN = (v, a, b) => Math.max(a, Math.min(b, +v || 0));
// limits of the controls (deltas from rest; shoulder deltas in the thorax frame)
function limits() {
  const s = ROM.shoulder, r = REST.shoulder;
  return {
    flex: [-K * s.extension - r.flex, K * s.flexion - r.flex], abd: [-K * s.adduction - r.abd, Math.min(K * s.abduction, ARM.abductionCap) - r.abd],
    rot: [-K * s.external - r.ir, K * s.internal - r.ir],
    elbow: [ROM.elbow.extension - REST.elbow, K * ROM.elbow.flexion - REST.elbow],
    pron: [-K * ROM.forearm.supination - REST.pron, K * ROM.forearm.pronation - REST.pron],
    wflex: [-K * ROM.wrist.extension - REST.wflex, K * ROM.wrist.flexion - REST.wflex], wdev: [-K * ROM.wrist.radial - REST.wdev, K * ROM.wrist.ulnar - REST.wdev],
    curl: [-1, 1], spread: [-1, 1], thumb: [-1, 1],
  };
}
const ZERO_ARM = () => ({ flex: 0, abd: 0, rot: 0, elbow: 0, pron: 0, wflex: 0, wdev: 0, curl: 0, spread: 0, thumb: 0 });
const armZero = (a) => !a || Object.values(a).every((v) => !v);
// controls → clamped values (shoulder and wrist share an ellipsoidal envelope each, like the other regions)
function solveInput(a) {
  const L = limits(), v = { ...ZERO_ARM(), ...(a || {}) };
  for (const k of Object.keys(L)) v[k] = clampN(v[k], L[k][0], L[k][1]);
  const env = (keys) => { const n = Math.hypot(...keys.map((k) => v[k] / (v[k] >= 0 ? L[k][1] : -L[k][0]) || 0)); if (n > 1) keys.forEach((k) => { v[k] /= n; }); return n; };
  const shoulderEnv = env(["flex", "abd", "rot"]), wristEnv = env(["wflex", "wdev"]);
  return { ...v, envelope: { shoulder: shoulderEnv, wrist: wristEnv } };
}
// clinical joint angles for clamped controls
function jointAngles(v) {
  const q = { elbow: REST.elbow + v.elbow, pron: REST.pron + v.pron, wflex: REST.wflex + v.wflex, wdev: REST.wdev + v.wdev, f: {}, thumb: {} };
  for (const i of [2, 3, 4, 5]) {
    const r = REST.f[i], fi = lim.fist[i], o = lim.open;
    q.f[i] = { mcp: blend(r.mcp, o.mcp, fi.mcp, v.curl), pip: blend(r.pip, o.pip, fi.pip, v.curl), dip: blend(r.dip, o.dip, fi.dip, v.curl),
      cmc: blend(r.cmc, 0, fi.cmc, v.curl), abd: blend(r.abd, lim.together[i], lim.spread[i], v.spread) * (v.curl > 0 ? 1 - 0.8 * v.curl : 1) };
  }
  for (const k of Object.keys(REST.thumb)) q.thumb[k] = blend(REST.thumb[k], lim.outThumb[k], lim.oppose[k], v.thumb);
  return q;
}
// scapulohumeral rhythm: humeral elevation (deg) → girdle inputs added to the user's shoulder-girdle controls
function rhythm(v) {
  const E = Math.max(0, Math.hypot(Math.max(0, v.flex + REST.shoulder.flex), Math.max(0, v.abd + REST.shoulder.abd)) - Math.hypot(Math.max(0, REST.shoulder.flex), Math.max(0, REST.shoulder.abd)));
  const r = ROM.rhythm;
  return { elevation: E, up: r.scapularShare * E, elev: r.clavicleElevation * E, prot: -r.clavicleRetraction * E };
}

// ------------------------------------------------------------------------------------------
// 5. Build: rest placement. The GH centre sits on the glenoid normal at the head radius plus the joint space; the
//    humerus hangs in relaxed standing (REST.shoulder) and the chain takes the REST joint angles.
// ------------------------------------------------------------------------------------------
const RX = (a) => axisAngle([1, 0, 0], a * DEG), RZ = (a) => axisAngle([0, 0, 1], a * DEG);
// humerothoracic orientation of the LEFT humerus from clinical angles: elevation (flexion about −x, abduction about +z,
// combined as one rotation vector) after internal rotation about the humeral long axis
const SHAFT = nrm(E_A);
function humerusR(flex, abd, ir) {
  return mm(rotvec([-flex * DEG, 0, abd * DEG]), axisAngle(SHAFT, ir * DEG));
}
let BUILT = null;
function build(spine, thorax, shoulder) {
  const scapL = shoulder.els.find((e) => e.id === "SCAP_L"), Rs = scapL.R;
  const gc = C.toWorld(scapL, scapL.glenoid.c), gn = nrm(mv(Rs, scapL.glenoid.n));
  // GH centre: along the glenoid normal so that the humeral head clears the glenoid's articular surface by the joint space
  const scComp = C.compile(scapL), sdfS = (w) => { const l = C.toLocal(scapL, w); return scComp.sdf(l[0], l[1], l[2]); };
  const capPts = [];
  for (let a = 0; a < 6; a++) for (let b = 0; b < 12; b++) { const th = (a / 6) * 0.9, ph = (b / 12) * 2 * Math.PI, u = frame(mul(gn, -1), [0, 1, 0]);
    capPts.push(add(add(mul(u.d, Math.cos(th)), mul(u.n, Math.sin(th) * Math.cos(ph))), mul(u.k, Math.sin(th) * Math.sin(ph)))); }
  let t = ARM.headR;
  for (let it = 0; it < 30; it++) {
    const c = add(gc, mul(gn, t)); let m = 1e9; for (const u of capPts) m = Math.min(m, sdfS(add(c, mul(u, ARM.headR))));
    if (Math.abs(m - ARM.restGap.gh) < 0.02) break; t += ARM.restGap.gh - m;
  }
  const GH = add(gc, mul(gn, t));
  const Rh0 = humerusR(REST.shoulder.flex, REST.shoulder.abd, REST.shoulder.ir), H0 = { R: Rh0, t: GH };
  const q0 = jointAngles(solveInput(ZERO_ARM())), S0 = chainT(q0);
  const els = [];
  for (const side of ["L", "R"]) {
    for (const b of BONES) {
      const T = comp(H0, S0[segOf(b)]), Ts = side === "L" ? T : mirT(T);
      els.push({ kind: "arm", bone: b.id, id: `${b.id}_${side}`, name: `${b.name} ${side === "L" ? "left" : "right"}`, region: b.region, side,
        o: app(Ts, side === "L" ? b.pivot : mv(MIR, b.pivot)), R: Ts.R, psi: 0, mirror: side === "R", seg: segOf(b) });
    }
  }
  BUILT = { GH, Rh0, gn, gc, ghDepth: t };
  return { els, GH, Rh0, q0, rom: ROM, refs: REFS, key: KEY, digits: DG };
}

// Posed arm elements (left side computed; right side mirrored). Inputs: the posed scapula transform (delta), the thorax
// (sternum) transform, the user's arm controls. Returns element transforms and joint readouts.
function poseArm(restEls, side, Ts, Tst, a) {
  const v = solveInput(a), q = jointAngles(v), S = chainT(q);
  const L = side === "L", TsL = L ? Ts : mirT(Ts), TstL = L ? Tst : mirT(Tst);
  const GH = app(TsL, BUILT.GH);
  const axis0 = mv(BUILT.Rh0, SHAFT);
  const Q = mm(rotvec([-v.flex * DEG, 0, v.abd * DEG]), axisAngle(axis0, v.rot * DEG));
  const Rh = mm(TstL.R, mm(Q, BUILT.Rh0)), H = { R: Rh, t: GH };
  const out = {};
  for (const el of restEls) {
    if (el.kind !== "arm" || el.side !== side) continue;
    const b = BONE[el.bone], T = comp(H, S[segOf(b)]), Tw = L ? T : mirT(T);
    out[el.id] = { o: app(Tw, L ? b.pivot : mv(MIR, b.pivot)), R: Tw.R };
  }
  // glenohumeral share: humerus relative to the scapula (rest = 0)
  const Rgh = mm(tr(TsL.R), mm(Rh, tr(BUILT.Rh0)));
  const ghAngle = Math.acos(Math.max(-1, Math.min(1, (Rgh[0][0] + Rgh[1][1] + Rgh[2][2] - 1) / 2))) / DEG;
  const elev = Math.acos(Math.max(-1, Math.min(1, -mv(Rh, SHAFT)[1] / 1))) / DEG;      // humeral elevation from vertical (thorax-free, world)
  return { els: out, input: v, q, GH: L ? GH : mv(MIR, GH), H: L ? H : mirT(H), ghAngle, elevation: elev };
}
// attachment frame for hand-held equipment (bars, dumbbells): grip centre on the palmar side of the metacarpal heads, axis across them
function gripFrame(els, side) {
  const E = Object.fromEntries(els.map((e) => [e.id, e])), w = (id, pA) => { const e = E[`${id}_${side}`], b = BONE[id], l = sub(pA, b.pivot); return C.toWorld(e, side === "L" ? l : [-l[0], l[1], l[2]]); };
  const h2 = w("MC2", DG[2].mcp), h5 = w("MC5", DG[5].mcp), c3 = w("MC3", DG[3].mcp), n = w("MC3", add(DG[3].mcp, mul(DG[3].n, 20)));
  return { parent: `MC3_${side}`, o: lerp(c3, n, 1), axis: nrm(sub(h5, h2)), palmar: nrm(sub(n, c3)) };
}

const API = { P, ARM, ROM, REFS, REST, KEY, DG, BONES, BONE, build, compile, poseArm, solveInput, jointAngles, chainT, limits, rhythm, ZERO_ARM, armZero, gripFrame, humerusR, CMC1, shapeOf, lim };
if (NODE) module.exports = API;
else root.ArmCore = API;
})(typeof self !== "undefined" ? self : this);
