// Body validation: inventory and part names, symmetry, every bone inside the skin at rest and in every demonstration,
// standing on the floor, girths against ANSUR II (female means scaled to 183 cm, 78 kg), volume against the weight,
// muscles that shorten thicken (and lengthen thin), neutral reset, frame fit and render time.
// node tools/body-check.js [--json out.json]
const fs = require("fs");
const C = require("../src/spine-core.js"), TR = require("../src/thorax-rig.js"), BD = require("../src/body-core.js"), R = require("../src/spine-render.js");
const AR = require("../src/arm-core.js");
const f1 = (v) => v.toFixed(1), f0 = (v) => v.toFixed(0);

const t0 = Date.now();
const sk = TR.buildSkeleton(), rig = TR.makeRig(sk), comps = sk.els.map(C.compile), def = BD.build({ els: rig.els });
const results = []; let failed = 0;
const check = (ok, msg) => { results.push({ ok: !!ok, msg }); if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); };
const DEMOS = TR.demoPoses();
const bodyAt = (pose) => { const m = TR.posedModel(rig, comps, pose), b = BD.bodyModel(def, m); return { m, el: b.els[0], comp: b.comps[0] }; };
const rest = bodyAt(TR.ZERO());

// ---------- inventory ----------
{
  const parts = Object.keys(BD.PART_NAMES).map(Number), line = Object.keys(BD.LINE_PARTS).map(Number);
  const ok = parts.length > 0 && Math.max(...parts) <= 254 && parts.every((p) => BD.PART_NAMES[p] && BD.PART_REGION[p] && BD.REGIONS[BD.PART_REGION[p]]) && line.every((p) => BD.PART_NAMES[p]);
  const regions = Object.keys(BD.REGIONS).map((r) => `${r} ${parts.filter((p) => BD.PART_REGION[p] === r).length}`).join(", ");
  check(ok, `inventory: ${def.prims.length} shapes on ${new Set(def.prims.flatMap((p) => [p.iA, p.iB])).size} bones, ${parts.length} named parts (${line.length} creases), ids 1–${Math.max(...parts)} fit the 8-bit part buffer; regions: ${regions}`);
  const muscles = def.prims.filter((p) => p.vol).length;
  check(muscles >= 60 && def.prims.every((p) => p.t !== "E" || p.rigid || (p.L0 > 0 && p.iA !== undefined && p.iB !== undefined)),
    `stretching shapes: ${muscles} run from one bone to another (muscles origin to insertion; also the neck, throat and abdomen) and change length and thickness with the joints; the other ${def.prims.length - muscles} are fixed to one bone`);
}

// ---------- symmetry ----------
{
  const c = rest.comp; let worst = 0, wp = null, n = 0;
  for (let i = 0; i < 40000; i++) {
    const p = [Math.random() * 320, Math.random() * 1830, -160 + Math.random() * 360], d = c.sdf(p[0], p[1], p[2]);
    if (Math.abs(d) > 6) continue; n++;
    const e = Math.abs(d - c.sdf(-p[0], p[1], p[2])); if (e > worst) { worst = e; wp = p; }
  }
  check(worst < 0.01, `symmetry at rest: skin distance at ${n} points near the surface and their mirror images differs by ≤ ${worst.toFixed(3)} mm`);
}

// ---------- bones inside the skin ----------
const SH = {};
sk.els.forEach((e, k) => {
  if (e.kind === "disc" || e.kind === "cartilage") return;
  const c = comps[k], b = c.box, st = e.kind === "head" && e.region === "teeth" ? 1.5 : 2.2, out = [];
  for (let x = b[0]; x <= b[3]; x += st) for (let y = b[1]; y <= b[4]; y += st) for (let z = b[2]; z <= b[5]; z += st) { const d = c.sdf(x, y, z); if (d < 0 && d > -st) out.push([x, y, z]); }
  SH[k] = out;
});
const cover = (B) => { let worst = 1e9, id = "", at = null;
  for (const k of Object.keys(SH)) { const e = B.m.els[k]; for (const p of SH[k]) { const w = C.toWorld(e, p), d = -B.comp.sdf(w[0], w[1], w[2]); if (d < worst) { worst = d; id = e.id; at = w; } } }
  return { worst, id, at }; };
{
  const r = cover(rest), nb = Object.keys(SH).length;
  check(r.worst >= 0.5, `at rest every bone is inside the skin: ${nb} bones (discs and cartilage inside them), closest ${f1(r.worst)} mm under the surface (${r.id} at ${r.at.map(f0).join(", ")})`);
  let worst = { worst: 1e9 }, name = "";
  for (const d of DEMOS) { const c = cover(bodyAt(d.pose)); if (c.worst < worst.worst) { worst = c; name = d.id; } }
  check(worst.worst >= -0.5, `in all ${DEMOS.length} demonstrations no bone shows through: closest ${f1(worst.worst)} mm (${worst.id}, ${name}; tolerance 0.5 mm, a pixel at 1 mm/px)`);
}

// ---------- floor ----------
{
  const c = rest.comp, b = c.box; let lo = 1e9;
  for (let x = b[0]; x < b[3]; x += 2) for (let z = b[2]; z < b[5]; z += 2) for (let y = -6; y < 30; y += 0.25) if (c.sdf(x, y, z) < 0) { if (y < lo) lo = y; break; }
  let top = 0; for (let y = 1840; y > 1790; y -= 0.25) { let hit = false; for (let x = -20; x <= 20 && !hit; x += 2) for (let z = -60; z <= 80; z += 2) if (c.sdf(x, y, z) < 0) { hit = true; break; } if (hit) { top = y; break; } }
  check(Math.abs(lo) <= 1, `at rest the soles stand on the floor: lowest skin y = ${f1(lo)} mm (heel and forefoot pads ≈ 11–17 mm under the bones); top of the scalp ${f1(top)} mm (stature 1830; the skull is 15 mm under it, head stage)`);
}

// ---------- girths (ANSUR II female means × girth scale) ----------
const hull = (pts) => { pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = []; for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  const h = lo.slice(0, -1).concat(hi.slice(0, -1)); let P = 0; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; P += Math.hypot(a[0] - b[0], a[1] - b[1]); } return P; };
// a tape measure: the convex hull of a slice (spans hollows, as a tape does)
function slice(f, o, e1, e2, R = 260, st = 1.5) { const pts = []; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (let a = -R; a <= R; a += st) for (let b = -R; b <= R; b += st) { const p = [o[0] + e1[0] * a + e2[0] * b, o[1] + e1[1] * a + e2[1] * b, o[2] + e1[2] * a + e2[2] * b]; if (f(p[0], p[1], p[2]) < 0) { pts.push([a, b]); a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); } }
  return pts.length > 2 ? { P: hull(pts), w: a1 - a0, d: b1 - b0 } : { P: 0, w: 0, d: 0 }; }
const Gi = BD.GID, comp = rest.comp, trunk = comp.sdfOf([Gi.core]), full = comp.sdfOf([Gi.core, Gi.legL, Gi.legR]), legL = comp.sdfOf([Gi.legL]), armL = comp.sdfOf([Gi.armL]);
const hz = (f, y, R = 300) => slice(f, [0, y, 0], [1, 0, 0], [0, 0, 1], R);
const legHalf = (x, y, z) => (x < 0 ? 50 : legL(x, y, z));
const scan = (fn, lo, hi, step, best) => { let b = null; for (let y = lo; y <= hi; y += step) { const r = fn(y); if (!b || (best === "max" ? r.P > b.P : r.P < b.P)) b = { ...r, y }; } return b; };
const S = BD.BODY.girthScale, A = BD.ANSUR_F, rows = [];
const row = (name, v, key, where, gate = true) => { const [mu, sd] = A[key], t = mu * 10 * S, z = (v - t) / (sd * 10); rows.push({ name, v, t, sd: sd * 10, z, where, gate }); };
{
  const ch = scan((y) => hz(trunk, y), 1350, 1385, 5, "max"); row("chest (bust)", ch.P, "chest", `y ${ch.y}`); row("chest depth", ch.d, "chestDepth", `y ${ch.y}`);
  const wa = hz(trunk, 1105); row("waist (navel)", wa.P, "waist", "y 1105"); row("waist breadth", wa.w, "waistBreadth", "y 1105"); row("waist depth", wa.d, "waistDepth", "y 1105");
  const bu = scan((y) => hz(full, y), 860, 980, 10, "max"); row("buttock", bu.P, "buttock", `y ${bu.y}`); row("buttock depth", bu.d, "buttockDepth", `y ${bu.y}`);
  let hb = 0, hy = 0; for (let y = 860; y <= 1000; y += 10) { const r = hz(full, y); if (r.w > hb) { hb = r.w; hy = y; } } row("hip breadth", hb, "hipBreadth", `y ${hy}`);
  const th = scan((y) => hz(legHalf, y, 220), 780, 860, 10, "max"); row("thigh (gluteal furrow)", th.P, "thigh", `y ${th.y}`);
  row("lower thigh", hz(legHalf, 575, 200).P, "lowerThigh", "y 575");
  const ca = scan((y) => hz(legHalf, y, 200), 300, 450, 10, "max"); row("calf", ca.P, "calf", `y ${ca.y}`);
  const an = scan((y) => hz(legHalf, y, 200), 95, 160, 5, "min"); row("ankle", an.P, "ankle", `y ${an.y}`);
  const nk = scan((y) => hz(trunk, y, 150), 1560, 1600, 5, "min"); row("neck (below the larynx)", nk.P, "neck", `y ${nk.y}`);
  row("head (over the scalp, no hair)", scan((y) => hz(trunk, y, 150), 1725, 1760, 5, "max").P, "head", "", false);
  const E = Object.fromEntries(rest.m.els.map((e) => [e.id, e])), gh = C.toWorld(E.HUMERUS_L, [0, 0, 0]), el = C.toWorld(E.HUMERUS_L, AR.KEY.E), cap = C.toWorld(E.CAPITATE_L, [0, 0, 0]);
  const perp = (a, b, f, lo, hi, best) => { const w = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...w), n = w.map((v) => v / L); let e1 = [1, 0, 0]; const dd = n[0]; e1 = e1.map((v, i) => v - n[i] * dd); const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1);
    const e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]]; let bb = null;
    for (let t = lo; t <= hi + 1e-9; t += 0.05) { const r = slice(f, a.map((v, i) => v + w[i] * t), e1, e2, 120); if (!bb || (best === "max" ? r.P > bb.P : r.P < bb.P)) bb = { ...r, t }; } return bb; };
  row("upper arm (relaxed; ANSUR: flexed biceps)", perp(gh, el, armL, 0.15, 0.85, "max").P, "biceps", "");
  row("forearm (relaxed; ANSUR: flexed)", perp(el, cap, armL, 0.15, 0.85, "max").P, "forearm", "");
  row("wrist", perp(el, cap, armL, 0.8, 0.95, "min").P, "wrist", "");
  for (const r of rows) console.log(`      ${r.name.padEnd(42)} ${f0(r.v).padStart(5)} mm  target ${f0(r.t).padStart(5)} ± ${f0(r.sd).padStart(3)}  z ${r.z >= 0 ? "+" : ""}${r.z.toFixed(2)}  ${r.where}${r.gate ? "" : "  (reported only)"}`);
  const g = rows.filter((r) => r.gate), bad = g.filter((r) => Math.abs(r.z) > 1.5), mean = g.reduce((s, r) => s + Math.abs(r.z), 0) / g.length;
  check(!bad.length && mean < 0.75, `girths and trunk breadths within 1.5 SD of the scaled ANSUR II female means (${g.length} measures, mean |z| ${mean.toFixed(2)}${bad.length ? `; outside: ${bad.map((r) => r.name).join(", ")}` : ""})`);
}

// ---------- volume ----------
{
  const b = comp.box, st = 4; let V = 0;
  for (let x = b[0]; x < b[3]; x += st) for (let y = b[1]; y < b[4]; y += st) for (let z = b[2]; z < b[5]; z += st) if (comp.sdf(x + st / 2, y + st / 2, z + st / 2) < 0) V += st ** 3;
  V /= 1e6; const B = BD.BODY, mass = (V - B.gas) * B.density, err = (V - B.volume) / B.volume;
  check(Math.abs(err) <= 0.04, `volume ${f1(V)} L against ${f1(B.volume)} L for 78 kg at ${Math.round(B.fat * 100)} % fat (${err >= 0 ? "+" : ""}${(err * 100).toFixed(1)} %; ≈ ${f1(mass)} kg at Siri density ${B.density.toFixed(4)} kg/L; tolerance 4 %)`);
}

// ---------- muscles stretch and bulge ----------
{
  const P0 = BD.posePrims(def, rest.m.els), curl = bodyAt(DEMOS.find((d) => d.id === "elbow-curl").pose), P1 = curl.el.prims;
  const find = (name, side) => def.prims.findIndex((p) => BD.PART_NAMES[p.pid] === `${name} (${side})`);
  const bi = find("Biceps brachii", "left"), tri = find("Triceps brachii", "left");
  const s = (P, i) => P[i].stretch, rr = (P, i) => P[i].r[0];
  const ok = s(P1, bi) < 0.9 && rr(P1, bi) > rr(P0, bi) && s(P1, tri) > 1.02 && rr(P1, tri) < rr(P0, tri);
  check(ok, `elbow curl: biceps ${f0(100 * s(P1, bi))} % of its rest length and ${f0(100 * rr(P1, bi) / rr(P0, bi))} % as thick; triceps ${f0(100 * s(P1, tri))} % long, ${f0(100 * rr(P1, tri) / rr(P0, tri))} % as thick (constant volume)`);
}

// ---------- reset ----------
{
  const z = bodyAt(TR.ZERO()), Pr = BD.posePrims(def, sk.els);
  let e = 0; z.el.prims.forEach((p, i) => { const q = Pr[i]; const a = p.t === "E" ? p.c : p.a, b = q.t === "E" ? q.c : q.a; for (let j = 0; j < 3; j++) e = Math.max(e, Math.abs(a[j] - b[j])); if (p.t === "E") for (let j = 0; j < 3; j++) e = Math.max(e, Math.abs(p.r[j] - q.r[j])); });
  check(e === 0, `reset: the zero pose rebuilds the rest body exactly (largest change ${e} mm over ${Pr.length} shapes)`);
}

// ---------- frame ----------
{
  let worst = -1e9, name = "";
  for (const d of [{ id: "rest", pose: TR.ZERO() }, ...DEMOS]) { const b = bodyAt(d.pose).comp.box, F = R.FRAME, hw = F.W * F.mm / 2, hh = F.H * F.mm / 2, pv = F.pivot;
    const r = Math.max(Math.hypot(b[0] - pv[0], b[2] - pv[2]), Math.hypot(b[3] - pv[0], b[2] - pv[2]), Math.hypot(b[0] - pv[0], b[5] - pv[2]), Math.hypot(b[3] - pv[0], b[5] - pv[2]));
    const over = Math.max(r - hw, pv[1] - hh - b[1], b[4] - (pv[1] + hh)); if (over > worst) { worst = over; name = d.id; } }
  check(worst < 0, `frame: the body fits the ${R.FRAME.W} × ${R.FRAME.H} px frame from every side at rest and in every demonstration (closest ${f0(-worst)} mm from an edge, ${name})`);
}

// ---------- render time ----------
{
  const m = { ...rest.m, els: [rest.el], comps: [rest.comp], frameMM: [R.FRAME.W * R.FRAME.mm, R.FRAME.H * R.FRAME.mm], pivot: R.FRAME.pivot }, V = R.VIEWS.find((v) => v.id === "front");
  const view = { yaw: V.yaw, pitch: 0, mm: 2, W: R.FRAME.W * R.FRAME.mm / 2, H: R.FRAME.H * R.FRAME.mm / 2, pivot: R.FRAME.pivot, ss: 3 };
  // CPU time (wall-clock time depends on what else the machine is doing); the skeleton's time is shown for comparison only:
  // its shape caches are warm by now, and the ratio between the two varies by ± 20 % from run to run
  const cpu = (fn) => { const c0 = process.cpuUsage(), r = fn(); return [r, process.cpuUsage(c0).user / 1e6]; };
  // four bands each, interleaved, so a change in CPU speed during the run affects both alike
  const sm = { ...rest.m, frameMM: m.frameMM, pivot: m.pivot }; let dt = 0, ds = 0, n = 0;
  for (let i = 0; i < 4; i++) {
    const [gb, tb] = cpu(() => R.cast(m, view, null, [[0, i / 4, (i + 1) / 4]])); dt += tb; n += gb.idx.length;
    ds += cpu(() => R.cast(sm, view, null, sm.els.map((e, k) => [k, i / 4, (i + 1) / 4])))[1];
  }
  const g = { idx: { length: n } };
  check(g.idx.length > 0 && dt < 90, `render: front view at 2 mm/px, 3× supersampling: the body casts in ${dt.toFixed(1)} s of CPU time, limit 90 s; the skeleton ${ds.toFixed(1)} s on one thread (${g.idx.length} subsamples); the lab shares it between its workers`);
}

console.log(`\n${results.length - failed}/${results.length} checks passed in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
const ji = process.argv.indexOf("--json"); if (ji > 0) fs.writeFileSync(process.argv[ji + 1], JSON.stringify(results, null, 2));
process.exitCode = failed ? 1 : 0;
