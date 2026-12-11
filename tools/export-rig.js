// node tools/export-rig.js [out.json] -> element frames, motion segments (pivots, limits, coupling), control limits, thorax
const fs = require("fs");
const S = require("../src/spine-core.js"), Rig = require("../src/spine-rig.js"), ROM = require("../src/spine-rom.js");
const r = S.build(), D = S.DEG, rig = Rig.makeRig(r);
const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;
const axes = (e) => ({ x: [1, 0, 0], y: [0, r3(Math.cos(e.psi)), r3(Math.sin(e.psi))], z: [0, r3(-Math.sin(e.psi)), r3(Math.cos(e.psi))] });
const parentOf = { S: null, Co: "S" }; for (let i = 1; i < Rig.CHAIN.length; i++) parentOf[Rig.CHAIN[i]] = Rig.CHAIN[i - 1];
const elements = r.els.map((e) => ({
  id: e.id, name: e.name, kind: e.kind, region: e.region, parent: e.kind === "disc" ? null : parentOf[e.id] ?? null, rigid: e.kind !== "disc",
  between: e.kind === "disc" ? { cranial: e.up, caudal: e.lo === "S1" ? "S" : e.lo } : undefined,
  restOrigin: e.o.map(r1), restAxes: axes(e), sagittalTiltDeg: r1(e.psi / D), size: { width: r1(e.W), depth: r1(e.D), height: r1(e.hc) },
}));
const segments = ROM.SEGMENTS.map((s) => {
  const p = rig.pivots[s.id];
  return { id: s.id, region: s.region, cranial: p.up, caudal: p.lo, pivotWorld: p.world.map(r1), pivotLocalToCaudal: p.local.map(r1),
    activeDeg: { flexion: s.flex, extension: s.ext, lateralBendEachSide: s.lb, axialRotationEachSide: s.ar }, capDeg: s.cap, coupling: s.couple,
    passiveReferenceDeg: s.passive, sources: s.refs, approximation: s.approx };
});
const out = {
  about: "Spinal rig for a 183 cm, 78 kg adult female; rest pose = approved neutral standing column. Units mm, degrees. x left, y up (floor 0), z anterior.",
  conventions: { pose: "flexion +, extension −; left bend +; left rotation +. Segment 'C4-C5' = C4 relative to C5.",
    rotationOrder: "in the caudal vertebra's frame: flexion about x, then bending about z, then axial rotation about y, each about the segment pivot",
    discs: "deformable: each end plate follows its own vertebra; the disc body sits halfway", root: "sacrum is the root, fixed by default; whole-sacrum control rotates about the hip axis" },
  measure: "active, physiological, in vivo, neutral to one side", conservative: ROM.SETTINGS.conservative, envelope: ROM.SETTINGS.envelope,
  regions: Object.fromEntries(ROM.REGIONS.map((k) => [k, { activeDeg: ROM.REGION[k], controlLimitsDeg: Rig.regionLimits(k) }])),
  references: ROM.REFS, elements, segments, demos: Rig.demoPoses(),
};
// thorax: ribs, cartilages, sternum, clavicles (rest frames are world-aligned; origin = proximal joint)
const TR = require("../src/thorax-rig.js"), sk = TR.buildSkeleton();
const r1v = (v) => v.map(r1);
out.thorax = {
  about: "Rib cage and clavicles on the spinal rig. Rest frames are world-aligned (axes x, y, z); origin = proximal joint.",
  hierarchy: { rib: "follows its vertebra rigidly + one rotation about its costovertebral axis (head -> tubercle), solved per pose",
    sternum: "rigid; placed per pose where it disturbs the true-rib cartilages least", cartilage: "deformable, rebuilt per pose; keeps its rest arc length (bends, does not stretch)",
    clavicle: "child of the sternum (sternoclavicular joint): elevation, protraction, posterior rotation; never attached to the spine" },
  settings: ROM.SETTINGS.ribcage, sternoclavicular: { rangesDeg: ROM.SC, controlLimitsDeg: TR.clavLimits(), envelope: "|(e, p, r) / limits|_2 <= 1 per side" },
  elements: sk.thorax.els.map((e) => ({ id: e.id, name: e.name, kind: e.kind, side: e.side, number: e.n, type: e.type, restOrigin: r1v(e.o),
    parent: e.kind === "rib" ? e.vertebra : e.kind === "clavicle" ? "STERNUM" : e.kind === "cartilage" ? e.def.rib : null,
    attachesTo: e.kind === "rib" ? [e.vertebra, e.upper].filter(Boolean) : e.kind === "cartilage" ? e.def.to : e.kind === "clavicle" ? "STERNUM" : undefined,
    joint: e.joint ? Object.fromEntries(Object.entries(e.joint).map(([k, v]) => [k, Array.isArray(v) ? r1v(v) : v])) : undefined,
    landmarks: e.landmarks ? Object.fromEntries(Object.entries(e.landmarks).map(([k, v]) => [k, r1v(v)])) : undefined,
    restArcLength: e.restArc ? r1(e.restArc) : undefined })),
  demos: [],
};
// shoulder girdle: scapulae on the clavicles, gliding on the rib cage
const SRig = TR.makeRig(sk), Cc = require("../src/spine-core.js");
out.shoulder = {
  about: "Scapulae hang from the clavicles at the AC joint and glide over the rib cage (soft-tissue gap); no bony joint with ribs or spine.",
  controls: "pose.clavicle[side] = { elev, prot, up }: clavicle elevation and protraction (sternoclavicular), scapular upward rotation; clavicle axial rotation and scapular tilt / internal rotation are solved",
  limitsDeg: TR.clavLimits(), scapulothoracic: ROM.ST,
  elements: sk.shoulder.els.map((e) => ({ id: e.id, name: e.name, side: e.side, parent: e.joint.parent, acJoint: r1v(e.o),
    landmarksWorld: Object.fromEntries(Object.entries(e.landmarks).map(([k, p]) => [k, r1v(Cc.toWorld(e, p))])),
    glenoid: { centre: r1v(Cc.toWorld(e, e.glenoid.c)), normalWorld: e.R.map((row) => r3(row[0] * e.glenoid.n[0] + row[1] * e.glenoid.n[1] + row[2] * e.glenoid.n[2])) }, restAngles: SRig.shoulder[e.side].rest })),
  demos: TR.demoPoses().filter((d) => ["shrug", "shoulders-back", "reach-forward", "upward-rotation"].includes(d.id)),
};
// pelvis and hyoid: hip bones on the root, pelvic joints, attachment frames for the parts not built yet
const Pv = require("../src/pelvis-core.js");
const fr = (a) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, Array.isArray(v) ? (typeof v[0] === "number" ? v.map(r3) : v) : v]));
out.pelvis = {
  about: "Two hip bones (ilium, ischium, pubis fused) around the approved sacrum and coccyx. Local frame of a hip bone: origin = acetabulum centre (future hip joint), world axes; the right bone mirrors the left.",
  hierarchy: { root: "pelvis = pose.root { tilt, obliquity, rotation }: one rigid transform about the hip axis applied once to both hip bones and to the sacrum (and so to the whole spine above)",
    sacroiliac: "pose.root.nutation: sacrum (with the spine) turns relative to both hip bones about the transverse SI axis; ± " + Pv.ROM.nutation + "°",
    innominate: "pose.root.counter: hip bones rotate in opposite directions about the same axis (+ = left posterior); ± " + Pv.ROM.counter + "° each; the symphysis shears",
    jointElements: "SIJ_L / SIJ_R (articular cartilage) and PUBIC_SYMPHYSIS (interpubic disc) sit halfway between the bones they join",
    hyoid: "no bony joint; moves halfway between C3 and the cranium (stylohyoid ligaments, suprahyoid muscles) until the neck soft tissue exists" },
  rom: Pv.ROM, dimensions: { hipJointCentre: Pv.PELVIS.hjc, socketRadius: Pv.PELVIS.socketR, acetabulumInclinationDeg: Pv.PELVIS.inclination, acetabulumAnteversionDeg: Pv.PELVIS.anteversion,
    sacroiliacGap: Pv.PELVIS.siGap, interpubicGap: 2 * Pv.PELVIS.symphysisX },
  elements: sk.pelvis.els.map((e) => ({ id: e.id, name: e.name, kind: e.kind, side: e.side, restOrigin: r1v(e.o), between: e.between, follows: e.follows,
    landmarksWorld: e.landmarks ? Object.fromEntries(Object.entries(e.landmarks).map(([k, p]) => [k, r1v(p)])) : undefined,
    acetabulum: e.acetabulum ? { centre: r1v(e.acetabulum.c), axis: e.acetabulum.n.map(r3), radius: e.acetabulum.radius } : undefined })),
  attachmentFrames: Object.fromEntries(Object.entries(SRig.attachRest).map(([k, v]) => [k, fr(v)])),
  demos: TR.demoPoses().filter((d) => d.id.startsWith("pelvic")),
};
// arms and hands: rigid chains hanging from the scapulae (left built in its construction frame; right = mirror)
const Ar = require("../src/arm-core.js"), segOf = (b) => ({ carpus: "CARPUS", humerus: "HUMERUS", ulna: "ULNA", radius: "RADIUS" }[b.seg] || b.seg);
out.arm = {
  about: "Upper limbs: humerus, ulna, radius, 8 carpals, 5 metacarpals, 14 phalanges and 2 thumb sesamoids per side. Element frame = world-aligned at rest, origin = the joint centre the bone turns about; the right side mirrors the left (x → −x).",
  hierarchy: { humerus: "child of the scapula at the GH centre; orientation humerothoracic (follows the sternum), the head stays on the glenoid",
    ulna: "elbow flexion about the trochlear axis", radius: "pronation about the radial head – ulnar head axis (anatomical position = 90° supination)",
    carpus: "one segment: wrist flexion and deviation about the head of the capitate", digits: "MCP abduction and flexion, PIP, DIP; ring and little CMC flexion; thumb CMC (flexion, abduction, rotation), MCP, IP",
    rhythm: "humeral elevation adds scapular upward rotation (0.29 per degree, up to 85 % of ST.withArm) and clavicle elevation and retraction; with the arm raised the girdle solver also solves clavicle retraction within the full referenced sternoclavicular ranges (thorax-rig ARM_GIRDLE)" },
  controls: { perSide: Object.keys(Ar.ZERO_ARM()), limitsDeg: Ar.limits(), restDeg: Ar.REST, handShapes: Ar.lim, note: "controls are changes from relaxed standing; curl, spread and thumb run −1 … 1 between hand shapes" },
  rom: Ar.ROM, construction: { key: Object.fromEntries(Object.entries(Ar.KEY).map(([k, v]) => [k, v.map(r3)])), arm: Ar.ARM },
  elements: sk.arm.els.map((e) => ({ id: e.id, name: e.name, region: e.region, side: e.side, segment: segOf(Ar.BONE[e.bone]), restOrigin: r1v(e.o), restRotation: e.R.map((row) => row.map(r3)) })),
  demos: TR.demoPoses().filter((d) => d.pose.arm && !Ar.armZero(d.pose.arm.L)),
};
// legs and feet: rigid chains hanging from the hip bones (left built in its construction frame; right = mirror)
const Lg = require("../src/leg-core.js");
out.leg = {
  about: "Lower limbs: femur, patella, tibia, fibula, 7 tarsals, 5 metatarsals, 14 phalanges and 2 hallux sesamoids per side. Element frame = world-aligned at rest, origin = the joint centre the bone turns about; the right side mirrors the left (x → −x).",
  hierarchy: { femur: "child of the hip bone at the acetabular centre; orientation kept in space when the pelvis moves (relative to standing), the head stays centred in the socket",
    tibia: "knee flexion about the fixed condylar axis (fibula rigid with the tibia)", patella: "on the trochlear spool at the angle that keeps the patellar tendon length",
    talus: "ankle plantarflexion about the oblique talocrural axis", foot: "calcaneus, navicular, cuboid, cuneiforms and metatarsals as one rigid segment: subtalar inversion about the oblique subtalar axis through the talar head",
    toes: "MTP flexion / extension, PIP, DIP and hallux IP; hallux sesamoids at half the MTP angle" },
  controls: { perSide: Object.keys(Lg.ZERO_LEG()), limitsDeg: Lg.limits(), restDeg: Lg.REST, toeShapes: Lg.lim, clearanceCaps: { er: Lg.LEG.erCap, add: Lg.LEG.addCap },
    note: "controls are changes from relaxed standing; toes run −1 (up) … 1 (curled); hip flexion, abduction and rotation share one envelope, ankle and subtalar another" },
  rom: Lg.ROM, construction: { key: Object.fromEntries(Object.entries(Lg.KEY).map(([k, v]) => [k, Array.isArray(v) ? v.map(r3) : v])), leg: Lg.LEG },
  elements: sk.leg.els.map((e) => ({ id: e.id, name: e.name, region: e.region, side: e.side, segment: e.seg, restOrigin: r1v(e.o), restRotation: e.R.map((row) => row.map(r3)) })),
  demos: TR.demoPoses().filter((d) => d.pose.leg && !TR.legsZero(d.pose)),
};
// head: cranium on the atlas, mandible on the cranium, teeth fixed in their arches
const Hd = require("../src/head-core.js"), headEls = sk.els.filter((e) => e.kind === "head");
out.head = {
  about: "Skull: CRANIUM (21 fused bones as named regions, sutures drawn), MANDIBLE, TEETH_UPPER and TEETH_LOWER (16 teeth each, FDI numbers). Built in the head frame H: origin at the porion midpoint, Frankfurt plane horizontal (natural head position); element frames world-aligned at rest, origin = the joint centre the element turns about.",
  hierarchy: { cranium: "on C1: atlanto-occipital nod about the axis of the atlas' superior facets (condyles carved as surfaces of revolution about it, 1.2 mm joint space), side tilt about the coronal curvature centre of the tilting side's facet",
    mandible: "on the cranium: hinge rotation about the condyles' axis plus translation of each condyle down the articular eminence (side shift: the other side's condyle forward, Bennett shift keeps the intercondylar distance); the hinge opens further where the teeth guide it",
    teeth: "upper teeth fixed to the cranium, lower teeth to the mandible", hyoid: "halfway between C3 and the cranium" },
  controls: { keys: Object.keys(Hd.ZERO_HEAD()), limits: Hd.limits(), units: { nod: "deg (+ chin down)", tilt: "deg (+ left ear down)", open: "mm from rest at the incisors (− closes to occlusion)", protrude: "mm at the incisors", side: "mm at the incisors (+ left)" },
    note: "85 % of the referenced ranges; nod with tilt and jaw forward with side shift each share one elliptical envelope; rest = mandibular rest position (lower incisors 3 mm below occlusion)" },
  rom: Hd.ROM, construction: { head: Hd.HEAD, landmarksH: Hd.LM, tmj: Hd.TMJ, pathH: Hd.PATH.map(r3), headFrameOriginWorld: r1v(headEls[0].geo.O_H), aoAxisH: Hd.AO_H, open: Hd.OPEN },
  elements: headEls.map((e) => ({ id: e.id, name: e.name, region: e.region, originH: r1v(e.H), restOrigin: r1v(e.o), restRotation: e.R.map((row) => row.map(r3)) })),
  teeth: [...Hd.UT, ...Hd.LT].map((t) => ({ name: S.PART_NAMES[t.part], tipH: r1v(t.tip) })),
  demos: TR.demoPoses().filter((d) => d.pose.head && !Hd.headZero(d.pose.head)),
};
// body: the skin surface bound to the bones (body-local part numbers)
const BD = require("../src/body-core.js"), bdef = BD.build({ els: TR.makeRig(sk).els });
out.body = {
  about: "One skin surface on the rig, blended from ellipsoids and round cones. A fixed shape is bound to one bone; a stretching shape (muscle) runs from a point on one bone (origin) to a point on another (insertion), and its cross-section scales by √(rest length / length), within 0.8–1.25, so its volume stays constant. Shapes blend into their own group's neighbours; an arm blends only into its shoulder, the shoulder into the trunk, a leg into the trunk, a digit into its hand or foot.",
  build: BD.BODY, ansurFemaleMeansCm: BD.ANSUR_F, palette: BD.PALETTE, references: BD.REFS,
  groups: BD.GROUPS.map((g) => ({ id: g.id, parent: g.parent >= 0 ? BD.GROUPS[g.parent].id : null, blendMm: g.k })),
  parts: Object.keys(BD.PART_NAMES).map(Number).map((p) => ({ id: p, name: BD.PART_NAMES[p], region: BD.PART_REGION[p], crease: !!BD.LINE_PARTS[p] })),
  shapes: bdef.prims.map((p) => ({ part: BD.PART_NAMES[p.pid], kind: p.t === "K" ? "round cone" : p.t === "L" ? "loft segment" : p.rigid ? "ellipsoid" : "muscle", group: BD.GROUPS[p.g].id,
    bone: sk.els[p.iA].id, to: p.iB !== p.iA ? sk.els[p.iB].id : undefined, blendMm: p.k, carve: p.neg || undefined, restLengthMm: p.L0 ? r1(p.L0) : undefined })),
};
const f = process.argv[2] || "spine-rig.json"; fs.writeFileSync(f, JSON.stringify(out, null, 1)); console.log("wrote", f, elements.length, "spine elements,", segments.length, "segments,", out.thorax.elements.length, "thorax elements");
