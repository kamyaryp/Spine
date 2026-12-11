// Body: one smooth skin surface shaped by the rigged skeleton (stage 4: body).
//
// What it is
//   A single closed surface (signed distance field) around the finished skeleton. The trunk is one smooth loft (a chain
//   of rounded cross-sections on the vertebrae and pelvis, from the base of the neck to the crotch) that sets the
//   female outline: a waist between the ribs and the iliac crest, wide hips, a full seat. Major muscles, fat pads and
//   subcutaneous bone landmarks are soft shapes that blend into it and into each other; they are not drawn as separate
//   layers, but the point of the skin nearest to each one is named after it (hover regions: "Deltoid (left)",…).
//   The outline follows the owner's reference renders of the character (a curvy, smooth female figure), kept inside
//   ± 1.5 SD of the ANSUR II female girths: waist / hip girth ≈ 0.69, hip breadth +0.6 SD, waist breadth −0.9 SD.
//
// How it follows the rig
//   Every shape is written once in rest-pose world coordinates (mm) and bound to one or two bones. A shape bound to one
//   bone moves rigidly with it. A muscle runs from its origin (on one bone) to its insertion (on another): in a pose its
//   two ends move with their bones, so it stretches and shortens, and its cross-section changes with √(rest length /
//   length) so its volume stays constant: a shortened biceps or calf bulges, a stretched pectoral or latissimus thins.
//   The skin is rebuilt for every pose from the posed bones; nothing is stored per pose.
//
// How the shapes join
//   Shapes join with a polynomial smooth minimum (Quilez 2013), in groups. Each group blends smoothly only into its
//   parent group; any other contact is a plain union, drawn as a crease:
//     trunk, neck and head ← shoulder (deltoid) ← arm and hand ← each finger
//     trunk ← leg and foot ← each toe
//   So a hanging arm never melts into the side of the chest or the hip, the legs and the arms stay apart from each
//   other, and fingers stay apart. A few shapes are carved out (eye sockets above the closed eyelids, ear bowls, navel).
//
// Build (subject 183 cm, 78 kg, about 27 % body fat)
//   Girths follow the ANSUR II female survey (Gordon et al. 2014, NATICK/TR-15/007; female sample n = 1986, mean
//   stature 162.85 cm, mean weight 67.76 kg). For the same body shape, mass ∝ girth² × stature, so girths scale by
//   √((78 / 1830) / (67.76 / 1628.5)) = 1.012 from the female means (BODY.girthScale). Skeletal breadths (shoulders,
//   head, hands, feet) come from the approved skeleton, not from the survey. Body volume is checked against the weight:
//   density from Siri (1956) at 27 % fat, 495 / (27 + 450) = 1.038 kg/L, so 75.2 L of tissue plus ≈ 1.3 L of residual
//   lung and gut gas (Wilmore 1969) gives ≈ 76.5 L inside the skin.
//   Soft-tissue thickness over the skull and face follows facial tissue-depth tables (De Greef et al. 2006, female
//   means: glabella 5.5, nasion 6.5, mid-philtrum 11, upper lip 12, chin 11, zygoma 7 mm); the scalp is ≈ 6 mm.
//   Heel pad and forefoot pad as in the leg stage (Prichasuk 1994; Uzel et al. 2006). Muscle origins and insertions:
//   Gray's Anatomy (41st ed., 2016) and Netter, Atlas of Human Anatomy (7th ed., 2019).
//
// Approximations (see README): the shapes are smooth blobs, not muscle fibres; trunk muscles mostly lie under the
// loft and show only where they reach its surface (or when a pose stretches them out of it); fat thickness is not mapped region by
// region; the skin does not slide over bones and does not compress where body parts press together; the face is a
// neutral mannequin (closed eyes, closed mouth) with no hair; chest and groin are smooth.
//
// Units: mm. x = subject's left, y = up (floor 0), z = anterior.
(function (root) {
"use strict";
const NODE = typeof module !== "undefined" && module.exports;
const C = NODE ? require("./spine-core.js") : root.SpineCore;

// ---------- vector kit ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1)), lerp = (a, b, t) => add(a, mul(sub(b, a), t));
const DEG = Math.PI / 180;

// ---------- subject and references ----------
const BODY = {
  stature: 1830, mass: 78, fat: 0.27,
  girthScale: Math.sqrt((78 / 1830) / (67.76 / 1628.5)),            // 1.012
  density: 495 / (27 + 450),                                        // Siri 1956: 1.0377 kg/L at 27 % fat
  gas: 1.3,                                                         // L: residual lung volume and gut gas
};
BODY.volume = BODY.mass / BODY.density + BODY.gas;                  // ≈ 76.5 L inside the skin
// ANSUR II female means and SDs (cm), Gordon et al. 2014, summary statistics tables
const ANSUR_F = {
  stature: [162.85, 6.42], weight: [67.76, 10.98], chest: [94.69, 8.27], waist: [86.09, 9.99], buttock: [102.12, 7.59],
  thigh: [61.61, 5.58], lowerThigh: [40.07, 3.52], calf: [37.33, 2.85], ankle: [21.57, 1.49], biceps: [30.56, 3.08],
  forearm: [26.41, 1.85], wrist: [15.48, 0.78], neck: [32.98, 1.92], neckBase: [37.12, 1.97], head: [56.11, 1.94],
  hipBreadth: [35.38, 2.67], waistBreadth: [29.99, 3.30], waistDepth: [21.30, 3.14], chestDepth: [24.74, 2.73], buttockDepth: [23.29, 2.43],
  bideltoid: [45.03, 2.87], handBreadth: [7.82, 0.38], footBreadth: [9.27, 0.48], footLength: [24.63, 1.24],
};
const REFS = [
  "Gordon C.C. et al. 2014. 2012 Anthropometric Survey of U.S. Army Personnel: Methods and Summary Statistics. NATICK/TR-15/007 (ANSUR II; female n = 1986)",
  "Siri W.E. 1956. The gross composition of the body. Adv Biol Med Phys 4: 239–280 (density from % fat)",
  "Wilmore J.H. 1969. The use of actual, predicted and constant residual volumes in the assessment of body composition. Med Sci Sports 1: 87–90",
  "De Greef S. et al. 2006. Large-scale in-vivo Caucasian facial soft tissue thickness database. Forensic Sci Int 159S: S126–S146",
  "Prichasuk S. 1994. The heel pad in plantar heel pain. J Bone Joint Surg Br 76: 140–142; Uzel M. et al. 2006 (forefoot pad)",
  "Standring S. (ed.) 2016. Gray's Anatomy, 41st ed. (muscle origins and insertions)",
  "Netter F.H. 2019. Atlas of Human Anatomy, 7th ed.",
  "Quilez I. 2013. Smooth minimum; ellipsoid and round-cone distance functions (iquilezles.org)",
];
// Skin palette (proposed with this stage): outline, line, shade, mid, light, highlight. Hard tones, same ramp logic as bone.
const PALETTE = ["#3b2219", "#6d3f2e", "#a5684f", "#c98d6f", "#e2b294", "#f4d3bb"];

// ---------- parts (body-local numbering; the skeleton's part numbers are not used here) ----------
const PART_NAMES = {}, PART_KEYS = {}, LINE = {}, PART_REGION = {};
// body regions (for "colour by region" in the lab): from the shape's blending group and anchor bone
const REGIONS = { head: "Head", neck: "Neck", trunk: "Trunk", shoulder: "Shoulders", arm: "Arms", hand: "Hands", leg: "Legs", foot: "Feet" };
const NECK = ["Neck", "Throat", "Sternocleidomastoid", "Splenius and semispinalis", "Levator scapulae"];
function regionOf(s) {
  const g = s.g || "core", A = s.A;
  if (/^f\d$/.test(g)) return "hand"; if (/^t\d$/.test(g)) return "foot"; if (g === "sh") return "shoulder";
  if (g === "arm") return /^(CAPITATE|MC|PP|MP|DP)/.test(A) ? "hand" : "arm";
  if (g === "leg") return /^(CALCANEUS|TALUS|NAVICULAR|CUBOID|CUN|MT)/.test(A) ? "foot" : "leg";
  if (NECK.includes(s.part)) return "neck";
  if (s.part === "Trapezius") return "trunk";
  return /^(CRANIUM|MANDIBLE)/.test(A) ? "head" : "trunk";
}
let nextPart = 1;
function partOf(name, side) {
  const key = side ? `${name}|${side}` : name;
  if (!PART_KEYS[key]) { const id = nextPart++; PART_KEYS[key] = id; PART_NAMES[id] = side ? `${name} (${side === "L" ? "left" : "right"})` : name; }
  return PART_KEYS[key];
}

// ---------- groups: how shapes blend ----------
// each group blends into its parent with radius k; everything else is a plain union
const GROUPS = [{ id: "core", parent: -1, k: 0 }];
const GID = { core: 0 };
const addGroup = (id, parent, k) => { GID[id] = GROUPS.length; GROUPS.push({ id, parent: GID[parent], k }); };
for (const s of ["L", "R"]) { addGroup(`sh${s}`, "core", 14); addGroup(`arm${s}`, `sh${s}`, 7); addGroup(`leg${s}`, "core", 10); }
for (const s of ["L", "R"]) for (let i = 1; i <= 5; i++) addGroup(`f${s}${i}`, `arm${s}`, 2.5);
for (const s of ["L", "R"]) for (let i = 1; i <= 5; i++) addGroup(`t${s}${i}`, `leg${s}`, 2.5);

// ---------- the anatomy table (rest pose, world mm; left side, mirrored for the right) ----------
// E(part, bone, centre, radii, opt)          ellipsoid fixed to one bone; radii along world x, y, z (opt.rot: [rx, ry, rz]° turns)
// M(part, boneA, a, boneB, b, [ru, rv], opt) muscle belly: ellipsoid along a→b; ru along opt.u (default: x or z), rv across;
//                                            opt.at = centre along a→b (0.5), opt.hw = half length / |ab| (0.5)
// K(part, boneA, a, boneB, b, ra, rb, opt)   round cone (capsule) a→b
// opt.k: blend radius into what came before (default 10); opt.g: group (default from the bone); opt.neg: carve out;
// opt.bias: > 0 claims the hover name a little beyond its surface, < 0 yields it (base volumes)
const SPECS = [];
const sideOf = (bone) => (/_L$/.test(bone) ? "L" : /_R$/.test(bone) ? "R" : "");
function E(part, bone, c, r, opt = {}) { SPECS.push({ t: "E", part, A: bone, B: bone, c, r, ...opt, rigid: true }); }
function M(part, A, a, B, b, r, opt = {}) { SPECS.push({ t: "M", part, A, a, B, b, r, ...opt }); }
function K(part, A, a, B, b, ra, rb, opt = {}) { SPECS.push({ t: "K", part, A, a, B, b, ra, rb, ...opt }); }
// loft: a chain of cross-sections [bone, centre, [half-breadth, half-depth], roundness]; each pair of neighbours is one
// segment (a tapered superellipse tube with domed ends, cap = dome height), so the surface is one smooth piece that bends
// where its sections' bones bend. roundness 2 is an ellipse, 4 a squircle (a mix in between); higher values square the
// section off (a back is flat and broad).
// Between sections the size and roundness follow a cubic (Catmull-Rom) curve, so the outline has no kinks at the sections.
function L(part, secs, opt = {}) {
  const val = (i) => [secs[i][2][0], secs[i][2][1], secs[i][3] ?? 2], d = (i, j) => Math.hypot(...[0, 1, 2].map((k) => secs[j][1][k] - secs[i][1][k]));
  const slope = (i) => { const lo = Math.max(0, i - 1), hi = Math.min(secs.length - 1, i + 1), s = d(lo, i) + d(i, hi); return val(hi).map((v, k) => (v - val(lo)[k]) / s); };
  for (let i = 0; i + 1 < secs.length; i++) {
    const [A, a] = secs[i], [B, b] = secs[i + 1], va = val(i), vb = val(i + 1), l = d(i, i + 1);
    SPECS.push({ t: "L", part, A, a, B, b, ra: va.slice(0, 2), rb: vb.slice(0, 2), pa: va[2], pb: vb[2], ma: slope(i).map((m) => m * l), mb: slope(i + 1).map((m) => m * l), cap: opt.cap ?? 30, ...opt });
  }
}
const BASE = { bias: -4, k: 18 };

function table() {
  SPECS.length = 0;
  // The trunk comes first: its segments join each other without blending (their outlines already match at every section),
  // and every other trunk shape blends into it. The trunk is one loft from the upper chest to the crotch: a broad, squarish chest and back, a waist narrowed between the
  // ribs (end at y ≈ 1200) and the iliac crest (from y ≈ 1080), where no bone reaches past the spine, and wide hips
  L("Trunk", [["C7", [0, 1536, -24], [62, 50], 2.1], ["T2", [0, 1492, -20], [118, 80], 2.3], ["T5", [0, 1420, -14], [146, 104], 3], ["T8", [0, 1340, -13], [144, 104], 2.8],
    ["T11", [0, 1262, -10], [147, 95], 2.3], ["T12", [0, 1200, -6], [146, 91], 2.2], ["L3", [0, 1138, -2], [118, 86], 2.1],
    ["L5", [0, 1068, -6], [156, 94], 2.2], ["HIP_L", [0, 990, -18], [180, 108], 2.3], ["HIP_L", [0, 925, -22], [186, 110], 2.3],
    ["HIP_L", [0, 895, -14], [160, 96], 2.2]], { k: 0, cap: 34, mid: true });
  // ===== head (cranium; lower face on the mandible). Points from the skull's world landmarks (HeadCore.LM − el.H);
  //       soft-tissue depths after De Greef et al. 2006 (glabella ≈ 6, mid-philtrum ≈ 12, pogonion ≈ 11, zygion ≈ 8 mm) =====
  E("Scalp", "CRANIUM", [0, 1745, 21], [75, 71, 92], { k: 0, mid: true });
  E("Forehead", "CRANIUM", [0, 1730, 87], [50, 26, 32], { k: 18, mid: true });
  E("Temporalis", "CRANIUM", [58, 1722, 40], [13, 24, 30], { k: 16 });
  E("Face", "CRANIUM", [0, 1680, 74], [50, 42, 48], { k: 16, mid: true, bias: -3 });
  E("Cheek", "CRANIUM", [42, 1682, 82], [21, 21, 23], { k: 14 });
  E("Cheek", "CRANIUM", [58, 1690, 53], [12, 11, 24], { k: 8 });
  E("Cheek", "CRANIUM", [45, 1662, 64], [12, 14, 16], { k: 14 });
  E("Cheek", "MANDIBLE", [41, 1649, 72], [15, 17, 19], { k: 14 });
  E("Parotid region", "CRANIUM", [52, 1672, 34], [12, 24, 18], { k: 14 });
  E("Mastoid region", "CRANIUM", [50, 1680, 8], [18, 26, 24], { k: 12 });
  E("Parotid region", "CRANIUM", [40, 1652, 32], [13, 16, 16], { k: 12 });
  E("Scalp", "CRANIUM", [0, 1700, -24], [58, 34, 40], { k: 14, mid: true });
  M("Masseter", "CRANIUM", [57, 1686, 64], "MANDIBLE", [50, 1634, 50], [8, 13], { u: [1, 0, 0], k: 12 });
  E("Masseter", "MANDIBLE", [46, 1650, 40], [8, 13, 13], { k: 12 });
  E("Jaw", "MANDIBLE", [0, 1624, 62], [46, 27, 56], { k: 22, mid: true, bias: -2 });
  K("Jaw", "MANDIBLE", [46, 1632, 44], "MANDIBLE", [16, 1609, 100], 10, 10, { k: 16 });
  E("Chin", "MANDIBLE", [0, 1610, 105], [15, 14, 14], { k: 12, mid: true });
  E("Under the chin", "MANDIBLE", [0, 1614, 60], [40, 14, 34], { k: 16, mid: true });
  // mouth: the ring muscle stretches when the jaw opens; the lower lip and chin move with the mandible
  M("Orbicularis oris", "CRANIUM", [0, 1660, 101], "MANDIBLE", [0, 1626, 99], [36, 21], { u: [1, 0, 0], hw: 0.8, k: 12, mid: true });
  E("Upper lip", "CRANIUM", [0, 1650, 118], [27, 10, 12], { k: 5, mid: true });
  E("Lower lip", "MANDIBLE", [0, 1635, 117], [21, 9, 11], { k: 4, mid: true, crease: "Mouth", with: "Upper lip" });
  // nose: bridge from the nasion, tip ≈ 18 mm in front of the subnasale, wings
  K("Nose", "CRANIUM", [0, 1714, 113], "CRANIUM", [0, 1684, 133], 6, 7.5, { k: 5, mid: true });
  E("Nose", "CRANIUM", [0, 1679, 131], [7, 7, 8], { k: 4, mid: true });
  E("Nose", "CRANIUM", [0, 1704, 112], [12, 10, 8], { k: 6, mid: true });
  E("Nose", "CRANIUM", [9, 1673, 123], [6, 5, 6], { k: 8 });
  // eyes: a shallow socket under the brow, closed lids over the eyeball (centre ≈ (30, 1710, 88))
  E("Brow", "CRANIUM", [40, 1715, 90], [15, 8, 11], { k: 14 });
  E("Eye socket", "CRANIUM", [31, 1707, 112], [12, 8, 6], { k: 6, neg: true });
  E("Upper eyelid", "CRANIUM", [31, 1712, 89], [15, 10, 13], { k: 3 });
  E("Lower eyelid", "CRANIUM", [31, 1704, 89], [14, 7, 12], { k: 3, crease: "Eyelids", with: "Upper eyelid" });
  // ears: a flat shell just behind the porion (60, 1694, 23), its bowl carved out
  E("Ear", "CRANIUM", [71, 1697, 12], [7, 30, 16], { k: 4, rot: [-12, 0, 0] });
  E("Ear bowl", "CRANIUM", [77, 1693, 16], [4, 10, 7], { k: 2, neg: true });

  // ===== neck =====
  M("Neck", "C1", [0, 1670, -8], "C7", [0, 1530, -16], [38, 42], { u: [1, 0, 0], hw: 0.6, ...BASE, mid: true });
  E("Neck", "C1", [0, 1652, -12], [50, 30, 50], { ...BASE, mid: true });
  M("Throat", "MANDIBLE", [0, 1606, 50], "STERNUM", [0, 1505, 32], [22, 8], { u: [1, 0, 0], hw: 0.55, k: 18, mid: true });
  M("Sternocleidomastoid", "CRANIUM", [48, 1662, 11], "CLAV_L", [20, 1496, 40], [5, 7], { k: 18 });
  M("Splenius and semispinalis", "CRANIUM", [24, 1694, -46], "C7", [20, 1546, -44], [11, 10], { k: 16 });
  M("Trapezius", "CRANIUM", [16, 1702, -52], "C6", [10, 1565, -46], [7, 16], { u: [0, 0, 1], k: 16 });
  M("Trapezius", "C5", [14, 1560, -38], "SCAP_L", [200, 1492, -30], [25, 38], { u: [0, 1, 0], hw: 0.55, k: 28 });
  M("Trapezius", "T3", [24, 1460, -100], "SCAP_L", [150, 1478, -62], [7, 38], { u: [0, 0, 1], k: 26 });
  M("Trapezius", "T9", [16, 1320, -100], "SCAP_L", [100, 1458, -78], [6, 24], { u: [0, 0, 1], k: 26 });

  // ===== trunk: base volumes =====
  M("Levator scapulae", "C3", [26, 1620, -24], "SCAP_L", [92, 1500, -62], [10, 11], { at: 0.62, hw: 0.5, k: 16 });
  E("Levator scapulae", "SCAP_L", [90, 1505, -60], [22, 24, 20], { k: 16 });
  // subcutaneous bone: spinous processes, collarbones, acromion
  // (the mid-thoracic and lower lumbar segments lie under the trunk's surface and were dropped)
  for (const [A, a, B, b] of [["C7", [0, 1542, -64], "T4", [0, 1437, -98]], ["T8", [0, 1331, -98], "T12", [0, 1232, -90]], ["T12", [0, 1232, -90], "L3", [0, 1144, -68]]])
    K("Spine (spinous processes)", A, a, B, b, 9, 9, { k: 10, mid: true });
  for (const [a, b] of [[[18, 1492, 37], [60, 1498, 33]], [[60, 1498, 33], [105, 1504, 10]], [[105, 1504, 10], [150, 1508, -18]], [[150, 1508, -18], [170, 1508, -20]]])
    K("Collarbone", "CLAV_L", a, "CLAV_L", b, 15, 15, { k: 10, bias: 1 });
  K("Sternum", "STERNUM", [0, 1488, 46], "STERNUM", [0, 1356, 80], 8, 8, { k: 12, mid: true });
  K("Sternum", "STERNUM", [0, 1356, 80], "STERNUM", [0, 1322, 74], 8, 8, { k: 12, mid: true });
  K("Shoulder blade (spine)", "SCAP_L", [92, 1458, -78], "SCAP_L", [151, 1481, -80], 6, 6, { k: 16 });
  K("Shoulder blade (spine)", "SCAP_L", [151, 1481, -80], "SCAP_L", [205, 1500, -52], 6, 7, { k: 16 });
  E("Hip bone (iliac spine)", "HIP_L", [118, 1012, 50], [16, 30, 14], { k: 14 });
  E("Supraspinatus", "SCAP_L", [150, 1500, -46], [40, 20, 28], { k: 20 });
  E("Supraspinatus", "SCAP_L", [122, 1486, -62], [30, 18, 20], { k: 20 });
  // back
  for (const [A, a, B, b, r] of [["S", [28, 1000, -80], "L3", [28, 1146, -74], [30, 22]], ["L3", [28, 1146, -74], "T12", [27, 1250, -86], [26, 18]],
    ["T12", [27, 1250, -86], "T6", [26, 1410, -100], [20, 13]], ["T6", [26, 1410, -98], "T2", [22, 1490, -86], [15, 10]]])
    M("Erector spinae", A, a, B, b, r, { u: [1, 0, 0], hw: 0.56, k: 26 });
  E("Latissimus dorsi", "RIB8_L", [114, 1305, -54], [26, 66, 32], { k: 30 });
  M("Latissimus dorsi", "T10", [76, 1282, -88], "HUMERUS_L", [196, 1446, -40], [10, 26], { u: [0.5, 0, -1], at: 0.42, hw: 0.6, k: 16 });
  E("Infraspinatus", "SCAP_L", [150, 1430, -84], [38, 36, 10], { k: 30 });
  E("Subscapularis", "SCAP_L", [132, 1422, -52], [38, 50, 28], { k: 30 });
  E("Teres major", "SCAP_L", [114, 1372, -84], [18, 18, 14], { k: 24 });
  E("Teres minor", "SCAP_L", [186, 1460, -62], [18, 24, 16], { k: 30 });
  M("Teres major", "SCAP_L", [110, 1375, -86], "HUMERUS_L", [200, 1440, -38], [12, 14], { k: 20 });
  E("Rhomboid", "SCAP_L", [70, 1440, -96], [22, 42, 8], { k: 30 });
  // chest
  E("Serratus anterior", "RIB6_L", [126, 1365, 10], [20, 72, 40], { k: 18 });
  E("Side of the chest", "RIB5_L", [112, 1412, -30], [22, 40, 34], { k: 22 });
  E("Side of the chest", "RIB8_L", [128, 1292, -18], [28, 62, 64], { k: 22 });
  E("Pectoralis minor", "RIB3_L", [72, 1440, 55], [36, 30, 16], { k: 16 });
  M("Pectoralis major", "STERNUM", [26, 1400, 84], "HUMERUS_L", [204, 1452, -8], [16, 40], { u: [0.3, 0, 1], at: 0.5, hw: 0.5, k: 18 });
  M("Pectoralis major", "CLAV_L", [62, 1494, 42], "HUMERUS_L", [208, 1458, -6], [14, 24], { u: [0, 0.4, 1], k: 14 });
  E("Breast", "RIB4_L", [88, 1400, 70], [50, 44, 26], { k: 30, bias: 2 });
  E("Breast", "RIB4_L", [92, 1378, 88], [48, 42, 32], { k: 24, bias: 2 });
  // abdomen
  M("Rectus abdominis", "CC6_L", [34, 1290, 66], "HIP_L", [18, 950, 60], [28, 9], { u: [1, 0, 0], hw: 0.52, k: 26 });
  M("External oblique", "RIB10_L", [110, 1235, -2], "HIP_L", [120, 1070, 6], [10, 44], { u: [1, 0, 0], hw: 0.6, k: 26 });
  // subcutaneous fat over the flanks and above the iliac crest (the female waist keeps a mild indentation)
  E("Lower abdomen", "HIP_L", [0, 1000, 62], [86, 48, 22], { k: 30, mid: true });
  E("Navel", "L4", [0, 1105, 110], [5, 6, 6], { k: 3, neg: true, mid: true });
  E("Pubic region", "HIP_L", [0, 935, 72], [52, 32, 20], { k: 20, mid: true });
  E("Perineum", "HIP_L", [0, 880, 4], [54, 24, 50], { k: 20, mid: true });
  // pelvis and hips
  M("Gluteus maximus", "HIP_L", [40, 1010, -100], "FEMUR_L", [128, 850, -50], [54, 70], { u: [0, 0, -1], at: 0.45, hw: 0.62, k: 32 });
  E("Buttock (fat)", "HIP_L", [66, 868, -48], [30, 26, 30], { k: 20 });
  E("Buttock (fat)", "HIP_L", [74, 935, -108], [76, 82, 54], { k: 36 });

  // ===== shoulder (blends into chest and back; the arm blends into it) =====
  M("Deltoid", "SCAP_L", [222, 1508, -36], "HUMERUS_L", [242, 1344, -30], [27, 38], { u: [1, 0, 0], at: 0.37, hw: 0.4, k: 16, g: "sh" });
  M("Deltoid", "CLAV_L", [168, 1505, 4], "HUMERUS_L", [236, 1350, -20], [16, 24], { u: [0.7, 0, 0.7], at: 0.4, hw: 0.45, k: 14, g: "sh" });
  M("Deltoid", "SCAP_L", [180, 1492, -78], "HUMERUS_L", [234, 1350, -42], [18, 26], { u: [0.7, 0, -0.7], at: 0.36, hw: 0.45, k: 14, g: "sh" });
  // under the deltoid: the rotator cuff on the scapula and the capsule round the humeral head keep the joint covered
  // when the arm is raised and the deltoid slides off it
  E("Rotator cuff", "SCAP_L", [186, 1468, -36], [26, 30, 30], { k: 16, g: "sh" });
  E("Shoulder joint", "HUMERUS_L", [210, 1471, -33], [32, 32, 32], { k: 16, g: "sh" });
  E("Shoulder (acromion)", "SCAP_L", [205, 1508, -22], [22, 12, 26], { k: 12, g: "sh" });
  E("Armpit", "HUMERUS_L", [182, 1452, -32], [24, 30, 30], { k: 14, g: "sh" });

  // ===== arm (arm group) =====
  K("Upper arm", "HUMERUS_L", [214, 1430, -34], "HUMERUS_L", [216, 1190, -36], 47, 38, { ...BASE, g: "arm" });
  M("Biceps brachii", "SCAP_L", [178, 1496, 4], "RADIUS_L", [222, 1124, -18], [18, 17], { u: [1, 0, 0], at: 0.6, hw: 0.3, k: 14, g: "arm" });
  M("Brachialis", "HUMERUS_L", [226, 1262, -22], "ULNA_L", [216, 1132, -22], [14, 18], { u: [1, 0, 0], k: 14, g: "arm" });
  M("Triceps brachii", "SCAP_L", [192, 1440, -56], "ULNA_L", [214, 1170, -58], [20, 22], { u: [1, 0, 0], at: 0.48, hw: 0.42, k: 14, g: "arm" });
  E("Elbow (olecranon)", "ULNA_L", [214, 1163, -58], [13, 12, 9], { k: 8, g: "arm" });
  K("Forearm", "ULNA_L", [215, 1152, -32], "RADIUS_L", [221, 990, 10], 44.5, 31, { ...BASE, g: "arm" });
  // the distal forearm and wrist are flat: wider from radius to ulna (≈ 56 mm with the skin) than from palm to back (≈ 42 mm)
  M("Forearm", "RADIUS_L", [220, 1060, -8], "RADIUS_L", [225, 925, 33], [23, 30], { u: [1, 0, 0], hw: 0.55, ...BASE, g: "arm" });
  M("Brachioradialis", "HUMERUS_L", [244, 1222, -30], "RADIUS_L", [220, 930, 42], [14, 16], { at: 0.32, hw: 0.3, k: 14, g: "arm" });
  M("Wrist and finger flexors", "HUMERUS_L", [186, 1158, -42], "RADIUS_L", [212, 930, 26], [17, 19], { at: 0.36, hw: 0.34, k: 14, g: "arm" });
  M("Wrist and finger extensors", "HUMERUS_L", [242, 1168, -32], "RADIUS_L", [236, 935, 18], [14, 16], { at: 0.36, hw: 0.34, k: 14, g: "arm" });
  M("Wrist", "RADIUS_L", [223, 960, 24], "CAPITATE_L", [226, 888, 40], [22, 30], { u: [1, 0, 0], hw: 0.6, k: 10, g: "arm" });
  // hand: palm, back of the hand, thenar and hypothenar pads, the thumb web
  E("Palm", "MC3_L", [221, 860, 42], [16, 38, 38], { k: 8, g: "arm" });
  E("Back of the hand", "MC3_L", [233, 862, 38], [11, 34, 34], { k: 8, g: "arm" });
  M("Thenar muscles", "MC1_L", [214, 898, 46], "PP1_L", [196, 864, 64], [16, 15], { at: 0.55, k: 6, g: "arm" });
  E("Thenar muscles", "MC1_L", [204, 893, 52], [14, 16, 12], { k: 6, g: "arm" });
  E("Thenar muscles", "MC1_L", [188, 860, 58], [11, 11, 11], { k: 6, g: "arm" });
  E("Palm", "MC2_L", [211, 840, 55], [10, 16, 10], { k: 6, g: "arm" });
  E("Back of the hand", "MC5_L", [235, 884, 22], [10, 16, 12], { k: 8, g: "arm" });
  E("Hypothenar muscles", "MC5_L", [224, 862, 16], [12, 26, 10], { k: 6, g: "arm" });
  M("Thumb web", "MC2_L", [224, 870, 50], "PP1_L", [194, 860, 66], [7, 10], { k: 5, g: "arm" });

  // ===== leg (leg group) =====
  E("Thigh", "FEMUR_L", [96, 820, -4], [93, 215, 116], { ...BASE, g: "leg" });
  K("Thigh", "FEMUR_L", [97, 780, -2], "FEMUR_L", [95, 700, -2], 90, 86, { ...BASE, g: "leg" });
  K("Thigh", "FEMUR_L", [95, 700, -2], "FEMUR_L", [90, 560, -2], 86, 56, { ...BASE, g: "leg" });
  M("Iliopsoas", "HIP_L", [62, 1050, 28], "FEMUR_L", [76, 880, 4], [22, 26], { k: 14, g: "leg" });
  M("Tensor fasciae latae", "HIP_L", [126, 1028, 50], "FEMUR_L", [152, 848, 8], [12, 18], { u: [1, 0, 0], k: 16, g: "leg" });
  M("Sartorius", "HIP_L", [124, 1028, 58], "TIBIA_L", [56, 468, 8], [8, 15], { k: 10, g: "leg" });
  M("Rectus femoris", "HIP_L", [114, 990, 44], "PATELLA_L", [88, 562, 36], [26, 30], { u: [0, 0, 1], at: 0.5, hw: 0.45, k: 12, g: "leg" });
  M("Vastus lateralis", "FEMUR_L", [146, 898, -6], "PATELLA_L", [112, 548, 24], [26, 34], { u: [1, 0, 0], at: 0.52, hw: 0.48, k: 12, g: "leg" });
  M("Vastus medialis", "FEMUR_L", [82, 800, 4], "PATELLA_L", [66, 542, 26], [20, 22], { u: [1, 0, 0], at: 0.64, hw: 0.4, k: 16, g: "leg" });
  M("Adductor longus", "HIP_L", [24, 926, 50], "FEMUR_L", [96, 752, -18], [24, 28], { k: 12, g: "leg" });
  M("Adductor magnus", "HIP_L", [56, 862, -30], "FEMUR_L", [62, 562, -10], [28, 32], { at: 0.45, hw: 0.45, k: 12, g: "leg" });
  M("Gracilis", "HIP_L", [14, 914, 30], "TIBIA_L", [58, 466, -6], [10, 15], { k: 10, g: "leg" });
  M("Biceps femoris", "HIP_L", [72, 860, -46], "FIBULA_L", [120, 480, -18], [24, 26], { u: [0, 0, 1], at: 0.46, hw: 0.45, k: 12, g: "leg" });
  M("Semitendinosus and semimembranosus", "HIP_L", [60, 860, -46], "TIBIA_L", [60, 482, -24], [25, 27], { u: [0, 0, 1], at: 0.46, hw: 0.45, k: 12, g: "leg" });
  E("Knee", "FEMUR_L", [87, 518, -2], [44, 39, 42], { ...BASE, g: "leg" });
  E("Knee (patella)", "PATELLA_L", [90, 530, 40], [27, 34, 18], { k: 14, g: "leg" });
  K("Lower leg", "TIBIA_L", [90, 472, -10], "TIBIA_L", [89, 360, -20], 52, 58, { ...BASE, g: "leg" });
  K("Lower leg", "TIBIA_L", [89, 360, -20], "TIBIA_L", [88, 118, -12], 58, 28.5, { ...BASE, g: "leg" });
  K("Shin (tibia)", "TIBIA_L", [86, 440, 8], "TIBIA_L", [80, 120, 2], 22, 17, { k: 8, g: "leg" });
  M("Gastrocnemius", "FEMUR_L", [62, 536, -30], "CALCANEUS_L", [84, 42, -56], [26, 30], { u: [1, 0, 0], at: 0.3, hw: 0.19, k: 26, g: "leg" });
  M("Gastrocnemius", "FEMUR_L", [114, 536, -30], "CALCANEUS_L", [86, 42, -56], [22, 26], { u: [1, 0, 0], at: 0.28, hw: 0.18, k: 26, g: "leg" });
  M("Soleus", "TIBIA_L", [96, 420, -40], "CALCANEUS_L", [84, 40, -56], [28, 36], { u: [0, 0, 1], at: 0.38, hw: 0.27, k: 26, g: "leg" });
  M("Tibialis anterior", "TIBIA_L", [106, 458, 12], "CUN1_L", [82, 118, 28], [12, 14], { at: 0.4, hw: 0.32, k: 22, g: "leg" });
  M("Fibularis longus", "FIBULA_L", [126, 470, -10], "FIBULA_L", [120, 92, -26], [10, 12], { at: 0.42, hw: 0.3, k: 20, g: "leg" });
  // Ankle down (this line to the toes): shape fitted to the owner's Blender model ("iteration-4-athletic-studio-setup",
  // object "body", shape only, its rig ignored). Its foot is 239.5 mm long against 278 mm for ours, which is set by the
  // approved bones and ANSUR foot length, so the reference was scaled ×1.16 along the foot and ×1.13 across, heights kept.
  // Fit: positions, radii and blend widths of these shapes, minimising the distance to 22,039 reference points with
  // ≥ 1 mm of skin over every foot bone, the lower leg above 160 mm unchanged and the sole on the floor. Mean gap
  // 4.4 → 1.8 mm. Three shapes were then widened by hand for cover (medial malleolus, second and little toes).
  K("Achilles tendon", "TIBIA_L", [86.1, 199, -47.3], "CALCANEUS_L", [87.8, 27.3, -56.7], 8.5, 6, { k: 14, g: "leg" });
  K("Ankle", "TIBIA_L", [89.9, 120.2, 2], "CALCANEUS_L", [95.8, 45, 2.4], 27.1, 35.2, { ...BASE, g: "leg" });
  E("Ankle", "TALUS_L", [88.7, 77.9, 24.3], [23.6, 13.7, 36.4], { k: 24.1, g: "leg" });
  E("Ankle (medial malleolus)", "TIBIA_L", [59.7, 84, -9], [8, 26.7, 15], { k: 12.8, g: "leg" });
  E("Ankle (lateral malleolus)", "FIBULA_L", [118.8, 77.6, -17.5], [6.4, 26.6, 15.9], { k: 10.3, g: "leg" });
  E("Ankle (lateral malleolus)", "FIBULA_L", [108.3, 117.2, -13.3], [7.4, 35.8, 19.3], { k: 14.5, g: "leg" });
  // Kager's fat pad fills the space between the Achilles tendon and the deep flexors
  K("Ankle", "TIBIA_L", [79.4, 157, -27], "CALCANEUS_L", [91.4, 50, -35.3], 6, 30.6, { k: 17.1, g: "leg" });
  // foot (tarsus and metatarsus move as one; heel pad ≈ 11–17 mm, forefoot pad ≈ 10 mm thick under the bones)
  E("Heel", "CALCANEUS_L", [89.8, 27.4, -27.9], [35.2, 26.7, 38.5], { k: 15.5, g: "leg" });
  E("Instep", "MT1_L", [79.3, 41.7, 62.8], [23.5, 26.7, 61.3], { ...BASE, k: 8.9, g: "leg" });
  E("Dorsum of the foot", "MT2_L", [101.5, 37, 64.4], [44.4, 18.8, 38.6], { k: 9.1, g: "leg" });
  E("Outer edge of the foot", "MT5_L", [117.7, 21.4, 62.9], [24.3, 14.1, 61.9], { k: 19.3, g: "leg" });
  E("Dorsum of the foot", "MT2_L", [107.5, 19.2, 108.7], [54.6, 18.5, 44], { k: 16, g: "leg" });
  E("Ball of the foot", "MT2_L", [96.1, 15.3, 131.6], [36.7, 14.5, 22.5], { k: 5.2, g: "leg" });
  E("Sole", "CALCANEUS_L", [120.8, 20.9, 69.7], [6, 9.5, 73.8], { k: 7.3, g: "leg" });
  M("Abductor hallucis", "CALCANEUS_L", [79.5, 28.2, -10.6], "MT1_L", [62.8, 23.5, 117.3], [6.7, 10], { k: 3.6, g: "leg" });
  E("Extensor digitorum brevis", "MT2_L", [104.5, 54.1, 38.3], [32.2, 15.4, 31.2], { k: 24.8, g: "leg" });

  // ===== fingers (one group each; thumb = 1): capsules joint to joint, the last one ending 1 mm short of the bone tip =====
  const fin = (i, pts, rs) => { for (let j = 0; j < pts.length - 1; j++) K(["Thumb", "Index finger", "Middle finger", "Ring finger", "Little finger"][i - 1],
    pts[j][0], pts[j][1], pts[j][0], pts[j + 1][1], rs[j], rs[j + 1], { k: 2, g: `f${i}` }); };
  fin(1, [["PP1_L", [189, 864, 69]], ["DP1_L", [172, 840, 81]], ["DP1_L", [157.6, 819.8, 86.8]]], [13.5, 10.8, 8.2]);
  fin(2, [["PP2_L", [213, 831, 61]], ["MP2_L", [202, 791, 64]], ["DP2_L", [189, 770, 62]], ["DP2_L", [177.6, 755.8, 58.2]]], [9.5, 8.5, 7.5, 6.6]);
  fin(3, [["PP3_L", [224, 831, 47]], ["MP3_L", [212, 785, 48]], ["DP3_L", [196, 762, 42]], ["DP3_L", [182.6, 746.7, 35.3]]], [9.8, 8.8, 7.6, 6.8]);
  fin(4, [["PP4_L", [230, 837, 32]], ["MP4_L", [217, 796, 27]], ["DP4_L", [200, 776, 17]], ["DP4_L", [184.7, 766.5, 6.5]]], [9.2, 8.2, 7.2, 6.4]);
  fin(5, [["PP5_L", [233, 843, 19]], ["MP5_L", [220, 810, 11]], ["DP5_L", [206, 800, 3]], ["DP5_L", [189.8, 794.3, -5.6]]], [8.4, 7.4, 6.6, 6]);
  // ===== toes =====
  const toe = (i, pts, rs) => { for (let j = 0; j < pts.length - 1; j++) K(["Big toe", "Second toe", "Third toe", "Fourth toe", "Little toe"][i - 1],
    pts[j][0], pts[j][1], pts[j][0], pts[j + 1][1], rs[j], rs[j + 1], { k: 2, g: `t${i}` }); };
  toe(1, [["PPT1_L", [70.7, 24.7, 133.2]], ["DPT1_L", [79.8, 16.1, 172]], ["DPT1_L", [85.9, 11.6, 196.6]]], [19.3, 13.1, 12.6]);
  toe(2, [["PPT2_L", [96.1, 21.6, 143.9]], ["MPT2_L", [97.6, 17.6, 175.2]], ["DPT2_L", [99.1, 11.3, 192.3]], ["DPT2_L", [102.5, 10, 198.5]]], [9.6, 7.2, 6.9, 6.9]);
  toe(3, [["PPT3_L", [107.2, 20.1, 143.2]], ["MPT3_L", [112.9, 17.7, 171.6]], ["DPT3_L", [114.3, 9.1, 181.5]], ["DPT3_L", [121.1, 10, 186.1]]], [9.5, 9.5, 7.8, 7]);
  toe(4, [["PPT4_L", [120.4, 21, 134]], ["MPT4_L", [129.4, 15.9, 159]], ["DPT4_L", [132.4, 13.6, 163.5]], ["DPT4_L", [133.3, 9.5, 173.6]]], [8.1, 5.9, 5.9, 5.9]);
  toe(5, [["PPT5_L", [128.6, 21.6, 131.5]], ["MPT5_L", [146.1, 13.2, 139.7]], ["DPT5_L", [146.3, 12.5, 142]], ["DPT5_L", [146.8, 11, 155.6]]], [7.3, 6.6, 6, 5.8]);
  return SPECS.slice();
}

// ---------- binding to the skeleton ----------
const mir = (v) => [-v[0], v[1], v[2]], mirBone = (b) => b.replace(/_L$/, "_R");
const groupOf = (s, side) => {
  const g = s.g || "core";
  if (g === "arm" || g === "leg" || g === "sh") return GID[`${g}${side}`];
  if (/^[ft]\d$/.test(g)) return GID[`${g[0]}${side}${g[1]}`];
  return GID[g] ?? 0;
};
function expand() {
  const out = [];
  for (const s of table()) {
    const sided = !s.mid && (sideOf(s.A) || sideOf(s.B) || (s.c ? s.c[0] > 1 : s.a[0] > 1 || s.b[0] > 1));
    const sides = sided ? ["L", "R"] : [""];
    for (const side of sides) {
      const q = { ...s, side };
      if (side === "R") { q.A = mirBone(s.A); q.B = mirBone(s.B); if (s.c) q.c = mir(s.c); if (s.a) { q.a = mir(s.a); q.b = mir(s.b); } if (s.u) q.u = mir(s.u); if (s.rot) q.rot = [s.rot[0], -s.rot[1], -s.rot[2]]; }
      q.pid = partOf(s.part, side || null);
      if (!PART_REGION[q.pid]) PART_REGION[q.pid] = regionOf(s);
      q.g = groupOf(s, side || "L");
      out.push(q);
    }
  }
  // creases: the named partner on the same side
  for (const q of out) if (q.crease) { q.creasePid = partOf(q.crease, q.side || null); LINE[q.creasePid] = 1; PART_REGION[q.creasePid] = PART_REGION[q.pid]; q.partner = out.findIndex((o) => o.part === q.with && o.side === q.side); }
  return out;
}
const rotM = (r) => { // x, then y, then z turns (degrees), as a matrix applied to world axes
  const [a, b, c] = r.map((v) => v * DEG), cx = Math.cos(a), sx = Math.sin(a), cy = Math.cos(b), sy = Math.sin(b), cz = Math.cos(c), sz = Math.sin(c);
  const Rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]], Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], Rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
  const mm = (A, B) => A.map((row) => [0, 1, 2].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j]));
  return mm(Rz, mm(Ry, Rx));
};
// build(skeleton) → body definition bound to the rest skeleton (els with ids, rest transforms)
function build(sk) {
  const els = sk.els, E_ = {}; els.forEach((e, k) => { E_[e.id] = k; });
  const specs = expand(), prims = [];
  for (const s of specs) {
    const iA = E_[s.A], iB = E_[s.B];
    if (iA === undefined || iB === undefined) throw new Error(`body: unknown bone ${s.A} / ${s.B}`);
    const eA = els[iA], eB = els[iB], P = { t: s.t === "E" || s.t === "M" ? "E" : s.t, pid: s.pid, g: s.g, k: s.k ?? 10, neg: !!s.neg, bias: s.bias || 0, iA, iB, crease: s.creasePid || 0, partner: s.partner ?? -1 };
    if (s.t === "E") {                         // rigid ellipsoid: centre and three axes on one bone
      const R = s.rot ? rotM(s.rot) : [[1, 0, 0], [0, 1, 0], [0, 0, 1]], ax = [0, 1, 2].map((j) => [R[0][j], R[1][j], R[2][j]]);
      const l0 = C.toLocal(eA, s.c);
      P.la = l0; P.lax = ax.map((d) => sub(C.toLocal(eA, add(s.c, d)), l0)); P.r = s.r.slice(); P.rigid = true;
    } else {
      P.la = C.toLocal(eA, s.a); P.lb = C.toLocal(eB, s.b); P.L0 = len(sub(s.b, s.a));
      if (s.t === "M") {
        const w = norm(sub(s.b, s.a)); let u = s.u || (Math.abs(w[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1]);
        u = norm(sub(u, mul(w, dot(u, w)))); P.lu = sub(C.toLocal(eA, add(s.a, u)), P.la);
        P.r = s.r.slice(); P.at = s.at ?? 0.5; P.hw = s.hw ?? 0.5; P.vol = iA !== iB;
      } else if (s.t === "L") {
        P.lu = sub(C.toLocal(eA, add(s.a, [1, 0, 0])), P.la); P.luB = sub(C.toLocal(eB, add(s.b, [1, 0, 0])), P.lb);
        P.ra = s.ra.slice(); P.rb = s.rb.slice(); P.pa = s.pa; P.pb = s.pb; P.cap = s.cap; P.ma = s.ma; P.mb = s.mb;
      } else { P.ra = s.ra; P.rb = s.rb; }
    }
    prims.push(P);
  }
  // a left shape followed by its mirror image in the same group: blended as a pair (see compileBody), so a symmetric pose
  // gives an exactly symmetric skin
  for (let i = 0; i + 1 < prims.length; i++) if (specs[i].side === "L" && specs[i + 1].side === "R" && specs[i + 1].part === specs[i].part && prims[i].g === prims[i + 1].g) prims[i].twin = true;
  return { prims, groups: GROUPS, names: PART_NAMES, line: LINE };
}

// ---------- posing: world-space primitives for a posed skeleton (same element order as the rest skeleton) ----------
function posePrims(def, els) {
  return def.prims.map((P) => {
    const eA = els[P.iA], base = { t: P.t, pid: P.pid, g: P.g, k: P.k, neg: P.neg, bias: P.bias, crease: P.crease, partner: P.partner, twin: P.twin };
    if (P.rigid) {
      const c = C.toWorld(eA, P.la), ax = P.lax.map((d) => sub(C.toWorld(eA, add(P.la, d)), c));
      return ell({ ...base }, c, ax, P.r);
    }
    const a = C.toWorld(eA, P.la), b = C.toWorld(els[P.iB], P.lb);
    if (P.t === "K") return cone({ ...base }, a, b, P.ra, P.rb);
    if (P.t === "L") {
      const uA = sub(C.toWorld(eA, add(P.la, P.lu)), a), uB = sub(C.toWorld(els[P.iB], add(P.lb, P.luB)), b);
      return loft({ ...base, ma: P.ma, mb: P.mb }, a, b, add(uA, uB), P.ra, P.rb, P.pa, P.pb, P.cap);
    }
    const ab = sub(b, a), L = len(ab) || 1e-6, w = mul(ab, 1 / L);
    let u = sub(C.toWorld(eA, add(P.la, P.lu)), a); u = sub(u, mul(w, dot(u, w)));
    if (len(u) < 1e-6) u = Math.abs(w[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1];
    u = norm(sub(u, mul(w, dot(u, w)))); const v = cross(w, u);
    const s = P.vol ? Math.max(0.8, Math.min(1.25, Math.sqrt(P.L0 / L))) : 1;          // constant volume: thicker when shorter
    return ell({ ...base, stretch: L / P.L0 }, lerp(a, b, P.at), [u, v, w], [P.r[0] * s, P.r[1] * s, P.hw * L]);
  });
}
function ell(P, c, ax, r) {
  P.t = "E"; P.c = c; P.r = r;
  P.A = ax.map((d, i) => mul(norm(d), 1 / r[i])); P.A2 = ax.map((d, i) => mul(norm(d), 1 / (r[i] * r[i])));
  const h = [0, 1, 2].map((j) => Math.sqrt(ax.reduce((s, d, i) => s + (norm(d)[j] * r[i]) ** 2, 0)));
  P.box = [c[0] - h[0], c[1] - h[1], c[2] - h[2], c[0] + h[0], c[1] + h[1], c[2] + h[2]];
  return P;
}
function cone(P, a, b, ra, rb) {
  P.t = "K"; P.a = a; P.b = b; P.ra = ra; P.rb = rb;
  const ba = sub(b, a), l2 = dot(ba, ba) || 1e-9, rr = ra - rb;
  P.ba = ba; P.l2 = l2; P.rr = rr; P.a2 = l2 - rr * rr; P.il2 = 1 / l2;
  P.box = [Math.min(a[0] - ra, b[0] - rb), Math.min(a[1] - ra, b[1] - rb), Math.min(a[2] - ra, b[2] - rb), Math.max(a[0] + ra, b[0] + rb), Math.max(a[1] + ra, b[1] + rb), Math.max(a[2] + ra, b[2] + rb)];
  return P;
}
function loft(P, a, b, u, ra, rb, pa, pb, cap) {
  const ab = sub(b, a), L = len(ab) || 1e-6, w = mul(ab, 1 / L);
  u = sub(u, mul(w, dot(u, w))); u = len(u) < 1e-6 ? (Math.abs(w[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1]) : norm(u);
  Object.assign(P, { t: "L", a, b, w, u, v: cross(w, u), L, ra, rb, pa, pb, cap, sc: 1 / Math.hypot(1, 1.5 * Math.max(Math.abs(rb[0] - ra[0]), Math.abs(rb[1] - ra[1]), Math.abs(P.ma[0]), Math.abs(P.ma[1]), Math.abs(P.mb[0]), Math.abs(P.mb[1])) / L) });
  // bounds: each section lies inside its breadth × depth rectangle (5 % spare for the cubic between sections), domes along the axis
  const Rx = Math.max(ra[0], rb[0]) * 1.05, Rz = Math.max(ra[1], rb[1]) * 1.05, v = P.v, h = [0, 1, 2].map((j) => Math.abs(u[j]) * Rx + Math.abs(v[j]) * Rz + Math.abs(w[j]) * cap + 1);
  P.box = [Math.min(a[0], b[0]) - h[0], Math.min(a[1], b[1]) - h[1], Math.min(a[2], b[2]) - h[2], Math.max(a[0], b[0]) + h[0], Math.max(a[1], b[1]) + h[1], Math.max(a[2], b[2]) + h[2]];
  return P;
}
function primD(P, x, y, z) {
  if (P.t === "L") {
    // superellipse radius s in the section plane, a dome past either end; distance ≈ (F − 1) / |∇F|
    const qx = x - P.a[0], qy = y - P.a[1], qz = z - P.a[2], t = (qx * P.w[0] + qy * P.w[1] + qz * P.w[2]) / P.L, tc = t < 0 ? 0 : t > 1 ? 1 : t;
    const t2 = tc * tc, t3 = t2 * tc, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + tc, h01 = 3 * t2 - 2 * t3, h11 = t3 - t2, ma = P.ma, mb = P.mb;
    const rx = h00 * P.ra[0] + h10 * ma[0] + h01 * P.rb[0] + h11 * mb[0], rz = h00 * P.ra[1] + h10 * ma[1] + h01 * P.rb[1] + h11 * mb[1], p = h00 * P.pa + h10 * ma[2] + h01 * P.pb + h11 * mb[2];
    const ux = Math.abs(qx * P.u[0] + qy * P.u[1] + qz * P.u[2]), vz = Math.abs(qx * P.v[0] + qy * P.v[1] + qz * P.v[2]);
    const hl = t < 0 ? -t * P.L : t > 1 ? (t - 1) * P.L : 0;
    // far away: the section lies in its breadth × depth rectangle, so the gap to that box is a safe lower bound (the cells
    // keep only distances up to their margin, far below this)
    const far = Math.max(ux - rx, vz - rz, hl - P.cap); if (far > 64) return far;
    const ax = ux / rx, az = vz / rz, h = t < 0 ? -hl / P.cap : hl / P.cap;
    // roundness p (2–4) mixes an ellipse (p = 2) with a squircle (p = 4): only square roots, no powers
    const m = (p - 2) / 2, a2 = ax * ax, z2 = az * az, s2 = Math.sqrt(a2 + z2), s4 = Math.sqrt(Math.sqrt(a2 * a2 + z2 * z2)), s = s2 + m * (s4 - s2), F = Math.sqrt(s * s + h * h);
    if (F < 1e-6) return -Math.min(rx, rz);
    const i2 = s2 > 1e-9 ? 1 / s2 : 0, i4 = s4 > 1e-9 ? 1 / s4 : 0, x4 = ax * i4, q4 = az * i4;
    const gx = ((1 - m) * ax * i2 + m * x4 * x4 * x4) / rx, gz = ((1 - m) * az * i2 + m * q4 * q4 * q4) / rz, gs = s / F, gh = h / (F * P.cap);
    return ((F - 1) / Math.sqrt(gs * gs * (gx * gx + gz * gz) + gh * gh)) * P.sc;
  }
  if (P.t === "E") {
    const qx = x - P.c[0], qy = y - P.c[1], qz = z - P.c[2], A = P.A, B = P.A2;
    const a0 = qx * A[0][0] + qy * A[0][1] + qz * A[0][2], a1 = qx * A[1][0] + qy * A[1][1] + qz * A[1][2], a2 = qx * A[2][0] + qy * A[2][1] + qz * A[2][2];
    const b0 = qx * B[0][0] + qy * B[0][1] + qz * B[0][2], b1 = qx * B[1][0] + qy * B[1][1] + qz * B[1][2], b2 = qx * B[2][0] + qy * B[2][1] + qz * B[2][2];
    const k0 = Math.sqrt(a0 * a0 + a1 * a1 + a2 * a2), k1 = Math.sqrt(b0 * b0 + b1 * b1 + b2 * b2);
    return k1 < 1e-9 ? -Math.min(...P.r) : (k0 * (k0 - 1)) / k1;
  }
  // round cone (Quilez): exact distance
  const pa0 = x - P.a[0], pa1 = y - P.a[1], pa2 = z - P.a[2], ba = P.ba, l2 = P.l2;
  const yy = pa0 * ba[0] + pa1 * ba[1] + pa2 * ba[2], zz = yy - l2;
  const c0 = pa0 * l2 - ba[0] * yy, c1 = pa1 * l2 - ba[1] * yy, c2 = pa2 * l2 - ba[2] * yy, x2 = c0 * c0 + c1 * c1 + c2 * c2;
  const y2 = yy * yy * l2, z2 = zz * zz * l2, rr = P.rr, k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zz) * P.a2 * z2 > k) return Math.sqrt(x2 + z2) * P.il2 - P.rb;
  if (Math.sign(yy) * P.a2 * y2 < k) return Math.sqrt(x2 + y2) * P.il2 - P.ra;
  return (Math.sqrt(x2 * P.a2 * P.il2) + yy * rr) * P.il2 - P.ra;
}
const smin = (a, b, k) => { if (k <= 0) return a < b ? a : b; const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

// ---------- compile: a sparse grid of cells, each with the shapes that can reach it ----------
const CELL = 32, FAR = 1e9;
function compileBody(el) {
  const P = el.prims, G = el.groups, nG = G.length;
  const kMax = Math.max(...P.map((p) => p.k), ...G.map((g) => g.k)), M = kMax + 8, CLAMP = M - kMax;
  const box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (const p of P) if (!p.neg) for (let i = 0; i < 3; i++) { box[i] = Math.min(box[i], p.box[i]); box[i + 3] = Math.max(box[i + 3], p.box[i + 3]); }
  for (let i = 0; i < 3; i++) { box[i] -= 4; box[i + 3] += 4; }
  // the grid is centred on the midline (whole cells each side), so left and right are evaluated alike
  { const hx = Math.ceil(Math.max(-box[0], box[3]) / CELL) * CELL; box[0] = -hx; box[3] = hx; }
  const nx = Math.round((box[3] - box[0]) / CELL), ny = Math.ceil((box[4] - box[1]) / CELL), nz = Math.ceil((box[5] - box[2]) / CELL), N = nx * ny * nz;
  const lists = new Array(N);
  P.forEach((p, i) => {
    const lo = [0, 1, 2].map((j) => Math.max(0, Math.floor((p.box[j] - M - box[j]) / CELL))), hi = [Math.min(nx - 1, Math.floor((p.box[3] + M - box[0]) / CELL)), Math.min(ny - 1, Math.floor((p.box[4] + M - box[1]) / CELL)), Math.min(nz - 1, Math.floor((p.box[5] + M - box[2]) / CELL))];
    for (let a = lo[0]; a <= hi[0]; a++) for (let b = lo[1]; b <= hi[1]; b++) for (let c = lo[2]; c <= hi[2]; c++) { const q = (c * ny + b) * nx + a; (lists[q] || (lists[q] = [])).push(i); }
  });
  // a cell that holds only carving shapes holds nothing
  for (let q = 0; q < N; q++) if (lists[q] && lists[q].every((i) => P[i].neg)) lists[q] = null;
  // empty cells: Chebyshev distance (in cells) to the nearest occupied cell, for safe long steps
  const dist = new Float32Array(N);
  for (let q = 0; q < N; q++) dist[q] = lists[q] ? 0 : 1e6;
  for (let pass = 0; pass < 2; pass++) {
    const s = pass ? -1 : 1;
    for (let c0 = 0; c0 < nz; c0++) for (let b0 = 0; b0 < ny; b0++) for (let a0 = 0; a0 < nx; a0++) {
      const a = pass ? nx - 1 - a0 : a0, b = pass ? ny - 1 - b0 : b0, c = pass ? nz - 1 - c0 : c0, q = (c * ny + b) * nx + a; let d = dist[q];
      for (let dc = -1; dc <= 0; dc++) for (let db = -1; db <= 1; db++) for (let da = -1; da <= 1; da++) {
        if (dc === 0 && (db > 0 || (db === 0 && da >= 0))) continue;
        const A = a + da * s, B = b + db * s, Cc = c + dc * s; if (A < 0 || B < 0 || Cc < 0 || A >= nx || B >= ny || Cc >= nz) continue;
        const v = dist[(Cc * ny + B) * nx + A] + 1; if (v < d) d = v;
      }
      dist[q] = d;
    }
  }
  // per cell: shapes in table order, and which groups occur
  const cells = new Array(N);
  for (let q = 0; q < N; q++) if (lists[q]) cells[q] = { ids: Int32Array.from(lists[q]), groups: [...new Set(lists[q].map((i) => P[i].g))] };
  const gv = new Float64Array(nG);
  const evalCell = (cell, x, y, z, mask) => {
    for (const g of cell.groups) gv[g] = FAR;
    const ids = cell.ids;
    for (let n = 0; n < ids.length; n++) {
      const p = P[ids[n]], g = p.g; if (mask && !mask[g]) continue;
      if (p.twin && n + 1 < ids.length && ids[n + 1] === ids[n] + 1) {
        // a left shape and its mirror image in one group: the smooth union depends on order, so blend both orders and
        // take the mean (exactly mirror-symmetric when the pose is)
        const q = P[ids[n + 1]], d1 = primD(p, x, y, z), d2 = primD(q, x, y, z), v = gv[g], k = p.k; n++;
        if (p.neg) { if (v < FAR) gv[g] = 0.5 * (smax(smax(v, -d1, k), -d2, k) + smax(smax(v, -d2, k), -d1, k)); }
        else gv[g] = v >= FAR ? smin(d1, d2, k) : 0.5 * (smin(smin(v, d1, k), d2, k) + smin(smin(v, d2, k), d1, k));
        continue;
      }
      const d = primD(p, x, y, z);
      if (p.neg) { if (gv[g] < FAR) gv[g] = smax(gv[g], -d, p.k); } else gv[g] = gv[g] >= FAR ? d : smin(gv[g], d, p.k);
    }
    // each group blends only into its parent group; every other contact is a plain union
    let out = FAR;
    for (const g of cell.groups) {
      const v = gv[g]; if (v >= FAR) continue;
      const p = G[g].parent, w = p >= 0 && cell.groups.includes(p) && gv[p] < FAR ? smin(gv[p], v, G[g].k) : v;
      if (w < out) out = w;
    }
    return out;
  };
  const cellAt = (x, y, z) => {
    const a = Math.floor((x - box[0]) / CELL), b = Math.floor((y - box[1]) / CELL), c = Math.floor((z - box[2]) / CELL);
    if (a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz) return -1;
    return (c * ny + b) * nx + a;
  };
  const sdf = (x, y, z) => {
    const q = cellAt(x, y, z);
    if (q < 0) { const dx = Math.max(box[0] - x, 0, x - box[3]), dy = Math.max(box[1] - y, 0, y - box[4]), dz = Math.max(box[2] - z, 0, z - box[5]); return Math.hypot(dx, dy, dz) + CLAMP; }
    const cell = cells[q];
    if (!cell) return Math.max(CLAMP, (dist[q] - 1) * CELL);
    return Math.min(evalCell(cell, x, y, z), CLAMP);
  };
  const partAt = (x, y, z) => {
    const q = cellAt(x, y, z), cell = q >= 0 ? cells[q] : null; if (!cell) return 0;
    let best = 1e9, id = 0;
    for (const i of cell.ids) { const p = P[i]; if (p.neg) continue; const d = primD(p, x, y, z) - p.bias; if (d < best) { best = d; id = p.pid; }
      if (p.crease && p.partner >= 0 && Math.abs(primD(p, x, y, z)) < 1.3 && Math.abs(primD(P[p.partner], x, y, z)) < 1.3) return p.crease; }
    return id;
  };
  // the same surface restricted to some groups (for measurements: the trunk without the arms, one leg, one arm)
  const sdfOf = (groupIds) => { const mask = new Uint8Array(nG); for (const g of groupIds) mask[g] = 1;
    return (x, y, z) => { const q = cellAt(x, y, z), cell = q >= 0 ? cells[q] : null; if (!cell) return CLAMP; return Math.min(evalCell(cell, x, y, z, mask), CLAMP); }; };
  return { sdf, partAt, box, sdfOf, grid: { nx, ny, nz, cell: CELL, occupied: cells.filter(Boolean).length } };
}
C.registerKind("body", compileBody);

// ---------- the body element for a posed skeleton model ----------
// model: { els } as returned by ThoraxRig.posedModel (same element order as the skeleton def was built from)
function bodyElement(def, model) {
  return { kind: "body", id: "SKIN", name: "Body", region: "body", o: [0, 0, 0], R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    prims: posePrims(def, model.els), groups: def.groups, lineParts: def.line };
}
function bodyModel(def, model) {
  const el = bodyElement(def, model);
  return { els: [el], comps: [compileBody(el)], skeleton: model };
}

const API = { BODY, ANSUR_F, REFS, PALETTE, PART_NAMES, PART_REGION, REGIONS, LINE_PARTS: LINE, GROUPS, GID, build, posePrims, bodyElement, bodyModel, compile: compileBody, primD, smin };
if (NODE) module.exports = API;
else root.BodyCore = API;
})(typeof self !== "undefined" ? self : this);
