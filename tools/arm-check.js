// Upper-limb validation: inventory and IDs, proportions against references, rest placement, joint spaces, no bone
// intersections (within the limb and against the trunk) at rest, in every demonstration and at the ends of the ranges,
// symmetry, joint limits, scapulohumeral rhythm, joint centres kept, attachment frames, frame fit and neutral reset.
// node tools/arm-check.js [--json out.json]
const fs = require("fs");
const C = require("../src/spine-core.js"), TR = require("../src/thorax-rig.js"), A = require("../src/arm-core.js"), R = require("../src/spine-render.js");
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], nrm = (a) => mul(a, 1 / len(a));
const f1 = (v) => v.toFixed(1), H = C.SUBJECT ? C.SUBJECT.height || 1830 : 1830;

const t0 = Date.now();
const sk = TR.buildSkeleton(), rig = TR.makeRig(sk), comps = sk.els.map(C.compile);
const E = Object.fromEntries(sk.els.map((e, k) => [e.id, k]));
const results = []; let failed = 0;
const check = (ok, msg) => { results.push({ ok: !!ok, msg }); if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); };
const ARM = sk.els.map((e, k) => k).filter((k) => sk.els[k].kind === "arm"), LEFT = ARM.filter((k) => sk.els[k].side === "L");
const MIR = (v) => [-v[0], v[1], v[2]];

// ---------- inventory ----------
{
  const per = A.BONES.map((b) => b.id), want = [];
  for (const s of ["L", "R"]) for (const id of per) want.push(`${id}_${s}`);
  const ids = ARM.map((k) => sk.els[k].id), uniq = new Set(sk.els.map((e) => e.id)).size === sk.els.length;
  const carp = ["SCAPHOID", "LUNATE", "TRIQUETRUM", "PISIFORM", "TRAPEZIUM", "TRAPEZOID", "CAPITATE", "HAMATE"];
  const okSet = per.length === 32 && ["HUMERUS", "ULNA", "RADIUS", ...carp, "MC1", "MC5", "PP1", "PP5", "MP2", "MP5", "DP1", "DP5", "SES_R", "SES_U"].every((x) => per.includes(x)) && !per.includes("MP1");
  check(okSet && ids.length === 64 && want.every((w) => ids.includes(w)) && uniq && sk.els.length <= 255,
    `inventory: ${ids.length} arm bones (32 per side: humerus, radius, ulna, 8 carpals, 5 metacarpals, 14 phalanges, 2 thumb sesamoids), stable unique IDs, ${sk.els.length} elements in all (≤ 255)`);
  const parts = Object.values(A.P), named = parts.every((p) => C.PART_NAMES[p] && p <= 255);
  check(named && Math.min(...parts) === 64 && Math.max(...parts) === 100, `parts 64–100 named (${parts.length}); part and element indices fit the renderer's 8-bit buffers`);
}

// ---------- surface samples (local frames) ----------
const shell = (k, step) => {
  const c = comps[k], b = c.box, out = [];
  for (let x = b[0]; x <= b[3]; x += step) for (let y = b[1]; y <= b[4]; y += step) for (let z = b[2]; z <= b[5]; z += step) { const d = c.sdf(x, y, z); if (d < 0 && d > -step) out.push([x, y, z]); }
  return out;
};
const stepOf = (k) => { const r = sk.els[k].region; return r === "humerus" ? 1.6 : r === "forearm" ? 1.2 : 0.7; };
const SH = {}; const shellOf = (k) => (SH[k] = SH[k] || shell(k, stepOf(k)));
// distance field of element k at a world point (outside its box: the distance to the box, a lower bound)
const sdfW = (m, k, w) => { const el = m.els[k], l = C.toLocal(el, w), b = comps[k].box;
  const bd = Math.hypot(Math.max(b[0] - l[0], 0, l[0] - b[3]), Math.max(b[1] - l[1], 0, l[1] - b[4]), Math.max(b[2] - l[2], 0, l[2] - b[5]));
  return bd > 0 ? bd + 1 : comps[k].sdf(l[0], l[1], l[2]); };
const wbox = (m, k, pad = 0) => { const el = m.els[k], b = comps[k].box, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) { const w = C.toWorld(el, [x, y, z]); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], w[i] - pad); hi[i] = Math.max(hi[i], w[i] + pad); } }
  return [lo, hi]; };
const meets = (a, b) => [0, 1, 2].every((i) => a[0][i] <= b[1][i] && b[0][i] <= a[1][i]);
// smallest distance from a's surface to b (negative = a's surface inside b)
const gapOf = (m, a, b) => { let mn = 1e9; for (const p of shellOf(a)) { const d = sdfW(m, b, C.toWorld(m.els[a], p)); if (d < mn) mn = d; } return mn; };

// ---------- proportions (construction frame, anatomical position) ----------
{
  const extent = (id, u, c0, half) => {   // length of the bone along unit u: slices across u that hold bone
    const S = A.shapeOf(id), v = nrm(Math.abs(u[0]) < 0.9 ? [u[1], -u[0], 0] : [0, u[2], -u[1]]), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const hit = (t) => { for (let a = -half; a <= half; a += 1.5) for (let b = -half; b <= half; b += 1.5) if (S.full(add(add(c0, mul(u, t)), add(mul(v, a), mul(w, b)))) < 0) return true; return false; };
    let lo = -60; while (!hit(lo)) lo += 0.5; let hi = 420; while (!hit(hi)) hi -= 0.5; return hi - lo;
  };
  const K = A.KEY, yF = nrm(sub(K.W, K.E));     // forearm axis (distal)
  const hum = extent("HUMERUS", nrm(K.E), [0, 0, 0], 34), uln = extent("ULNA", yF, K.E, 30), rad = extent("RADIUS", yF, K.E, 34);
  const crease = add(K.W, mul(yF, -A.ARM.wristR)), hand = len(sub(A.DG[3].tip, crease));
  const r = (v) => (v / H * 100).toFixed(1);
  check(hum > 325 && hum < 375 && uln > 255 && uln < 295 && rad > 232 && rad < 272 && hand > 180 && hand < 215,
    `long bones: humerus ${f1(hum)} mm (${r(hum)} % of stature; female mean ≈ 18.8 %), ulna ${f1(uln)} (${r(uln)} %; ≈ 14.8 %), radius ${f1(rad)} (${r(rad)} %; ≈ 13.5 %), hand ${f1(hand)} (${r(hand)} %; ≈ 10.7 %)`);
  const el = (id) => sk.els[E[id]], tipW = C.toWorld(el("DP3_L"), sub(A.DG[3].tip, A.BONE.DP3.pivot));
  const yE = el("ULNA_L").o[1] / H, yW = el("CAPITATE_L").o[1] / H, yT = tipW[1] / H;
  // the reference fingertip height is for the hand hanging open: elbow, wrist and fingers extended
  const RS = A.REST, open = TR.posedModel(rig, comps, (() => { const p = TR.ZERO(), o = { elbow: -RS.elbow, wflex: -RS.wflex, wdev: -RS.wdev, curl: -0.55 };
    p.arm = { L: { ...A.ZERO_ARM(), ...o }, R: A.ZERO_ARM() }; return p; })());
  const yO = C.toWorld(open.els[E.DP3_L], sub(A.DG[3].tip, A.BONE.DP3.pivot))[1] / H;
  check(yE > 0.6 && yE < 0.66 && yW > 0.46 && yW < 0.51 && yO > 0.355 && yO < 0.40 && yT > yO,
    `relaxed standing: elbow at ${(yE * 100).toFixed(1)} % of stature (Drillis & Contini 63.0 %), wrist ${(yW * 100).toFixed(1)} % (48.5 %), middle fingertip ${(yO * 100).toFixed(1)} % with the hand hanging open (37.7 %; ≈ 1 SD high: the 13° carrying angle angles the forearm out), ${(yT * 100).toFixed(1)} % in the resting curl`);
  const span = TR.posedModel(rig, comps, (() => { const p = TR.ZERO(), RS = A.REST, o = { abd: 90 - RS.shoulder.abd, rot: -RS.shoulder.ir, elbow: -RS.elbow, wflex: -RS.wflex, wdev: -RS.wdev, curl: -1 };
    p.arm = { L: { ...A.ZERO_ARM(), ...o }, R: { ...A.ZERO_ARM(), ...o } }; return p; })());
  const tip = (m, s) => { const e = m.els[E[`DP3_${s}`]], l = sub(A.DG[3].tip, A.BONE.DP3.pivot); return C.toWorld(e, s === "L" ? l : MIR(l)); };
  const sp = Math.abs(tip(span, "L")[0] - tip(span, "R")[0]);
  check(sp / H > 0.96 && sp / H < 1.08, `arm span with the arms out to the sides: ${f1(sp)} mm = ${(sp / H).toFixed(3)} × stature (adult women ≈ 1.00–1.04)`);
}

// ---------- joint spaces at rest ----------
{
  const rest = { els: sk.els };
  const pairs = [["HUMERUS", "SCAP", "glenohumeral"], ["ULNA", "HUMERUS", "humeroulnar"], ["RADIUS", "HUMERUS", "humeroradial"], ["RADIUS", "ULNA", "radioulnar"],
    ["SCAPHOID", "RADIUS", "radiocarpal (scaphoid)"], ["LUNATE", "RADIUS", "radiocarpal (lunate)"], ["CAPITATE", "LUNATE", "midcarpal"], ["MC3", "CAPITATE", "carpometacarpal III"],
    ["MC1", "TRAPEZIUM", "thumb CMC"], ["PP3", "MC3", "MCP III"], ["MP3", "PP3", "PIP III"], ["DP3", "MP3", "DIP III"], ["PP1", "MC1", "thumb MCP"], ["DP1", "PP1", "thumb IP"], ["PP5", "MC5", "MCP V"]];
  const out = pairs.map(([a, b, n]) => [n, Math.min(gapOf(rest, E[`${a}_L`], E[`${b}_L`]), gapOf(rest, E[`${b}_L`], E[`${a}_L`]))]);
  const bad = out.filter(([, g]) => g < -1.5 || g > 3.5);
  check(!bad.length, `joint spaces at rest within −1.5 … 3.5 mm (contact through cartilage, no detached bones): ${out.map(([n, g]) => `${n} ${f1(g)}`).join(", ")}`);
}

// ---------- poses ----------
const AL = A.limits(), DEM = TR.demoPoses();
const armPose = (o, both = true) => { const p = TR.ZERO(); p.arm = { L: { ...A.ZERO_ARM(), ...o }, R: both ? { ...A.ZERO_ARM(), ...o } : A.ZERO_ARM() }; return p; };
const EXTREME = [
  ["full pronation, elbow 90°", { elbow: 90 - A.REST.elbow, pron: AL.pron[1] }],
  ["full supination, full flexion", { elbow: AL.elbow[1], pron: AL.pron[0] }],
  ["straight elbow, full pronation", { elbow: AL.elbow[0], pron: AL.pron[1] }],
  ["wrist flexed, fist", { wflex: AL.wflex[1], curl: 1, thumb: 1 }],
  ["wrist extended, hand open", { wflex: AL.wflex[0], curl: -1, spread: 1, thumb: -1 }],
  ["radial deviation", { wdev: AL.wdev[0], curl: -1 }],
  ["ulnar deviation, fist", { wdev: AL.wdev[1], curl: 1 }],
  ["thumb across the open palm", { thumb: 1, curl: -1, spread: -1 }],
  ["half fist, fingers spread", { curl: 0.5, spread: 1 }],
  ["shoulder extension", { flex: AL.flex[0], rot: AL.rot[0] * 0.3 }],
  ["full abduction, rotation neutral", { abd: AL.abd[1], rot: -A.REST.shoulder.ir, elbow: -A.REST.elbow }],
  ["abduction with external rotation", { abd: AL.abd[1], rot: AL.rot[0] * 0.6 }],
  ["abduction with internal rotation", { abd: AL.abd[1], rot: AL.rot[1] }],
  ["abduction and flexion together", { abd: AL.abd[1], flex: AL.flex[1] }],
  ["full flexion, external rotation", { flex: AL.flex[1], rot: AL.rot[0] * 0.5 }],
  ["arm across the chest", { flex: 80, abd: AL.abd[0], rot: AL.rot[1] * 0.4, elbow: 60 }],
];
// range ends move the left arm only, so the two hands never meet in front of the body
const poses = [{ id: "rest", pose: TR.ZERO() }, ...DEM.map((d) => ({ id: d.id, pose: d.pose })), ...EXTREME.map(([id, o]) => ({ id, pose: armPose(o, false) }))];
const arm2arm = [], trunk = [];
// trunk, pelvis and the other arm (arm–leg contacts are checked by tools/leg-check.js)
const TRUNK = sk.els.map((e, k) => k).filter((k) => sk.els[k].kind !== "arm" && sk.els[k].kind !== "leg");
for (const P of poses) {
  const m = TR.posedModel(rig, comps, P.pose), bx = {}; const B = (k) => (bx[k] = bx[k] || wbox(m, k, 1));
  let worst = 1e9, at = "";
  for (let i = 0; i < LEFT.length; i++) for (let j = i + 1; j < LEFT.length; j++) {
    const a = LEFT[i], b = LEFT[j]; if (!meets(B(a), B(b))) continue;
    const g = Math.min(gapOf(m, a, b), gapOf(m, b, a)); if (g < worst) { worst = g; at = `${m.els[a].id}/${m.els[b].id}`; }
  }
  arm2arm.push({ id: P.id, pen: worst, at });
  let tw = 1e9, tat = "";
  for (const a of LEFT) for (const b of [...TRUNK, ...ARM.filter((k) => sk.els[k].side === "R")]) { if (!meets(B(a), B(b))) continue; const g = gapOf(m, a, b); if (g < tw) { tw = g; tat = `${m.els[a].id}/${m.els[b].id}`; } }
  trunk.push({ id: P.id, gap: tw, at: tat });
}
{
  const w = arm2arm.reduce((a, b) => (b.pen < a.pen ? b : a));
  check(w.pen >= -1.5, `no bone intersections within the limb in ${poses.length} poses (rest, ${DEM.length} demos, ${EXTREME.length} range ends): deepest contact ${f1(-Math.min(0, w.pen))} mm (${w.at}, ${w.id}); ≤ 1.5 mm allowed (cartilage contact, sub-pixel)`);
  const t = trunk.reduce((a, b) => (b.gap < a.gap ? b : a));
  check(t.gap >= -0.5, `arm bones stay clear of the trunk, pelvis and the other arm in every pose (closest ${f1(t.gap)} mm, ${t.at}, ${t.id})`);
}

// ---------- symmetry ----------
{
  let d = 0;
  for (const P of [{ pose: TR.ZERO() }, ...DEM.filter((x) => /^(arms|elbow|palms|fist|open|grip)/.test(x.id))]) {
    const m = TR.posedModel(rig, comps, P.pose);
    for (const k of LEFT) { const l = m.els[k], r = m.els[E[l.id.replace(/_L$/, "_R")]];
      d = Math.max(d, len(sub(MIR(l.o), r.o)));
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) d = Math.max(d, Math.abs((i === 0) !== (j === 0) ? -l.R[i][j] - r.R[i][j] : l.R[i][j] - r.R[i][j])); }
  }
  check(d < 1e-6, `left and right arms are exact mirror images at rest and in the symmetric demos (largest difference ${d.toExponential(1)})`);
}

// ---------- limits ----------
{
  const K = 0.85, Rm = A.ROM, big = 1e3;
  const hi = A.jointAngles(A.solveInput({ elbow: big, pron: big, wflex: big, curl: 1, thumb: 1 })), lo = A.jointAngles(A.solveInput({ elbow: -big, pron: -big, wflex: -big, curl: -1, thumb: -1 }));
  const dev = [A.jointAngles(A.solveInput({ wdev: big })).wdev, A.jointAngles(A.solveInput({ wdev: -big })).wdev];
  const e = 1e-9, f = hi.f, fo = lo.f;
  const ok = Math.abs(hi.elbow - K * Rm.elbow.flexion) < e && Math.abs(lo.elbow) < e && Math.abs(hi.pron - K * Rm.forearm.pronation) < e && Math.abs(lo.pron + K * Rm.forearm.supination) < e
    && Math.abs(hi.wflex - K * Rm.wrist.flexion) < e && Math.abs(lo.wflex + K * Rm.wrist.extension) < e && Math.abs(dev[0] - K * Rm.wrist.ulnar) < e && Math.abs(dev[1] + K * Rm.wrist.radial) < e
    && [2, 3, 4, 5].every((i) => f[i].mcp <= K * Rm.mcp.flexion[i - 2] + e && f[i].pip <= K * Rm.pip.flexion + e && f[i].dip <= K * Rm.dip.flexion + e && fo[i].mcp >= -K * Rm.mcp.extension - e && fo[i].pip >= -e)
    && f[5].cmc <= K * Rm.cmc45.little + e && f[4].cmc <= K * Rm.cmc45.ring + e
    && hi.thumb.mcp <= Rm.thumb.mcp && hi.thumb.ip <= Rm.thumb.ip && hi.thumb.cmcA <= Rm.thumb.cmcAbduction && lo.thumb.cmcF >= -Rm.thumb.cmcExtension;
  check(ok, `joint limits at 85 % of the referenced active ranges: elbow 0 … ${f1(hi.elbow)}°, forearm ${f1(lo.pron)} … +${f1(hi.pron)}°, wrist ${f1(lo.wflex)} … +${f1(hi.wflex)}° (flexion), ${f1(dev[1])} … +${f1(dev[0])}° (ulnar); fist MCP ${[2, 3, 4, 5].map((i) => f1(f[i].mcp)).join("/")}°, PIP ${f1(f[3].pip)}°, DIP ${f1(f[3].dip)}°; thumb MCP ${f1(hi.thumb.mcp)}°, IP ${f1(hi.thumb.ip)}°`);
  const s = A.solveInput({ flex: big, abd: big, rot: big }), n = Math.hypot(s.flex / AL.flex[1], s.abd / AL.abd[1], s.rot / AL.rot[1]);
  check(Math.abs(n - 1) < 1e-9 && s.envelope.shoulder > 1, `shoulder flexion, abduction and rotation share one envelope (all three asked at once are scaled to ${n.toFixed(3)}); shoulder limits flexion ${f1(AL.flex[1] + A.REST.shoulder.flex)}°, abduction ${f1(AL.abd[1] + A.REST.shoulder.abd)}° (capped: beyond it the greater tubercle meets the acromion, because the scapula turns up too little), rotation ${f1(AL.rot[0] + A.REST.shoulder.ir)} … +${f1(AL.rot[1] + A.REST.shoulder.ir)}° (clinical)`);
}

// ---------- scapulohumeral rhythm ----------
{
  const rest = rig.shoulder.L.rest.ur, get = (id) => TR.posedModel(rig, comps, DEM.find((d) => d.id === id).pose);
  const fw = get("arms-forward"), oh = get("arms-overhead");
  const upF = fw.girdle.L.angles.ur - rest, upO = oh.girdle.L.angles.ur - rest;
  check(Math.abs(fw.arm.L.elevation - 90) < 3 && upF > 15 && upO >= 20 && upO >= upF - 0.5 && fw.arm.L.ghAngle < fw.arm.L.elevation,
    `scapulohumeral rhythm: arms forward ${f1(fw.arm.L.elevation)}° from vertical, the scapula turns up ${f1(upF)}° and the glenohumeral joint takes ${f1(fw.arm.L.ghAngle)}°; overhead ${f1(oh.arm.L.elevation)}° with ${f1(upO)}° scapular upward rotation (in vivo ≈ 45–50°; limited by the resting scapula, open review point)`);
}

// ---------- joint centres stay together ----------
{
  const J = [["HUMERUS", "ULNA", A.KEY.E], ["HUMERUS", "RADIUS", A.KEY.CC], ["ULNA", "RADIUS", A.KEY.UH], ["RADIUS", "CAPITATE", A.KEY.W], ["CAPITATE", "MC1", A.CMC1]];
  for (const i of [2, 3, 4, 5]) J.push([`MC${i}`, `PP${i}`, A.DG[i].mcp], [`PP${i}`, `MP${i}`, A.DG[i].j1], [`MP${i}`, `DP${i}`, A.DG[i].j2]);
  J.push(["MC1", "PP1", A.DG[1].mcp], ["PP1", "DP1", A.DG[1].j1]);
  let worst = 0; const rnd = (s) => { let x = s; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }, r = rnd(7);
  const ghRest = len(sub(sk.els[E.HUMERUS_L].o, C.toWorld(sk.els[E.SCAP_L], sk.els[E.SCAP_L].glenoid.c)));
  let gh = 0;
  for (let n = 0; n < 6; n++) {
    const o = {}; for (const k of Object.keys(AL)) o[k] = AL[k][0] + (AL[k][1] - AL[k][0]) * r();
    const m = TR.posedModel(rig, comps, armPose(o));
    for (const [a, b, p] of J) { const ea = m.els[E[`${a}_L`]], eb = m.els[E[`${b}_L`]];
      worst = Math.max(worst, len(sub(C.toWorld(ea, sub(p, A.BONE[a].pivot)), C.toWorld(eb, sub(p, A.BONE[b].pivot))))); }
    gh = Math.max(gh, Math.abs(len(sub(m.els[E.HUMERUS_L].o, C.toWorld(m.els[E.SCAP_L], sk.els[E.SCAP_L].glenoid.c))) - ghRest));
  }
  check(worst < 1e-6 && gh < 1e-6, `joint centres stay together in random poses: elbow, radioulnar, wrist, CMC, MCP, PIP, DIP and thumb joints (largest separation ${worst.toExponential(1)} mm); the humeral head keeps its place on the glenoid (${gh.toExponential(1)} mm)`);
}

// ---------- attachments, frame, parts ----------
{
  const a = rig.attachRest, h = a.HAND_L, mc3 = C.toWorld(sk.els[E.MC3_L], sub(A.DG[3].mcp, A.BONE.MC3.pivot));
  const d = len(sub(h.o, mc3));
  check(a.SHOULDER_L.child === "HUMERUS_L" && a.SHOULDER_R.child === "HUMERUS_R" && a.HAND_L && a.HAND_R && Math.abs(len(h.axis) - 1) < 1e-9 && d > 15 && d < 30 && a.HIP_L && a.HEAD,
    `attachment frames: the glenoids now carry the humeri; grip frames on both hands (${f1(d)} mm palmar of the third metacarpal head, axis across the metacarpal heads); hips and skull frames unchanged`);
  const F = R.FRAME, xs = [F.pivot[0] - F.W * F.mm / 2, F.pivot[0] + F.W * F.mm / 2], ys = [F.pivot[1] - F.H * F.mm / 2, F.pivot[1] + F.H * F.mm / 2];
  let fit = true, ext = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (const P of poses) { const m = TR.posedModel(rig, comps, P.pose); for (const k of ARM) { const [lo, hi] = wbox(m, k);
    ext = [Math.min(ext[0], lo[0]), Math.max(ext[1], hi[0]), Math.min(ext[2], lo[1]), Math.max(ext[3], hi[1]), Math.min(ext[4], lo[2]), Math.max(ext[5], hi[2])]; } }
  const hor = Math.max(Math.abs(ext[0]), Math.abs(ext[1]), Math.abs(ext[4] - F.pivot[2]), Math.abs(ext[5] - F.pivot[2]));
  fit = hor <= xs[1] && ext[2] >= ys[0] && ext[3] <= ys[1];
  check(fit, `full-figure frame ${F.W} × ${F.H} px at ${F.mm} mm/px holds the arms in every view and pose (reach ±${f1(hor)} mm of ±${xs[1]}; height ${f1(ext[2])} … ${f1(ext[3])} mm of ${ys[0]} … ${ys[1]})`);
  let pbad = 0; for (const k of LEFT) for (const p of shellOf(k).filter((_, i) => i % 7 === 0)) { const q = comps[k].partAt(p[0], p[1], p[2]); if (!(q >= 64 && q <= 100)) pbad++; }
  check(pbad === 0, `every arm surface pixel names a part (64–100) for hover and anatomy colouring`);
}

// ---------- neutral ----------
{
  const z = TR.posedModel(rig, comps, TR.ZERO());
  for (const d of DEM) TR.posedModel(rig, comps, d.pose);
  const z2 = TR.posedModel(rig, comps, TR.ZERO());
  const m = TR.posedModel(rig, comps, armPose({ flex: 1e-6, abd: 1e-6, rot: 1e-6, elbow: 1e-6, pron: 1e-6, wflex: 1e-6, wdev: 1e-6, curl: 1e-8, spread: 1e-8, thumb: 1e-8 }));
  let mv = 0; for (const k of ARM) mv = Math.max(mv, len(sub(m.els[k].o, sk.els[k].o)));
  check(z.neutral && z.els === sk.els && z2.els === sk.els && TR.isZero(TR.ZERO()) && mv < 1e-3, `neutral restored exactly (zero input returns the rest skeleton after every demo; a 1e-6° arm input moves no arm bone more than ${mv.toExponential(1)} mm)`);
}

console.log(failed ? `${failed} of ${results.length} arm checks failed` : `all ${results.length} arm checks passed`, `(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
const jo = process.argv.indexOf("--json");
if (jo > 0) fs.writeFileSync(process.argv[jo + 1], JSON.stringify({ results, arm2arm, trunk }, null, 1));
process.exitCode = failed ? 1 : 0;
