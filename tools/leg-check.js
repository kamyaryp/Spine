// Lower-limb validation: inventory and IDs, proportions against references, standing on the floor at rest, joint spaces,
// no bone intersections (within the limb, against the pelvis, the other leg and the arms) at rest, in every demonstration
// and at the ends of the ranges, symmetry, joint limits and clearance caps, joint centres kept, pelvic tilt, attachment
// frames, frame fit and neutral reset.
// node tools/leg-check.js [--json out.json]
const fs = require("fs");
const C = require("../src/spine-core.js"), TR = require("../src/thorax-rig.js"), G = require("../src/leg-core.js"), R = require("../src/spine-render.js");
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const f1 = (v) => v.toFixed(1), H = 1830, MIR = (v) => [-v[0], v[1], v[2]];

const t0 = Date.now();
const sk = TR.buildSkeleton(), rig = TR.makeRig(sk), comps = sk.els.map(C.compile);
const E = Object.fromEntries(sk.els.map((e, k) => [e.id, k]));
const results = []; let failed = 0;
const check = (ok, msg) => { results.push({ ok: !!ok, msg }); if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); };
const LEG = sk.els.map((e, k) => k).filter((k) => sk.els[k].kind === "leg"), LEFT = LEG.filter((k) => sk.els[k].side === "L");
const LID = (id) => E[`${id}_L`];

// ---------- inventory ----------
{
  const per = G.BONES.map((b) => b.id), ids = LEG.map((k) => sk.els[k].id);
  const tarsus = ["TALUS", "CALCANEUS", "NAVICULAR", "CUBOID", "CUN1", "CUN2", "CUN3"];
  const want = ["FEMUR", "PATELLA", "TIBIA", "FIBULA", ...tarsus, "MT1", "MT5", "PPT1", "PPT5", "MPT2", "MPT5", "DPT1", "DPT5", "SESF_M", "SESF_L"];
  const ok = per.length === 32 && want.every((x) => per.includes(x)) && !per.includes("MPT1") && ids.length === 64 && ["L", "R"].every((s) => per.every((id) => ids.includes(`${id}_${s}`)))
    && new Set(sk.els.map((e) => e.id)).size === sk.els.length && sk.els.length <= 255;
  check(ok, `inventory: ${ids.length} leg bones (32 per side: femur, patella, tibia, fibula, 7 tarsals, 5 metatarsals, 14 phalanges, 2 hallux sesamoids = the 26 foot bones + sesamoids), stable unique IDs, ${sk.els.length} elements in all (≤ 255)`);
  const parts = Object.values(G.P);
  check(parts.every((p) => C.PART_NAMES[p] && p <= 255) && Math.min(...parts) === 101 && Math.max(...parts) === 138, `parts 101–138 named (${parts.length}); part and element indices fit the renderer's 8-bit buffers`);
}

// ---------- surface samples ----------
const shell = (k, step) => { const c = comps[k], b = c.box, out = [];
  for (let x = b[0]; x <= b[3]; x += step) for (let y = b[1]; y <= b[4]; y += step) for (let z = b[2]; z <= b[5]; z += step) { const d = c.sdf(x, y, z); if (d < 0 && d > -step) out.push([x, y, z]); }
  return out; };
const stepOf = (k) => ({ femur: 2, leg: 1.6, patella: 1.2, tarsus: 1, metatarsus: 0.8, toes: 0.6, humerus: 1.6, forearm: 1.2 })[sk.els[k].region] || (sk.els[k].kind === "arm" ? 0.8 : 1.6);
const SH = {}; const shellOf = (k) => (SH[k] = SH[k] || shell(k, stepOf(k)));
const sdfW = (m, k, w) => { const el = m.els[k], l = C.toLocal(el, w), b = comps[k].box;
  const bd = Math.hypot(Math.max(b[0] - l[0], 0, l[0] - b[3]), Math.max(b[1] - l[1], 0, l[1] - b[4]), Math.max(b[2] - l[2], 0, l[2] - b[5]));
  return bd > 0 ? bd + 1 : comps[k].sdf(l[0], l[1], l[2]); };
const wbox = (m, k, pad = 0) => { const el = m.els[k], b = comps[k].box, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) { const w = C.toWorld(el, [x, y, z]); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], w[i] - pad); hi[i] = Math.max(hi[i], w[i] + pad); } }
  return [lo, hi]; };
const meets = (a, b) => [0, 1, 2].every((i) => a[0][i] <= b[1][i] && b[0][i] <= a[1][i]);
const gapOf = (m, a, b) => { let mn = 1e9; for (const p of shellOf(a)) { const d = sdfW(m, b, C.toWorld(m.els[a], p)); if (d < mn) mn = d; } return mn; };
const lowest = (m, k) => { let y = 1e9; for (const p of shellOf(k)) y = Math.min(y, C.toWorld(m.els[k], p)[1]); return y; };
const highest = (m, k) => { let y = -1e9; for (const p of shellOf(k)) y = Math.max(y, C.toWorld(m.els[k], p)[1]); return y; };
const rest = { els: sk.els };

// ---------- proportions and heights ----------
{
  const fem = highest(rest, LID("FEMUR")) - lowest(rest, LID("FEMUR"));
  // tibia: plateau (beside the intercondylar eminence) to the tip of the medial malleolus
  const T = G.shapeOf("TIBIA"); let plat = -1e9; for (let y = G.KEY.KNEE[1] - 40; y < G.KEY.KNEE[1]; y += 0.25) if (T.full([-25, y, -2]) < 0) plat = Math.max(plat, y);
  const tib = plat + G.KEY.HJ[1] - lowest(rest, LID("TIBIA"));
  // foot: heel to the tip of the longest toe along the foot axis (bones), plus heel and toe soft tissue (≈ 9 mm)
  const FW = G.FD(0, 0, 1); let lo = 1e9, hi = -1e9;
  for (const k of LEFT) if (["tarsus", "metatarsus", "toes"].includes(sk.els[k].region)) for (const p of shellOf(k)) { const w = dot(C.toWorld(sk.els[k], p), FW); lo = Math.min(lo, w); hi = Math.max(hi, w); }
  const foot = hi - lo, r = (v) => (v / H * 100).toFixed(1);
  check(fem > 470 && fem < 500 && tib > 395 && tib < 425 && foot > 245 && foot < 275,
    `long bones: femur ${f1(fem)} mm head to condyles (${r(fem)} % of stature; female ≈ 26.6–27 %), tibia ${f1(tib)} mm plateau to medial malleolus (${r(tib)} %; ≈ 22 %), bony foot ${f1(foot)} mm (+ ≈ 9 mm heel and toe soft tissue = ${r(foot + 9)} %; foot length ≈ 15.2 %)`);
  const knee = G.KEY.KNEE[1] + G.KEY.HJ[1], ank = G.KEY.ANK[1] + G.KEY.HJ[1], hip = G.KEY.HJ[1];
  check(Math.abs(knee / H - 0.285) < 0.01 && Math.abs(ank / H - 0.039) < 0.005 && Math.abs(hip / H - 0.52) < 1e-6,
    `joint heights: hip centre ${f1(hip)} mm (${r(hip)} %, approved pelvis), knee axis ${f1(knee)} (${r(knee)} %; Drillis & Contini 28.5 %), ankle centre ${f1(ank)} (${r(ank)} %; 3.9 %)`);
}

// ---------- standing on the floor at rest ----------
{
  const low = Object.fromEntries(LEFT.map((k) => [sk.els[k].id.replace(/_L$/, ""), lowest(rest, k)]));
  const all = Math.min(...Object.values(low)), heel = low.CALCANEUS, fore = Math.min(low.MT1, low.MT2, low.MT3, low.MT4, low.MT5, low.SESF_M, low.SESF_L);
  const tips = Math.min(...[1, 2, 3, 4, 5].map((i) => low[`DPT${i}`]));
  check(heel > 15 && heel < 21 && fore > 8 && fore < 13 && tips > 4 && all > 4,
    `relaxed standing on the floor (soft tissue not built): calcaneus ${f1(heel)} mm above the floor (heel pad ≈ 17–19 mm), metatarsal heads and sesamoids ${f1(fore)} (forefoot pad ≈ 10), toe tips ${f1(tips)}; no bone below ${f1(all)} mm`);
  const a = rig.attachRest, sL = a.FOOT_L, sR = a.FOOT_R, ang = Math.atan2(sL.axis[0], sL.axis[2]) / Math.PI * 180;
  const wd = len(sub(sk.els[E.TALUS_L].o, sk.els[E.TALUS_R].o));
  check(Math.abs(sL.o[1]) < 1e-6 && Math.abs(sR.o[1]) < 1e-6 && Math.abs(ang - G.LEG.footOut) < 0.5 && Math.abs(wd - 2 * G.KEY.HJ[0]) < 1e-6,
    `feet flat, hip-width apart (ankle centres ${f1(wd)} mm apart), toes out ${f1(ang)}°; sole frames on the floor (y = 0) wait for floor contact`);
}

// ---------- joint spaces at rest ----------
{
  const pairs = [["FEMUR", "HIP", "hip"], ["FEMUR", "TIBIA", "tibiofemoral"], ["PATELLA", "FEMUR", "patellofemoral"], ["FIBULA", "TIBIA", "tibiofibular"], ["TALUS", "TIBIA", "ankle (tibia)"],
    ["TALUS", "FIBULA", "ankle (fibula)"], ["TALUS", "CALCANEUS", "subtalar"], ["TALUS", "NAVICULAR", "talonavicular"], ["CALCANEUS", "CUBOID", "calcaneocuboid"], ["NAVICULAR", "CUN1", "naviculocuneiform"],
    ["CUN1", "MT1", "tarsometatarsal I"], ["CUBOID", "MT5", "tarsometatarsal V"], ["MT1", "PPT1", "MTP I"], ["PPT1", "DPT1", "hallux IP"], ["MT1", "SESF_M", "sesamoid"],
    ["MT2", "PPT2", "MTP II"], ["PPT2", "MPT2", "PIP II"], ["MPT2", "DPT2", "DIP II"], ["MT5", "PPT5", "MTP V"]];
  const out = pairs.map(([a, b, n]) => [n, Math.min(gapOf(rest, LID(a), LID(b)), gapOf(rest, LID(b), LID(a)))]);
  const bad = out.filter(([, g]) => g < 0.5 || g > 3.5);
  check(!bad.length, `joint spaces at rest within 0.5 … 3.5 mm (contact through cartilage, no detached bones): ${out.map(([n, g]) => `${n} ${f1(g)}`).join(", ")}`);
}

// ---------- poses ----------
const GL = G.limits(), DEM = TR.demoPoses(), LIFT = { flex: 40, knee: 70 };
const legPose = (o, both = false) => { const p = TR.ZERO(); p.leg = { L: { ...G.ZERO_LEG(), ...o }, R: both ? { ...G.ZERO_LEG(), ...o } : G.ZERO_LEG() }; return p; };
const EXTREME = [
  ["full hip flexion, knee bent", { flex: GL.flex[1], knee: 90 }],
  ["full hip extension", { flex: GL.flex[0] }],
  ["full abduction", { abd: GL.abd[1] }],
  ["adduction across, hip flexed", { flex: 70, abd: GL.abd[0] }],
  ["adduction, leg straight (capped)", { abd: GL.abd[0] }],
  ["internal rotation", { rot: GL.rot[1] }],
  ["external rotation, hip straight (capped)", { rot: GL.rot[0] }],
  ["external rotation, hip flexed", { flex: 60, rot: GL.rot[0] }],
  ["abduction with external rotation", { abd: GL.abd[1], rot: GL.rot[0] }],
  ["hip flexion with internal rotation and adduction", { flex: 90, rot: GL.rot[1], abd: -15 }],
  ["extension with external rotation", { flex: GL.flex[0], rot: GL.rot[0] }],
  ["full knee flexion", { knee: GL.knee[1] }],
  ["full knee flexion, hip flexed", { flex: 90, knee: GL.knee[1] }],
  // foot and toes with the leg lifted (the feet are not planted until floor contact exists)
  ["full plantarflexion, inversion", { ...LIFT, ankle: GL.ankle[1], subtalar: GL.subtalar[1] }],
  ["full dorsiflexion, eversion", { ...LIFT, ankle: GL.ankle[0], subtalar: GL.subtalar[0] }],
  ["full inversion", { ...LIFT, subtalar: GL.subtalar[1] }],
  ["full eversion", { ...LIFT, subtalar: GL.subtalar[0] }],
  ["toes up, foot flexed", { ...LIFT, toes: -1, ankle: GL.ankle[0] }],
  ["toes curled, foot pointed", { ...LIFT, toes: 1, ankle: GL.ankle[1] }],
];
const poses = [{ id: "rest", pose: TR.ZERO() }, ...DEM.filter((d) => !TR.legsZero(d.pose) || /tilt/.test(d.id)).map((d) => ({ id: d.id, pose: d.pose })), ...EXTREME.map(([id, o]) => ({ id, pose: legPose(o) }))];
// pelvis and the other leg in every pose; the arms (hanging beside the thighs at rest) at rest and in the demos
const OTHER = sk.els.map((e, k) => k).filter((k) => !(sk.els[k].kind === "leg" && sk.els[k].side === "L") && ["hip", "sacrum", "coccyx", "joint", "leg"].includes(sk.els[k].kind));
const ARMS = sk.els.map((e, k) => k).filter((k) => sk.els[k].kind === "arm");
const within = [], outside = [], arms = [];
const models = {};
for (const P of poses) {
  const m = (models[P.id] = TR.posedModel(rig, comps, P.pose)), bx = {}; const B = (k) => (bx[k] = bx[k] || wbox(m, k, 1));
  let worst = 1e9, at = "";
  for (let i = 0; i < LEFT.length; i++) for (let j = i + 1; j < LEFT.length; j++) {
    const a = LEFT[i], b = LEFT[j]; if (!meets(B(a), B(b))) continue;
    const g = Math.min(gapOf(m, a, b), gapOf(m, b, a)); if (g < worst) { worst = g; at = `${m.els[a].id}/${m.els[b].id}`; }
  }
  within.push({ id: P.id, gap: worst, at });
  let tw = 1e9, tat = "";
  for (const a of LEFT) for (const b of OTHER) { if (!meets(B(a), B(b))) continue; const g = gapOf(m, a, b); if (g < tw) { tw = g; tat = `${m.els[a].id}/${m.els[b].id}`; } }
  outside.push({ id: P.id, gap: tw, at: tat });
  let aw = 1e9, aat = "";
  for (const a of LEFT) for (const b of ARMS) { if (!meets(B(a), B(b))) continue; const g = Math.min(gapOf(m, a, b), gapOf(m, b, a)); if (g < aw) { aw = g; aat = `${m.els[a].id}/${m.els[b].id}`; } }
  arms.push({ id: P.id, gap: aw, at: aat, end: EXTREME.some(([id]) => id === P.id) });
}
{
  const w = within.reduce((a, b) => (b.gap < a.gap ? b : a));
  check(w.gap >= -0.5, `no bone intersections within the limb in ${poses.length} poses (rest, ${poses.length - 1 - EXTREME.length} demos, ${EXTREME.length} range ends): closest ${f1(w.gap)} mm (${w.at}, ${w.id})`);
  const t = outside.reduce((a, b) => (b.gap < a.gap ? b : a));
  check(t.gap >= -0.5, `leg bones stay clear of the pelvis (hip impingement) and the other leg in every pose (closest ${f1(t.gap)} mm, ${t.at}, ${t.id})`);
  // every demo of the lab (spinal, shoulder and arm demos too: the arms follow the chest, the legs stand)
  for (const d of DEM) { if (poses.some((p) => p.id === d.id)) continue; const m = TR.posedModel(rig, comps, d.pose), bx = {}; const B = (k) => (bx[k] = bx[k] || wbox(m, k, 1));
    let aw = 1e9, aat = ""; for (const a of LEFT) for (const b of ARMS) { if (!meets(B(a), B(b))) continue; const g = Math.min(gapOf(m, a, b), gapOf(m, b, a)); if (g < aw) { aw = g; aat = `${m.els[a].id}/${m.els[b].id}`; } }
    arms.push({ id: d.id, gap: aw, at: aat, end: false }); }
  const ad = arms.filter((a) => !a.end), a = ad.reduce((x, y) => (y.gap < x.gap ? y : x)), bad = ad.filter((x) => x.gap < -0.5), hit = arms.filter((x) => x.end && x.gap < -0.5).map((x) => x.id);
  check(!bad.length, `legs stay clear of the arms at rest and in all ${DEM.length} demos (closest ${f1(a.gap)} mm, ${a.at}, ${a.id})${bad.length ? `; the hanging arm passes through the thigh bone in: ${bad.map((x) => `${x.id} ${f1(x.gap)} mm (${x.at})`).join(", ")}: the arms follow the chest, so a trunk side bend or twist swings the forearm into the thigh (open review point)` : ""}${hit.length ? `; at the leg range ends the thigh meets a hanging hand in: ${hit.join(", ")} (the arm has to move out of the way)` : ""}`);
}

// ---------- symmetry ----------
{
  let d = 0;
  for (const P of [{ pose: TR.ZERO() },  { pose: legPose({ flex: 40, abd: 10, rot: 10, knee: 50, ankle: 10, subtalar: 8, toes: 0.3 }, true) }]) {
    const m = TR.posedModel(rig, comps, P.pose);
    for (const k of LEFT) { const l = m.els[k], r = m.els[E[l.id.replace(/_L$/, "_R")]];
      d = Math.max(d, len(sub(MIR(l.o), r.o)));
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) d = Math.max(d, Math.abs((i === 0) !== (j === 0) ? -l.R[i][j] - r.R[i][j] : l.R[i][j] - r.R[i][j])); }
  }
  check(d < 1e-6, `left and right legs are exact mirror images at rest and in symmetric poses (largest difference ${d.toExponential(1)})`);
}

// ---------- limits ----------
{
  const K = 0.85, Rm = G.ROM, big = 1e3, e = 1e-9, J = (o) => G.jointAngles(G.solveInput(o));
  const kn = J({ knee: big }).knee, k0 = J({ knee: -big }).knee, pf = J({ ankle: big }).ankle, df = J({ ankle: -big }).ankle, inv = J({ subtalar: big }).subtalar, ev = J({ subtalar: -big }).subtalar;
  const up = J({ toes: -1 }).t, cu = J({ toes: 1 }).t;
  const ok = Math.abs(kn - K * Rm.knee.flexion) < e && Math.abs(k0) < e && Math.abs(pf - K * Rm.ankle.plantarflexion) < e && Math.abs(df + K * Rm.ankle.dorsiflexion) < e
    && Math.abs(inv - K * Rm.subtalar.inversion) < e && Math.abs(ev + K * Rm.subtalar.eversion) < e
    && Math.abs(up[1].mtp + K * Rm.toes.hallux.mtpExt) < e && Math.abs(cu[1].mtp - K * Rm.toes.hallux.mtpFlex) < e && cu[1].ip <= K * Rm.toes.hallux.ip + e
    && [2, 3, 4, 5].every((i) => cu[i].mtp <= K * Rm.toes.lesser.mtpFlex + e && cu[i].pip <= K * Rm.toes.lesser.pip + e && cu[i].dip <= K * Rm.toes.lesser.dip + e && up[i].mtp >= -K * Rm.toes.lesser.mtpExt - e);
  check(ok, `joint limits at 85 % of the referenced active ranges: knee 0 … ${f1(kn)}°, ankle ${f1(df)} … +${f1(pf)}° (plantarflexion), subtalar ${f1(ev)} … +${f1(inv)}° (inversion); hallux MTP ${f1(up[1].mtp)} … +${f1(cu[1].mtp)}°, IP ${f1(cu[1].ip)}°; lesser toes MTP ${f1(up[2].mtp)} … +${f1(cu[2].mtp)}°, PIP ${f1(cu[2].pip)}°, DIP ${f1(cu[2].dip)}°`);
  const s = G.solveInput({ flex: big, abd: big, rot: big }), n = Math.hypot(s.flex / GL.flex[1], s.abd / GL.abd[1], s.rot / GL.rot[1]);
  const f = G.solveInput({ ankle: big, subtalar: big }), nf = Math.hypot(f.ankle / GL.ankle[1], f.subtalar / GL.subtalar[1]);
  const c0 = G.hipCaps(0, 0), er0 = -G.solveInput({ rot: -big }).rot, ad0 = -G.solveInput({ abd: -big }).abd, er60 = G.hipCaps(40, 0).er, ad70 = G.hipCaps(45, 0).add;
  check(Math.abs(n - 1) < 1e-9 && s.envelope.hip > 1 && Math.abs(nf - 1) < 1e-9 && GL.flex[1] === K * Rm.hip.flexion && GL.abd[1] === K * Rm.hip.abduction && GL.rot[1] === K * Rm.hip.internal,
    `hip flexion, abduction and rotation share one envelope (all three at once scaled to ${n.toFixed(3)}), ankle and subtalar another (${nf.toFixed(3)}); hip flexion ${f1(GL.flex[1])}°, extension ${f1(-GL.flex[0])}°, abduction ${f1(GL.abd[1])}°, internal rotation ${f1(GL.rot[1])}°`);
  check(Math.abs(er0 - G.LEG.erCap.neutral) < 1e-9 && Math.abs(c0.er - er0) < 1e-9 && Math.abs(er60 - K * Rm.hip.external) < 1e-9 && Math.abs(ad0 - G.LEG.addCap.neutral) < 1e-9 && Math.abs(ad70 - K * Rm.hip.adduction) < 1e-9,
    `clearance caps (open review point): external rotation ${f1(er0)}° with the hip straight (the femoral neck meets the approved pelvis below the acetabulum), ${f1(er60)}° from 40° of flexion; adduction ${f1(ad0)}° with the leg straight (the other leg), ${f1(ad70)}° from 45° of flexion`);
}

// ---------- joint centres stay together ----------
{
  const K = G.KEY, J = [["FEMUR", "TIBIA", K.KNEE], ["TIBIA", "TALUS", K.ANK], ["TALUS", "CALCANEUS", K.THEAD], ["TALUS", "NAVICULAR", K.THEAD]];
  for (const i of [2, 3, 4, 5]) J.push([`MT${i}`, `PPT${i}`, G.TG[i].mtp], [`PPT${i}`, `MPT${i}`, G.TG[i].j1], [`MPT${i}`, `DPT${i}`, G.TG[i].j2]);
  J.push(["MT1", "PPT1", G.TG[1].mtp], ["PPT1", "DPT1", G.TG[1].j1]);
  const rnd = (s) => { let x = s; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }, r = rnd(11);
  let worst = 0, hip = 0, tendon = 0;
  for (let n = 0; n < 6; n++) {
    const o = {}; for (const k of Object.keys(GL)) o[k] = GL[k][0] + (GL[k][1] - GL[k][0]) * r();
    const m = TR.posedModel(rig, comps, legPose(o, true));
    for (const [a, b, p] of J) { const ea = m.els[LID(a)], eb = m.els[LID(b)];
      worst = Math.max(worst, len(sub(C.toWorld(ea, sub(p, G.BONE[a].pivot)), C.toWorld(eb, sub(p, G.BONE[b].pivot))))); }
    hip = Math.max(hip, len(sub(C.toWorld(m.els[LID("FEMUR")], [0, 0, 0]), m.attach.HIP_L.o)));
    const apex = C.toWorld(m.els[LID("PATELLA")], sub(K.APEX0, G.BONE.PATELLA.pivot)), tub = C.toWorld(m.els[LID("TIBIA")], sub(K.TUB, G.BONE.TIBIA.pivot));
    tendon = Math.max(tendon, Math.abs(len(sub(apex, tub)) - G.TENDON));
  }
  check(worst < 1e-6 && hip < 1e-6 && tendon < 0.05, `joint centres stay together in random poses: knee, ankle, subtalar, talonavicular, MTP and IP joints (largest separation ${worst.toExponential(1)} mm); the femoral head stays centred in the acetabulum (${hip.toExponential(1)} mm); patellar tendon length kept within ${f1(tendon * 1000 / 1000)} mm`);
}

// ---------- pelvic tilt: the legs keep standing ----------
{
  const d = DEM.find((x) => x.id === "pelvic-tilt-anterior"), m = models[d.id];
  let mv = 0; for (const k of LEFT) if (sk.els[k].region !== "femur") mv = Math.max(mv, len(sub(sub(m.els[k].o, sk.els[k].o), sub(m.els[LID("FEMUR")].o, sk.els[LID("FEMUR")].o))));
  const hf = m.leg.L.hip.flex, gap = gapOf(m, LID("FEMUR"), E.HIP_L);
  check(mv < 1e-6 && Math.abs(hf - 10) < 0.2 && gap > 0.5, `${d.name}: the legs keep their direction (the hip joint takes the tilt: hip flexion reads ${f1(hf)}°), the femoral heads follow the sockets, head–socket space ${f1(gap)} mm`);
}

// ---------- attachments, frame, parts ----------
{
  const a = rig.attachRest;
  check(a.HIP_L.child === "FEMUR_L" && a.HIP_R.child === "FEMUR_R" && a.FOOT_L && a.FOOT_R && Math.abs(len(a.FOOT_L.normal) - 1) < 1e-9 && a.FOOT_L.normal[1] < -0.99,
    `attachment frames: the acetabula carry the femurs; sole frames on both feet (point on the floor, normal down, foot axis) ready for floor contact`);
  const F = R.FRAME, xs = F.W * F.mm / 2, ys = [F.pivot[1] - F.H * F.mm / 2, F.pivot[1] + F.H * F.mm / 2];
  let ext = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (const P of poses) { const m = models[P.id]; for (const k of LEG) { const [lo, hi] = wbox(m, k);
    ext = [Math.min(ext[0], lo[0]), Math.max(ext[1], hi[0]), Math.min(ext[2], lo[1]), Math.max(ext[3], hi[1]), Math.min(ext[4], lo[2]), Math.max(ext[5], hi[2])]; } }
  const hor = Math.max(Math.abs(ext[0]), Math.abs(ext[1]), Math.abs(ext[4] - F.pivot[2]), Math.abs(ext[5] - F.pivot[2]));
  check(hor <= xs && ext[2] >= ys[0] && ext[3] <= ys[1], `full-figure frame ${F.W} × ${F.H} px holds the legs in every view and pose (reach ±${f1(hor)} mm of ±${xs}; height ${f1(ext[2])} … ${f1(ext[3])} mm of ${ys[0]} … ${ys[1]})`);
  let pbad = 0; for (const k of LEFT) for (const p of shellOf(k).filter((_, i) => i % 7 === 0)) { const q = comps[k].partAt(p[0], p[1], p[2]); if (!(q >= 101 && q <= 138)) pbad++; }
  check(pbad === 0, `every leg surface pixel names a part (101–138) for hover and anatomy colouring`);
}

// ---------- neutral ----------
{
  const z = TR.posedModel(rig, comps, TR.ZERO());
  for (const d of DEM) if (!TR.legsZero(d.pose)) TR.posedModel(rig, comps, d.pose);
  const z2 = TR.posedModel(rig, comps, TR.ZERO());
  const m = TR.posedModel(rig, comps, legPose({ flex: 1e-6, abd: 1e-6, rot: 1e-6, knee: 1e-6, ankle: 1e-6, subtalar: 1e-6, toes: 1e-8 }, true));
  let mv = 0; for (const k of LEG) mv = Math.max(mv, len(sub(m.els[k].o, sk.els[k].o)));
  check(z.neutral && z.els === sk.els && z2.els === sk.els && TR.isZero(TR.ZERO()) && mv < 1e-3, `neutral restored exactly (zero input returns the rest skeleton after every demo; a 1e-6° leg input moves no leg bone more than ${mv.toExponential(1)} mm)`);
}

console.log(failed ? `${failed} of ${results.length} leg checks failed` : `all ${results.length} leg checks passed`, `(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
const jo = process.argv.indexOf("--json");
if (jo > 0) fs.writeFileSync(process.argv[jo + 1], JSON.stringify({ results, within, outside }, null, 1));
process.exitCode = failed ? 1 : 0;
