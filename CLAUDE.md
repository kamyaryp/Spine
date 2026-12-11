# CLAUDE.md

Context for Claude Code sessions in this repository. Read `README.md` first (anatomy, rig, references, commands), then `src/` and `tools/`.

## Project

A pixel-art adult female character (183 cm, 78 kg) used to demonstrate physical exercises. It is built in stages: skeleton → body (muscle / soft tissue) → close-fitting clothing. Everything lives in one environment, the **Pixel Character Lab**: the root `index.html`, built from `src/` and `app/` with `node tools/build.js`.

No dependencies: plain Node (v24 tested). Playwright is optional, for screenshots only.

## Working rules (always follow)

- **Code only in git.** No PNGs, GIFs, zips or other generated images in the repo. Every image is rendered from code. Render output goes in `out/` (git-ignored) and is never committed.
- **Exactly three tabs:** Skeleton, Body, Clothing. No new tabs, no "single bone" mode. Keep the simplified interface: preview first, presets, then a collapsed *Adjust pose* section; *Visibility*, *Appearance* and *Technical details* stay collapsed.
- **Approved work is a baseline.** Don't silently change approved anatomy, rig behaviour, palette or pixel style. If a change is needed, propose it, explain why, and document it (README and code comments).
- **References.** Base anatomy and motion limits on credible references and cite them in code comments and the README. Height and weight alone must not set exact bone dimensions or joint ranges.
- **Rig.** Every bone is rigid with a stable ID. Joints use reference-based limits. Reset must restore neutral exactly (zero pose returns the rest skeleton).
- **After each stage:** run the checks, rebuild `index.html`, summarise what was added and what is approximate, then **stop for review**. Don't start the next anatomy stage without instructions.
- **Git:** commit and push only when asked. Short messages that name the stage, e.g. `Pelvis, SI joints, symphysis, hyoid`. Default branch: `main`.

## Fixed conventions

- Units: millimetres. x = subject's left, y = up (floor = 0), z = anterior.
- Frame: 2000 × 2400 px at 1 mm/px, pivot (0, 1150, −25) (full figure: floor to overhead reach, arms out). Same scale in every view. Until the arm stage it was 1040 × 1040 px, pivot (0, 1302, −25); old renders are pixel-identical inside the larger frame.
- Views: Front, ¾, Side, Back, ¾ back (with a Right / Left switch). Transparent backgrounds, crisp pixels.

## Pixel style

SDF bones, orthographic ray casting, light from the top left, hard tones, 1 px outline, contour lines at depth jumps > 3 mm, rim light.

| | outline | line | shade | mid | light | highlight |
|---|---|---|---|---|---|---|
| Bone | `#2b211b` | `#5c4a3b` | `#8e7860` | `#bca98a` | `#e0d4b8` | `#faf4e3` |
| Disc / cartilage | (bone) | `#4b5157` | `#7b878a` | `#a7b2b0` | `#cdd6d1` | `#eef3ee` |

## Status

- **Approved:** spine (C1–L5, sacrum, coccyx, 23 discs) and spinal rig; rib cage, costal cartilages, sternum, clavicles; body feet (ankle down, fitted to the owner's Blender model).
- **Delivered, awaiting review:**
  - Scapulae (`src/shoulder-core.js`).
  - Pelvis stage (`src/pelvis-core.js`): both hip bones, sacroiliac joints, pubic symphysis, hyoid.
  - In `src/thorax-rig.js`: pelvis root and pelvic-joint rig, pelvic tilt demos, attachment frames for future femurs (`HIP_L` / `HIP_R`) and skull (`HEAD`).
  - Upper limbs (`src/arm-core.js`, 32 bones per side), the arm and hand rig and demos in `src/thorax-rig.js`, Arms / Hands controls in the lab, grip frames `HAND_L` / `HAND_R`, and the full-figure frame.
  - Lower limbs (`src/leg-core.js`, 32 bones per side: femur, patella, tibia, fibula, the 26 foot bones (7 tarsals, 5 metatarsals, 14 phalanges) and 2 hallux sesamoids), the leg and foot rig and demos in `src/thorax-rig.js`, Legs / Feet controls in the lab, sole frames `FOOT_L` / `FOOT_R`. Legs hang from the pelvis; feet are on the floor only at rest (floor contact is a later stage).
  - Skull (`src/head-core.js`): `CRANIUM` (21 fused bones as named regions, sutures drawn), `MANDIBLE`, `TEETH_UPPER` / `TEETH_LOWER` (32 teeth, FDI names); atlanto-occipital nod and tilt on C1, temporomandibular opening, protrusion and side shift with tooth guidance; Head and neck controls (the Neck region renamed), six head and jaw demos, a skull layer. The hyoid now moves halfway between C3 and the cranium.
  - Body (`src/body-core.js`): one skin surface on the rig, 345 shapes on 134 bones (trunk loft of 11 sections, rigid ellipsoids, 97 stretching muscles with constant volume, round cones), 220 hover parts in 8 regions, blend groups trunk ← shoulders ← arms ← fingers and trunk ← legs ← toes, symmetric pair blending. Build 183 cm, 78 kg, ≈ 27 % fat: ANSUR II female girths scaled ×1.012, volume 75.6 L against 76.5 L (Siri). The outline was reshaped to the owner's reference renders (curvy, smooth): waist −1.3 SD, buttock +0.5, hip breadth +0.6. Body tab wired (skin palette, colour by part or region, Body technical details). Skin palette is a proposal.
- **Not started:** floor contact, clothing.

### Open review points

- Scapular internal rotation at rest is only ≈ 6° (references 26–41°), because of the approved clavicle retraction and rib cage.
- Obturator foramen is a little narrow (58 × 29 mm).
- Sacroiliac contact is ≈ 11 cm² per side, limited by the approved sacrum.
- The SI rotation axis is fixed.
- The hyoid moves halfway between C3 and the cranium (no soft tissue yet); before the head stage it followed C3 alone.
- Raised-arm girdle mode (`ARM_GIRDLE` in `src/thorax-rig.js`, approved): with the arm raised the clavicle retraction is solved and may use the full referenced retraction and posterior rotation. The scapula still turns up only ≈ 22–24° (in vivo 45–50°); more would lift the medial border off the ribs.
- Abduction is capped at 110° (`ARM.abductionCap`): beyond it the greater tubercle meets the acromion. External-rotation coupling was tested and did not help.
- Root cause, unresolved: placing the scapula at the standing-CT rest angles (IR ≈ 29°, Yoshida 2022) on the approved clavicle puts its medial border 35–46 mm off the ribs. Clavicle retraction alone can't fix it (tested 0–35°). Needs 3D landmark reference data before changing the clavicle, scapula or rib cage.
- Wrist is one joint about the capitate head; thumb CMC is a ball joint; fingertip height with the hand open is 39.7 % of stature (reference 37.7 %).
- Hip external rotation is capped at ≈ 12° with the hip straight (`LEG.erCap`): the femoral neck meets the approved pelvis at the inferoposterior acetabular margin (bone ≈ 50° from the acetabular axis, where the notch is open in vivo). Flexion or abduction frees it.
- Hip adduction of the straight leg is capped at 5° (`LEG.addCap`, the other leg); it crosses in front from ≈ 45° of flexion.
- Arms follow the chest (approved), so a trunk side bend or twist swings the hanging arm into the thigh. Decided: in the demos Side bend left / right that arm moves out 20° and in Twist left / right 10° (`ARM_OUT` in `demoPoses`, `src/thorax-rig.js`); the spinal poses are unchanged. Leg to the side moves the left arm out 15°.
- Knee is a fixed hinge (no screw-home or roll-back); patella turns ≈ 1 : 1 with the knee (in vivo ≈ 0.7); ankle and subtalar axes are fixed; the midfoot is rigid. Hip height is the approved 52 % of stature; the knee axis is at 27.9 %.
- Body: feet (ankle down) fitted to the owner's Blender model, shape only, scaled to our approved foot length (×1.16 / ×1.13), mean gap 1.8 mm; toe gaps a little deep. Blobs, not fibres; trunk muscles mostly under the loft; no skin sliding or compression (a raised thigh passes into the belly); shoulder-blade bumps on the upper back with the arms raised; neck girth +1.3 SD; no hair (head girth −1.5 SD); face is a neutral mannequin; a body frame costs ≈ 1.5–1.8 × a skeleton frame. Possible next step if wanted: a short hair cap like the reference (needs a hair palette).
- Element count is 240 of the renderer's 254 (8-bit object index); further bones need wider buffers.
- Head: vertex + 6 mm scalp is 1815 mm, 15 mm under the stature (approved atlas height + referenced cranium). Basion–dens interval 7.6 mm at rest but 4.9–12.5 mm through the nod (the nod axis is the approved atlas facets' curvature centre). Face slightly broad (bizygomatic 130, bigonial 102, ramus 61 mm; female means 124, 93, 55). No TMJ disc; straight 38° condylar path; one hinge axis. The cranium's bones are labelled regions, not separate shapes. The skull adds ≈ 20 % render time.

## Commands

| Command | Purpose |
|---|---|
| `node tools/build.js` | rebuild `index.html` from `src/` and `app/` |
| `node tools/thorax-check.js` | rib cage, cartilages, sternum, clavicles (17 checks) |
| `node tools/shoulder-check.js` | scapulae and shoulder girdle (12 checks) |
| `node tools/pelvis-check.js` | hip bones, SI joints, symphysis, hyoid, pelvic rig (30 checks) |
| `node tools/arm-check.js` | arms and hands: proportions, joint spaces, intersections, limits, rhythm, reset (17 checks, ≈ 1–2 min) |
| `node tools/head-check.js` | skull, jaw and teeth: inventory, craniometrics, landmarks, head height, AO joint space and BDI, TMJ, occlusion and rest gap, jaw ranges and guidance, intersections in 54 poses, symmetry, limits, reset (21 checks, ≈ 2 min) |
| `node tools/leg-check.js` | legs and feet: proportions, floor contact, joint spaces, intersections (limb, pelvis, other leg, arms), limits and caps, reset (20 checks, ≈ 30 s) |
| `node tools/validate.js out` | spine validation (34 checks); report goes to `out/validation.md` |
| `node tools/rig-report.js out/rig --report` | spinal limits, demonstrations, neutral restoration |

| `node tools/body-check.js` | body: inventory, stretching shapes, symmetry, bones inside the skin at rest and in 37 demos, floor, ANSUR girths, volume, muscle bulge, reset, frame, render time (12 checks, ≈ 3 min) |

All nine checks must pass. Note: `validate.js` without a directory argument writes `validation.md` into the repo root; always pass `out`.

## Code map

| Path | Contents |
|---|---|
| `src/spine-core.js` | spine anatomy data, assembly and shapes |
| `src/spine-rom.js` | motion limits, distribution, coupling, references |
| `src/spine-rig.js` | spinal rig: pose → segment angles → vertebrae and discs |
| `src/thorax-core.js` | ribs, costal cartilages, sternum, clavicles |
| `src/shoulder-core.js` | scapulae |
| `src/pelvis-core.js` | hip bones, SI joints, pubic symphysis, hyoid |
| `src/arm-core.js` | humerus, radius, ulna, carpals, metacarpals, phalanges, sesamoids; arm and hand kinematics |
| `src/leg-core.js` | femur, patella, tibia, fibula, tarsals, metatarsals, toe phalanges, hallux sesamoids; leg and foot kinematics, clearance caps |
| `src/head-core.js` | cranium (bone regions, sutures), mandible, 32 teeth; head and jaw kinematics, tooth guidance |
| `src/body-core.js` | body: trunk loft, muscles, fat pads, face; binding to bones, blend groups, ANSUR and volume references |
| `src/thorax-rig.js` | full skeleton rig: rib cage, shoulder girdle, pelvis root and joints, arms, legs, head and jaw, hyoid suspension, attachment frames, demos |
| `src/spine-render.js` | ray caster and pixel-art pass |
| `src/measure.js` | landmark measurements |
| `app/shell.html`, `app/app.js` | the lab page and interface |

## Links

- GitHub: `kamyaryp/Spine` (https://github.com/kamyaryp/Spine).
- Published lab: a private claude.ai artifact that the owner updates from the Claude app, not from here.
