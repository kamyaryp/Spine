// Head validation: inventory and IDs, named bones and teeth, craniometrics against references, landmarks on the surface,
// head height against stature, the atlanto-occipital joint space and basion–dens interval through the nod and tilt
// ranges, temporomandibular joint space, occlusion and the rest gap, jaw ranges and tooth guidance, no bone
// intersections (skull, jaw and teeth against each other, the neck, hyoid, shoulder girdle and arms) at rest, in every
// demonstration and at the ends of the ranges, symmetry, limits and envelopes, attachment, frame fit and neutral reset.
// node tools/head-check.js [--json out.json]
const fs = require("fs");
const C = require("../src/spine-core.js"), TR = require("../src/thorax-rig.js"), Hd = require("../src/head-core.js"), R = require("../src/spine-render.js");
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]);
const f1 = (v) => v.toFixed(1), STATURE = 1830, P = Hd.P;

const t0 = Date.now();
const sk = TR.buildSkeleton(), rig = TR.makeRig(sk), comps = sk.els.map(C.compile);
const E = Object.fromEntries(sk.els.map((e, k) => [e.id, k]));
const results = []; let failed = 0;
const check = (ok, msg) => { results.push({ ok: !!ok, msg }); if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); };
const HEAD = sk.els.map((e, k) => k).filter((k) => sk.els[k].kind === "head");
const kC = E.CRANIUM, kM = E.MANDIBLE, kU = E.TEETH_UPPER, kL = E.TEETH_LOWER;
const pose = (o) => { const p = TR.ZERO(); for (const k of Object.keys(o)) p[k] = typeof o[k] === "object" && !Array.isArray(o[k]) ? { ...p[k], ...o[k] } : o[k]; return p; };
const headPose = (h) => pose({ head: h });

// ---------- inventory ----------
{
  const ids = HEAD.map((k) => sk.els[k].id);
  const ok = ["CRANIUM", "MANDIBLE", "TEETH_UPPER", "TEETH_LOWER"].every((x) => ids.includes(x)) && ids.length === 4
    && new Set(sk.els.map((e) => e.id)).size === sk.els.length && sk.els.length <= 254;
  check(ok, `inventory: ${ids.join(", ")} (cranium of 21 fused bones, mandible, 16 + 16 teeth); stable unique IDs; ${sk.els.length} elements in all (≤ 254: the renderer's object index is 8-bit)`);
  const bones = ["FRONTAL", "PARIETAL_L", "PARIETAL_R", "TEMPORAL_L", "TEMPORAL_R", "OCCIPITAL", "SPHENOID", "ETHMOID", "NASAL_L", "NASAL_R", "MAXILLA_L", "MAXILLA_R",
    "ZYGOMATIC_L", "ZYGOMATIC_R", "LACRIMAL_L", "LACRIMAL_R", "PALATINE_L", "PALATINE_R", "CONCHA_L", "CONCHA_R", "VOMER"];
  const teeth = []; for (const up of [true, false]) for (const s of ["L", "R"]) for (let i = 0; i < 8; i++) teeth.push([Hd.toothPart(up, s, i), Hd.fdi(up, s, i)]);
  const parts = Object.values(P).filter((p) => typeof p === "number"), allNamed = [...parts, ...teeth.map((t) => t[0])].every((p) => C.PART_NAMES[p] && p <= 255);
  const fdiOk = teeth.every(([p, n]) => C.PART_NAMES[p].includes(`(${n})`)) && new Set(teeth.map((t) => t[0])).size === 32 && new Set(teeth.map((t) => t[1])).size === 32;
  check(bones.every((b) => P[b] && C.PART_NAMES[P[b]]) && allNamed && fdiOk,
    `named parts: the 21 cranial bones, mandible regions, 32 teeth with FDI numbers (11–18, 21–28, 31–38, 41–48); parts ${Math.min(...parts)}–${Math.max(...teeth.map((t) => t[0]), ...parts)} fit the 8-bit part buffer`);
}

// ---------- surface helpers ----------
const shell = (k, step) => { const c = comps[k], b = c.box, out = [];
  for (let x = b[0]; x <= b[3]; x += step) for (let y = b[1]; y <= b[4]; y += step) for (let z = b[2]; z <= b[5]; z += step) { const d = c.sdf(x, y, z); if (d < 0 && d > -step) out.push([x, y, z]); }
  return out; };
const stepOf = (k) => (sk.els[k].kind === "head" ? (sk.els[k].region === "teeth" ? 0.8 : 1.5) : sk.els[k].kind === "arm" ? 1.2 : 1.2);
const SH = {}; const shellOf = (k) => (SH[k] = SH[k] || shell(k, stepOf(k)));
const sdfW = (m, k, w) => { const el = m.els[k], l = C.toLocal(el, w), b = comps[k].box;
  const bd = Math.hypot(Math.max(b[0] - l[0], 0, l[0] - b[3]), Math.max(b[1] - l[1], 0, l[1] - b[4]), Math.max(b[2] - l[2], 0, l[2] - b[5]));
  return bd > 0 ? bd + 1 : comps[k].sdf(l[0], l[1], l[2]); };
const wbox = (m, k, pad = 0) => { const el = m.els[k], b = comps[k].box, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) { const w = C.toWorld(el, [x, y, z]); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], w[i] - pad); hi[i] = Math.max(hi[i], w[i] + pad); } }
  return [lo, hi]; };
const meets = (a, b) => [0, 1, 2].every((i) => a[0][i] <= b[1][i] && b[0][i] <= a[1][i]);
const gapPts = (m, a, pts, b) => { let mn = 1e9; for (const p of pts) { const d = sdfW(m, b, C.toWorld(m.els[a], p)); if (d < mn) mn = d; } return mn; };
const gapOf = (m, a, b) => gapPts(m, a, shellOf(a), b);
// a point given in head coordinates H (rest construction frame) → world, carried by element k of model m
const HW = (m, k, h) => C.toWorld(m.els[k], sub(h, sk.els[k].H));
// march the element's SDF (in H coordinates) from `from` along `dir` to the first surface
const march = (k, from, dir, maxT = 250) => { const c = comps[k], O = sk.els[k].H; let t = 0;
  for (let i = 0; i < 2000 && t < maxT; i++) { const p = [from[0] + dir[0] * t - O[0], from[1] + dir[1] * t - O[1], from[2] + dir[2] * t - O[2]], d = c.sdf(p[0], p[1], p[2]); if (d < 0.02) return t; t += Math.max(d * 0.8, 0.02); }
  return null; };
const sdfH = (k, h) => { const O = sk.els[k].H; return comps[k].sdf(h[0] - O[0], h[1] - O[1], h[2] - O[2]); };
const rest = { els: sk.els };

// ---------- craniometrics (Howells 1973 female means ± ≈ 2 SD; Bass; Martin & Saller definitions) ----------
{
  const LM = Hd.LM;
  // maximum cranial length g–op: glabella to the farthest midsagittal point behind it
  const gz = 150 - march(kC, [0, LM.glabella[1], 150], [0, 0, -1]); let op = 1e9, opY = 0;
  for (let y = 0; y <= 100; y += 1) { const t = march(kC, [0, y, -150], [0, 0, 1]); if (t !== null && -150 + t < op) { op = -150 + t; opY = y; } }
  const gol = gz - op;
  // maximum cranial breadth eu–eu (vault above the temporal lines' supramastoid crests) and bizygomatic breadth zy–zy
  let eu = 0; for (let y = 10; y <= 100; y += 2) for (let z = -70; z <= 40; z += 2) { const t = march(kC, [120, y, z], [-1, 0, 0]); if (t !== null) eu = Math.max(eu, 120 - t); }
  let zy = 0; for (let y = -12; y <= 8; y += 1) for (let z = 10; z <= 60; z += 1) { const t = march(kC, [120, y, z], [-1, 0, 0]); if (t !== null) zy = Math.max(zy, 120 - t); }
  // basion–bregma height
  const br = 250 - march(kC, [0, 250, LM.bregma[2]], [0, -1, 0]), bbh = br - LM.basion[1];
  // upper facial height n–pr, total facial height n–me (teeth in occlusion), bigonial breadth, ramus height
  const npr = LM.nasion[1] - LM.prosthion[1];
  const occl = TR.posedModel(rig, comps, headPose({ open: Hd.limits().open[0] }));
  let me = 1e9; for (let z = 60; z <= 100; z += 0.5) for (let y = -140; y <= -60; y += 0.25) {   // menton: lowest midline point of the closed jaw, in the cranium's frame
    const l = C.toLocal(occl.els[kM], HW(occl, kC, [0, y, z])); if (comps[kM].sdf(l[0], l[1], l[2]) < 0) { me = Math.min(me, y); break; } }
  const nme = LM.nasion[1] - me;
  let go = 0; for (let y = -70; y <= -45; y += 1) for (let z = 5; z <= 40; z += 1) { const t = march(kM, [120, y, z], [-1, 0, 0]); if (t !== null) go = Math.max(go, 120 - t); }
  let cdl = -1e9; for (let z = 0; z <= 25; z += 0.5) { const t = march(kM, [50, 40, z], [0, -1, 0]); if (t !== null) cdl = Math.max(cdl, 40 - t); }
  let goY = 1e9; for (let z = 10; z <= 35; z += 0.5) { const t = march(kM, [46, -120, z], [0, 1, 0]); if (t !== null) goY = Math.min(goY, -120 + t); }
  const ramus = cdl - goY;
  const rows = [["g–op", gol, 168, 188, "176"], ["eu–eu", 2 * eu, 128, 146, "137"], ["zy–zy", 2 * zy, 116, 132, "124"], ["ba–b", bbh, 120, 136, "128"],
    ["n–pr", npr, 58, 72, "65"], ["n–me", nme, 104, 124, "113"], ["go–go", 2 * go, 86, 104, "93"], ["ramus", ramus, 48, 64, "55"]];
  check(rows.every(([, v, lo, hi]) => v >= lo && v <= hi), `craniometrics (female mean in brackets): ${rows.map(([n, v, , , r]) => `${n} ${f1(v)} (${r})`).join(", ")} mm; opisthocranion ${f1(opY)} mm above the Frankfurt plane`);
  // the named landmarks lie on the bone surface
  const lmk = [["glabella", kC], ["nasion", kC], ["bregma", kC], ["lambda", kC], ["opisthocranion", kC], ["prosthion", kC], ["zygionL", kC], ["euryonL", kC]];
  const off = lmk.map(([n, k]) => [n, Math.abs(sdfH(k, LM[n]))]);
  check(off.every(([, d]) => d < 3), `landmarks on the surface (|distance| < 3 mm): ${off.map(([n, d]) => `${n} ${f1(d)}`).join(", ")}`);
  // head height: vertex + scalp against stature
  let top = -1e9; for (const p of shellOf(kC)) top = Math.max(top, C.toWorld(sk.els[kC], p)[1]);
  const scalp = Hd.HEAD.scalp, h = top + scalp;
  check(Math.abs(h - STATURE) < 20, `head height: vertex ${f1(top)} mm + ${scalp} mm scalp = ${f1(h)} mm against stature ${STATURE} (${f1(h - STATURE)} mm; open point: the approved atlas height with referenced cranial dimensions)`);
}

// ---------- head position and the atlanto-occipital joint ----------
const condPts = shellOf(kC).filter((p) => comps[kC].partAt(p[0], p[1], p[2]) === P.CONDYLE_OCC);
const AO = TR.headLimits();
const aoPoses = [["rest", {}], ["nod", { nod: AO.nod[1] }], ["chin up", { nod: AO.nod[0] }], ["tilt left", { tilt: AO.tilt[1] }], ["tilt right", { tilt: AO.tilt[0] }],
  ["nod + tilt", { nod: AO.nod[1] * 0.7, tilt: AO.tilt[1] * 0.7 }], ["chin up + tilt", { nod: AO.nod[0] * 0.7, tilt: AO.tilt[0] * 0.7 }]];
{
  const cr = sk.els[kC], g = cr.geo, Rr = cr.R, ident = [0, 1, 2].every((i) => [0, 1, 2].every((j) => Math.abs(Rr[i][j] - (i === j ? 1 : 0)) < 1e-12));
  check(ident && condPts.length > 30, `natural head position: head frame world-aligned at rest (Frankfurt plane level), origin at the porion midpoint ${g.O_H.map(f1).join(", ")}; ${condPts.length} occipital condyle surface samples`);
  const gaps = aoPoses.map(([n, h]) => { const m = TR.posedModel(rig, comps, headPose(h)); let mn = 1e9;
    for (const p of condPts) { const w = C.toWorld(m.els[kC], p), l = C.toLocal(m.els[E.C1], w); mn = Math.min(mn, comps[E.C1].sdf(l[0], l[1], l[2])); }
    // basion–dens interval: basion to the tip of the dens
    const ba = HW(m, kC, Hd.LM.basion); let tip = null; for (const p of shellOf(E.C2)) { const w = C.toWorld(m.els[E.C2], p); if (Math.abs(w[0]) < 3 && (!tip || w[1] > tip[1])) tip = w; }
    return [n, mn, len(sub(ba, tip))]; });
  check(gaps.every(([, d]) => d > 0.6 && d < 2.2), `atlanto-occipital joint space (occipital condyles to the atlas facets; built ${Hd.HEAD.aoGap} mm): ${gaps.map(([n, d]) => `${n} ${f1(d)}`).join(", ")} mm`);
  // Harris 1994: BDI ≤ 12 mm on neutral radiographs (CT ≤ 8.5 mm, Rojas 2007). The nod axis is the curvature centre of the approved
  // atlas facets, ≈ 23 mm from the basion, so nodding swings the basion a few millimetres (open point).
  const bRest = gaps[0][2];
  check(bRest > 2 && bRest <= 8.5 && gaps.every(([, , b]) => b > 3 && b < 13), `basion–dens interval at rest ${f1(bRest)} mm (normal ≤ 8.5 mm on CT, Rojas 2007; ≤ 12 on radiographs, Harris 1994); through the range ${gaps.slice(1).map(([n, , b]) => `${n} ${f1(b)}`).join(", ")} mm, the dens always clear of the basion`);
}

// ---------- temporomandibular joint, occlusion and the rest gap ----------
const HL = Hd.limits();
const condM = shellOf(kM).filter((p) => comps[kM].partAt(p[0], p[1], p[2]) === P.MAND_CONDYLE);
const jawPoses = [["teeth together", { open: HL.open[0] }], ["rest", {}], ["half open", { open: HL.open[1] / 2 }], ["open", { open: HL.open[1] }], ["forward", { protrude: HL.protrude[1] }],
  ["left", { side: HL.side[1] }], ["right", { side: HL.side[0] }], ["open + left", { open: HL.open[1] * 0.6, side: HL.side[1] * 0.6 }]];
const jaw = {}, jawOf = (m, h) => (m.head ? m.head.jaw : Hd.poseHead(sk.els, { R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: [0, 0, 0] }, h).jaw);
{
  const out = jawPoses.map(([n, h]) => { const m = TR.posedModel(rig, comps, headPose(h)); jaw[n] = m;
    m.jaw = jawOf(m, h); return [n, gapPts(m, kM, condM, kC), m.jaw]; });
  check(out.every(([, d]) => d > 1.2 && d < 4), `temporomandibular joint space (mandibular condyle to the fossa and eminence; built ${Hd.HEAD.tmjGap} mm): ${out.map(([n, d]) => `${n} ${f1(d)}`).join(", ")} mm`);
  const m0 = jaw["teeth together"], cl = gapOf(m0, kL, kU), per = [];
  for (const t of Hd.LT) { const pts = shellOf(kL).filter((p) => comps[kL].partAt(p[0], p[1], p[2]) === t.part); per.push(gapPts(m0, kL, pts, kU)); }
  // intercuspal position: premolars and molars in contact; incisors and canines in light contact or just apart (Okeson)
  const post = per.filter((_, i) => i % 8 >= 3), ant = per.filter((_, i) => i % 8 < 3), touching = post.filter((d) => d < 1.2).length;
  check(Math.abs(cl - Hd.HEAD.occlusion) < 0.3 && touching === 10 && ant.every((d) => d < 2), `occlusion: closest lower to upper tooth ${f1(cl)} mm (built ${Hd.HEAD.occlusion}); ${touching} of 10 lower premolars and molars within 1.2 mm of an upper tooth (${post.map(f1).join(" ")}); incisors and canines ${f1(Math.min(...ant))}–${f1(Math.max(...ant))} mm behind the upper incisors and canines (light contact or just apart)`);
  const r = jaw.rest.jaw, c = m0.jaw, fw = r.opening - c.opening;
  check(Math.abs(fw - Hd.HEAD.freeway) < 0.15 && Math.abs(c.alpha) < 1e-9, `rest position: lower incisors ${f1(fw)} mm below occlusion (freeway space ≈ ${Hd.HEAD.freeway} mm, Okeson); overbite ${f1(-c.opening)} mm, hinge ${f1(r.alpha)}° at rest`);
  const o = jaw.open.jaw, pr = jaw.forward.jaw, lf = jaw.left.jaw, rt = jaw.right.jaw;
  check(Math.abs(o.opening - 0.85 * Hd.ROM.jaw.opening) < 0.6 && o.tL > 10 && o.tL <= Hd.HEAD.tMax + 1e-9 && Math.abs(o.tL - o.tR) < 1e-9,
    `mouth opening: ${f1(o.opening)} mm between the incisal edges at the control's end (85 % of ${Hd.ROM.jaw.opening} mm), hinge ${f1(o.alpha)}°, condyles glide ${f1(o.tL)} mm down the eminence (in vivo ≈ 12–20 mm)`);
  check(Math.abs(pr.protrusion - HL.protrude[1]) < 1 && Math.abs(lf.lateral - HL.side[1]) < 1 && Math.abs(lf.lateral + rt.lateral) < 1e-6 && Math.abs(pr.lateral) < 1e-6,
    `jaw forward ${f1(pr.protrusion)} mm and to the side ${f1(lf.lateral)} / ${f1(rt.lateral)} mm at the lower incisors (85 % of ${Hd.ROM.jaw.protrusion} and ${Hd.ROM.jaw.lateral} mm), symmetric`);
  const g = ["forward", "left", "right", "open + left"].map((n) => [n, jaw[n].jaw.gap, jaw[n].jaw.guided]);
  check(g.every(([, d]) => d >= 0.29), `tooth guidance: the incisors and canines guide the jaw down so the teeth stay apart (closest ${g.map(([n, d, a]) => `${n} ${f1(d)} mm, +${f1(a)}°`).join(", ")})`);
}

// ---------- intersections ----------
const DEM = TR.demoPoses();
const poses = [{ id: "rest", pose: TR.ZERO() }, ...DEM.filter((d) => !["neutral"].includes(d.id)),
  ...aoPoses.slice(1).map(([n, h]) => ({ id: n, pose: headPose(h) })), ...jawPoses.filter(([n]) => n !== "rest").map(([n, h]) => ({ id: "jaw " + n, pose: headPose(h) })),
];
{
  // the neck to its limits with the head and jaw: chin towards the chest, head back, side bend with tilt, twist with side shift
  const lim = require("../src/spine-rig.js").regionLimits("cervical");
  poses.push({ id: "neck flexed, nod, open", pose: pose({ cervical: { fe: lim.flex, lb: 0, ar: 0 }, head: { nod: AO.nod[1], open: HL.open[1] } }) });
  poses.push({ id: "neck back, chin up, open", pose: pose({ cervical: { fe: -lim.ext, lb: 0, ar: 0 }, head: { nod: AO.nod[0], open: HL.open[1] } }) });
  poses.push({ id: "neck side bend, tilt", pose: pose({ cervical: { fe: 0, lb: lim.lb, ar: 0 }, head: { tilt: AO.tilt[1] } }) });
  poses.push({ id: "neck twist, jaw side", pose: pose({ cervical: { fe: 0, lb: 0, ar: lim.ar }, head: { side: HL.side[1], open: 10 } }) });
}
const within = [], outside = [];
let worst = { d: 1e9 };
for (const P0 of poses) {
  const m = TR.posedModel(rig, comps, P0.pose), boxes = sk.els.map((e, k) => wbox(m, k, 1));
  for (const a of HEAD) for (let b = 0; b < sk.els.length; b++) {
    if (a === b || (HEAD.includes(b) && b < a)) continue;
    if (!meets(boxes[a], boxes[b])) continue;
    const d = Math.min(gapOf(m, a, b), HEAD.includes(b) || sk.els[b].kind !== "rib" ? gapOf(m, b, a) : 1e9);
    if (d < worst.d) worst = { d, pose: P0.id, a: sk.els[a].id, b: sk.els[b].id };
    if (d < 0) within.push({ pose: P0.id, a: sk.els[a].id, b: sk.els[b].id, d: +d.toFixed(2) });
  }
}
check(!within.length, `no intersections of skull, jaw or teeth with any bone in ${poses.length} poses (rest, all ${DEM.length - 1} demonstrations, nod and tilt ends, jaw ends, the neck at its limits with the head and jaw); closest ${f1(worst.d)} mm (${worst.a} – ${worst.b}, ${worst.pose})${within.length ? `; ${within.slice(0, 6).map((w) => `${w.a}/${w.b} ${w.d} in ${w.pose}`).join(", ")}` : ""}`);

// ---------- symmetry ----------
{
  let dm = 0, pm = 0; const MIRP = (p) => { // left part ↔ right part
    for (const [k, v] of Object.entries(P)) if (v === p && /_L$/.test(k)) return P[k.replace(/_L$/, "_R")];
    for (const [k, v] of Object.entries(P)) if (v === p && /_R$/.test(k)) return P[k.replace(/_R$/, "_L")];
    if (p >= P.TOOTH0 && p < P.TOOTH0 + 32) { const q = p - P.TOOTH0, arch = q < 16 ? 0 : 16, i = q % 16; return P.TOOTH0 + arch + 15 - i; }
    return p; };
  for (const k of HEAD) { const O = sk.els[k].H, pts = shellOf(k).filter((_, i) => i % 9 === 0);
    for (const p of pts) { const h = [p[0] + O[0], p[1] + O[1], p[2] + O[2]], q = [-h[0] - O[0], p[1], p[2]];
      dm = Math.max(dm, Math.abs(comps[k].sdf(p[0], p[1], p[2]) - comps[k].sdf(q[0], q[1], q[2])));
      if (Math.abs(h[0]) > 2 && MIRP(comps[k].partAt(p[0], p[1], p[2])) !== comps[k].partAt(q[0], q[1], q[2])) pm++; } }
  check(dm < 1e-6 && pm <= 20, `bilateral symmetry: mirrored surface samples differ by ${dm.toExponential(1)} mm; ${pm} samples name a part whose mirror is not the mirrored part (sutures fall on one side of a pixel)`);
}

// ---------- limits, envelopes, attachment, frame, parts ----------
{
  const L = Hd.limits(), K = 0.85, A = Hd.ROM.ao, J = Hd.ROM.jaw;
  const lim = Math.abs(L.nod[1] - K * A.flexion) < 1e-9 && Math.abs(L.nod[0] + K * A.extension) < 1e-9 && Math.abs(L.tilt[1] - K * A.lateral) < 1e-9
    && Math.abs(L.protrude[1] - K * J.protrusion) < 1e-9 && Math.abs(L.side[1] - K * J.lateral) < 1e-9 && L.protrude[0] === 0;
  const big = Hd.solveInput({ nod: 99, tilt: 99, protrude: 99, side: 99, open: 999 });
  const env = Math.abs(Math.hypot(big.nod / L.nod[1], big.tilt / L.tilt[1]) - 1) < 1e-9 && Math.abs(Math.hypot(big.protrude / L.protrude[1], big.side / L.side[1]) - 1) < 1e-9 && big.open === L.open[1];
  check(lim && env, `limits at 85 % of the referenced ranges: nod ${L.nod.map(f1).join(" … ")}° (AO flexion ${A.flexion}°, extension ${A.extension}°; White & Panjabi), tilt ±${f1(L.tilt[1])}° (${A.lateral}°), opening to ${f1(L.open[1])} mm beyond rest, forward ${f1(L.protrude[1])} mm, side ±${f1(L.side[1])} mm; elliptical envelopes for nod with tilt and forward with side`);
  const a0 = rig.attachRest.HEAD, mN = TR.posedModel(rig, comps, headPose({ nod: AO.nod[1] }));
  const crR = mN.els[kC].R, nodded = Math.acos(Math.max(-1, Math.min(1, crR[1][1]))) / Math.PI * 180;
  check(a0 && /CRANIUM/.test(a0.child) && Math.abs(nodded - AO.nod[1]) < 0.01, `attachment: the HEAD frame on C1 carries ${a0 ? a0.child : "—"}; a ${f1(AO.nod[1])}° nod turns the cranium ${f1(nodded)}°`);
  const F = R.FRAME, xs = F.W * F.mm / 2, ys = [F.pivot[1] - F.H * F.mm / 2, F.pivot[1] + F.H * F.mm / 2]; let ext = [1e9, -1e9, 1e9, -1e9];
  for (const P0 of poses) { const m = TR.posedModel(rig, comps, P0.pose); for (const k of HEAD) { const [lo, hi] = wbox(m, k); ext = [Math.min(ext[0], lo[0]), Math.max(ext[1], hi[0]), Math.min(ext[2], lo[1]), Math.max(ext[3], hi[1])]; } }
  check(Math.max(-ext[0], ext[1]) <= xs && ext[2] >= ys[0] && ext[3] <= ys[1], `full-figure frame holds the head in every pose (x ${f1(ext[0])} … ${f1(ext[1])}, height ${f1(ext[2])} … ${f1(ext[3])} mm; frame ±${xs}, ${ys[0]} … ${ys[1]})`);
  let pbad = 0; for (const k of HEAD) for (const p of shellOf(k).filter((_, i) => i % 11 === 0)) { const q = comps[k].partAt(p[0], p[1], p[2]); if (!(q >= 139 && q <= 203 && C.PART_NAMES[q])) pbad++; }
  check(pbad === 0, `every skull, jaw and tooth surface pixel names a part (139–203) for hover and anatomy colouring`);
}

// ---------- neutral ----------
{
  const z = TR.posedModel(rig, comps, TR.ZERO());
  for (const d of DEM) if (!TR.headZero(d.pose)) TR.posedModel(rig, comps, d.pose);
  const z2 = TR.posedModel(rig, comps, TR.ZERO());
  const m = TR.posedModel(rig, comps, headPose({ nod: 1e-6, tilt: 1e-6, open: 1e-6, protrude: 1e-6, side: 1e-6 }));
  let mv = 0; for (const k of HEAD) mv = Math.max(mv, len(sub(m.els[k].o, sk.els[k].o)));
  const zh = Hd.ZERO_HEAD(), keys = Object.keys(zh).join(",");
  check(z.neutral && z.els === sk.els && z2.els === sk.els && TR.isZero(TR.ZERO()) && TR.headZero(TR.ZERO()) && mv < 1e-3 && keys === "nod,tilt,open,protrude,side",
    `neutral restored exactly (zero input returns the rest skeleton after every demo; a 1e-6 head input moves no head element more than ${mv.toExponential(1)} mm)`);
}

console.log(failed ? `${failed} of ${results.length} head checks failed` : `all ${results.length} head checks passed`, `(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
const jo = process.argv.indexOf("--json");
if (jo > 0) fs.writeFileSync(process.argv[jo + 1], JSON.stringify({ results, within }, null, 1));
process.exitCode = failed ? 1 : 0;
