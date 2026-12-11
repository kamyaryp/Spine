# Spine

A pixel-art character for demonstrating physical exercises, built stage by stage in **one environment**:
the approved vertebra grew into the spinal column and now into the skeleton; the body and close-fitting clothing follow.
Everything is a view onto the same anatomical model and the same pixel-art renderer, so the style, scale,
camera angles and joint positions stay consistent from stage to stage.

**Open `index.html`** (or the GitHub Pages site) — the Pixel Character Lab.

The lab has exactly three tabs:

| Tab | Status | What it shows |
|---|---|---|
| **Skeleton** | spine, rig, rib cage, clavicles approved; scapulae, pelvis, hyoid, upper and lower limbs and skull awaiting review | the trunk skeleton (C1–C7, T1–T12, L1–L5, sacrum, coccyx, 23 discs, 12 rib pairs with their costal cartilages, sternum, both clavicles, both scapulae, both hip bones with the sacroiliac joints and pubic symphysis, the hyoid) both upper limbs (humerus, radius, ulna, carpus, metacarpals, phalanges, thumb sesamoids), both lower limbs (femur, patella, tibia, fibula, tarsus, metatarsals, phalanges, hallux sesamoids) and the skull (cranium, mandible, 32 teeth). Floor contact and clothing are not built yet |
| **Body** | delivered, awaiting review | one smooth skin surface on the rigged skeleton: a trunk loft with waist, hips and seat, major muscles that stretch, shorten and bulge with the joints, fat pads, a neutral face (closed eyes and mouth), no hair; 78 kg at ≈ 27 % fat (see *Body*) |
| **Clothing** | not started | close-fitting garments following the body |

The Skeleton tab is built around one workflow: view the character → choose an angle → pick or adjust a movement → play it → export.

- **Preview first.** The preview takes most of the window. Above it: Front, ¾, Side, Back and ¾ back, a Right / Left switch for the side of the body facing the camera, a small top-down compass, and zoom (Fit, −, +). Fit always fits the whole frame, below 1× when needed (crisp whole-number zoom from 1× up). Below it: Play / Pause (Space) and Reset pose.
- **Movement.** Presets first (spinal, shoulder, two controlled pelvic tilts, arm, hand, leg, foot, head and jaw movements). *Adjust pose* (collapsed) has nine regions — Head and neck, Upper back, Lower back, Shoulders, Pelvis, Arms, Hands, Legs and Feet — each with plain controls (Bend forward / back, Bend sideways, Twist, and for the head Nod, Tilt, Open the mouth, Jaw forward, Jaw to the side; Raise / lower, Forward / back, Shoulder blade rotation; Tilt, Hip hike, Turn; Raise forward / back, Raise sideways, Turn the upper arm, Bend the elbow, Turn the forearm; Bend the wrist, Tilt the wrist, Fingers, Spread the fingers, Thumb) and the value beside each. Both shoulders, both arms and both hands move together unless unlinked. The pelvis has a small *Advanced: pelvic joints* subsection (sacroiliac nutation, hip bone counter-rotation).
- **Visibility** (collapsed): spine, rib cage, shoulder girdle, pelvis, hyoid, arms and hands, legs and feet, skull, jaw and teeth, anatomical labels, centre guides, diagnostic colouring. Labels and guides start off.
- **Appearance** (collapsed): palette presets and custom colours, background, pixel detail (mm per pixel, independent of zoom), lighting, pixel rules, style JSON, and *Reset appearance*, which resets only these.
- **Technical details** (collapsed): range-of-motion envelopes, rib-cage response, shoulder girdle, pelvis (pose, joint spaces, hip joint centres), arms (elevation, glenohumeral share, elbow, forearm, wrist, finger joints), legs (hip, knee and patella, ankle, subtalar, big toe), head and jaw (nod, tilt, mouth opening, jaw position, hinge, condyle glide, guidance), segment angles, how movement works.
- **Export:** *Artwork PNG* is the clean sprite (transparent, palette colours, 1 px per pixel, no labels, guides or diagnostic colours). *Preview PNG* is exactly what the preview shows, at 2×.
- **Narrow screens:** the preview comes first and stays pinned while the settings scroll below it.

The repository is code only: every image is generated.

## Subject and anatomy

- Adult female, 183 cm, 78 kg, neutral standing. Character space: millimetres, x = left, y = up (floor = 0), z = forward.
- Vertebral dimensions from adult reference data (Panjabi et al.) scaled to stature, with a female transverse factor; weight does not thicken bones.
- Regional characteristics: atlas and axis with dens; cervical uncinate processes, articular pillars, foramina transversaria, bifid spinous processes, C7 vertebra prominens; thoracic heart-shaped bodies, coronal facets, long sloping spinous processes; lumbar bodies and processes from the approved study; sacrum with alae, foramina, median crest and hiatus; four-segment coccyx.
- Posture: sacral slope 41°, lumbar lordosis ≈ 57°, thoracic kyphosis T4–T12 ≈ 36°, cervical lordosis ≈ 18°, C7 plumb line 20 mm in front of S1. Body and disc heights are calibrated to whole-figure landmarks (hip, iliac crest at L4–L5, cervicale at C7, room for the skull).
- Rig: each element has a stable ID (`C1` … `L5`, `S`, `Co`, `D_C2_C3` … `D_L5_S1`) and a local frame (origin at the body centre, y along the body axis). The sacrum is the root; 24 motion segments carry pivots and ranges of motion. Discs deform between their end plates.

## Spinal rig

The approved neutral column is the rest pose; posing never edits the anatomy, it only produces new transforms for the same shapes.

- **Controls:** flexion/extension, left/right bending and left/right rotation for the cervical (C1–T1), thoracic (T1–L1) and lumbar (L1–S1) regions, plus a whole-sacrum root control (pelvic tilt, obliquity, rotation about the hip axis) that is off by default so the sacrum stays fixed.
- **Distribution:** each regional angle is spread over its motion segments in proportion to their measured share; no joint ever takes a region's range. C1–C2 is handled separately (rotation about the dens; bending about the loaded lateral mass).
- **Limits:** active, physiological, in vivo ranges from neutral to one side (`src/spine-rom.js`, with sources and approximations per segment). Controls reach 85 % of the mean; combined motions share one ellipsoidal envelope so all axes cannot peak together; every segment is capped.
- **Coupling:** cervical bending ↔ same-side rotation (opposite at C1–C2), thoracic bending → same-side rotation, lumbar rotation → opposite bending (same side at L5–S1), as reported in vivo.
- **Articulation:** rigid vertebrae rotate about anatomically placed centres (within the caudal body in the neck, disc centre in the thorax, posterior half of the disc in the lumbar spine). Discs stay attached: each end plate follows its own vertebra and the disc deforms between them.
- **Neutral:** zero input returns the rest model itself; the rig is stateless, so there is no drift.
- **Views:** one pose drives all eight views at the same scale. The frame is 2000 × 2400 px at 1 mm/px (pivot (0, 1150, −25)) since the arm stage; it was 1040 × 1040 px (pivot (0, 1302, −25)) before. Existing renders are pixel-identical inside the old area, only placed on the larger canvas (checked for spine and girdle in front and side views).

| Command | Output |
|---|---|
| `node tools/rig-report.js out/rig --render 0/1` | every demonstration pose in all eight views |
| `node tools/rig-report.js out/rig --report` | limits table and checks: limits, distribution, discs, contacts, view consistency, neutral restoration |
| `node tools/rig-frames.js out/rig` | eased playback frames for each demonstration |

## Rib cage and clavicles

Built onto the approved spine without changing it (spine-only renders are pixel-identical to the approved ones).

- **Ribs:** 12 pairs, IDs `RIB1_L` … `RIB12_R` (L = subject's left). True ribs 1–7 reach the sternum through their own cartilage; false ribs 8–10 join the cartilage above; floating ribs 11–12 end in free cartilaginous tips. Each rib is a swept section along an anatomical centreline: head, neck, tubercle, angle, shaft, costochondral end; rib 1 is short, broad and flat with its faces up and down.
- **Attachments:** heads of ribs 2–9 sit in the notch formed by the demifacets of two vertebrae and their disc (rib *n* on T*n*−1 and T*n*); ribs 1, 10, 11, 12 on a single body. Tubercles of ribs 1–10 rest on the front of their transverse-process tips; 11–12 have no costotransverse joint. Joint spaces are 0–1 mm (articular cartilage).
- **Costal cartilages:** `CC1_L` … `CC12_R`, drawn with the disc (cartilage) ramp. 1–7 insert into the sternum (rib 1 on the manubrium, rib 2 at the sternal angle, 3–7 along the body, 7 at the xiphisternal joint); 8–10 join the cartilage above and form the costal margin (infrasternal angle ≈ 75°, lowest point at L2).
- **Sternum:** `STERNUM`, one rigid bone (manubrium, body, xiphoid; the manubriosternal joint is a symphysis). Female CT means scaled to 183 cm: manubrium 50 mm, body 95 mm, xiphoid 28 mm. Jugular notch at the T2–T3 disc (female: T3), sternal angle at T4–T5, xiphisternal joint at T8–T9.
- **Clavicles:** `CLAV_L`, `CLAV_R`, S-shaped (medial two-thirds convex forward, lateral third concave), 156 mm centreline / 152 mm end to end (female CT 151 ± 8 mm, scaled), bulky sternal end, flattened acromial end. Rest orientation ≈ 20° retracted and 6° elevated. Each sits in the clavicular notch of the manubrium with a 2 mm joint space and clears the first rib; neither touches the spine.
- **Proportions (outer):** rib-cage width 130 mm at rib 1, 224 mm at rib 4, 274 mm at rib 9 (widest); depth 181 mm at rib 8; sternum to T8 122 mm inside; acromial ends 344 mm apart. No scapulae or arms yet.

## Thorax rig

`src/thorax-rig.js` sits on top of the spinal rig, which is used unchanged (same IDs, controls, demonstrations and limits).

- **Hierarchy:** vertebra T*n* → rib *n* (costovertebral and costotransverse joints) → costal cartilage → sternum; sternum → clavicle L / R (sternoclavicular joint).
- **Ribs** move rigidly with their vertebra and may also turn about their costovertebral axis (head → tubercle, the axis of pump- and bucket-handle motion), at most ±10°. **Cartilages** are flexible but keep their rest length: for each pose they are rebuilt between the moved ends and bend instead of stretching. **The sternum** takes the place where the true-rib cartilages are disturbed least (least squares on cartilage length and shape; rib 1's synchondrosis and rib 2 are weighted stiffer). Floating ribs keep their place relative to the rib above (intercostal tissue).
- **Clavicles** follow the sternum and have their own controls per side: elevation / depression, protraction / retraction, posterior rotation about the long axis, about a pivot on the joint surface. Limits are 85 % of the sternoclavicular ranges (Neumann: 45° elevation, 10° depression, 17.5° protraction, 22.5° retraction, 27.5° posterior rotation; Ludewig et al. 2009 for the rest position and functional motion); combined motions share one envelope per side. Zero is the rest position; the controls are ready for the shoulder girdle.
- **Neutral:** zero spine and clavicle input returns the rest skeleton itself (stateless, no drift).

**Thoracic constraints with the rib cage — review, no change made.** The approved thoracic limits come from in vivo
studies of people with an intact rib cage, so they already include its stiffening (in vitro, removing the rib cage
more than doubles thoracic axial rotation; Wilke et al. 2017). The check below confirms the rib cage can follow every
approved demonstration: ribs turn at most 6° at their costovertebral joints, cartilage ends move within 97–103 % of
their rest distance while the cartilages keep their length (≤ 0.8 %), no bones intersect, and no joint opens by more
than 0.3 mm. The thoracic limits in `src/spine-rom.js` are therefore unchanged. Additions: `SETTINGS.ribcage`
(costovertebral limit, cartilage tolerance) and `SC` (clavicle ranges) in the same file.

| Command | Output |
|---|---|
| `node tools/thorax-check.js [--json out.json]` | rib count and types, attachments, symmetry, proportions, and behaviour in every demonstration and clavicle extreme |
| `node tools/skel-views.js out 3` | the rest skeleton in eight views plus top |
| `node tools/skel-demos.js out/skel 0/1` | every demonstration (spine and clavicles) in four views; `--frames` for playback in-betweens |

## Shoulder girdle: scapulae

Added on top of the approved spine, rib cage, sternum and clavicles; none of their shapes change.

- **Scapulae:** `SCAP_L`, `SCAP_R`, mirror images, each with body (blade), spine, acromion, coracoid process, glenoid cavity, medial, lateral and superior borders, superior and inferior angles. The costal (anterior) surface carries the subscapular fossa; the dorsal surface the supraspinous and infraspinous fossae (hover names them). Female references scaled to 183 cm: superior to inferior angle 148 mm (female mean 140.6), width to the glenoid 103 mm, spine to the acromion tip 132 mm (128–134), glenoid 36 × 27 mm (female 34.8 × 26.2), inclination 12°.
- **Placement:** each acromion meets the end of its approved clavicle at the acromioclavicular joint (≈ 1.5 mm joint space). The medial border rests on the rib cage at a 10 mm soft-tissue distance (serratus anterior, subscapularis). Superior angle at T2, root of the spine at T4, inferior angle at the T8 body (T7 spinous process), as palpation references give.
- **Orientation, and one point for review:** with the approved clavicle (20° retraction) and rib cage, the solved resting scapula is ≈ 10° anteriorly tilted and ≈ 2° upwardly rotated (references: ≈ 10° and a few degrees), but only ≈ 6° internally rotated measured from the spine root to the acromial angle (references: ≈ 26–41°). The glenoid faces ≈ 16° forward of lateral and 10° upward. The medial border sits 90–104 mm from the midline; the two trigona spinae are 180 mm apart (young adult women: 172 ± 19 mm, Lennie test). Standing CT gives ≈ 29° internal rotation in women (median; middle half 25–34°; Yoshida et al. 2022, J Orthop Surg Res 17:239). Tested at the arm stage: changing the clavicle's rest retraction (0–35°) does not raise the internal rotation above ≈ 17°, and placing this scapula at the standing-CT angles on the approved clavicle would put its medial border 35–46 mm off the ribs with the trigona 242 mm apart. The mismatch lies between the AC joint position (approved clavicle) and the scapula's AC-to-spine-root distance; no reference found yet settles which to change (3D landmark data of the sternal notch, spine, AC joint and scapular angles in standing adults would).
- **Rig:** scapula = clavicle (sternoclavicular joint) → acromioclavicular joint (3 rotations) → scapula, gliding on the rib cage. The gliding surface is the outer surface of the same-side ribs 1–10 blended into one sheet; it moves with the ribs in every spinal pose. Controls per side: **raise / lower** and **forward / back** (clavicle at the sternoclavicular joint, 85 % of the approved ranges) and **shoulder blade rotation** (scapular upward / downward rotation). The clavicle's axial rotation, extra clavicle elevation for upward rotation, and the AC rotations (tilt, internal / external rotation) are solved each pose so that the trigonum spinae and inferior angle keep their rest distance to the ribs, the rest of the costal surface stays ≥ 5 mm off the ribs, the AC joint space stays 0.5–3 mm, and joints turn as little as possible. Large inputs are approached in steps from rest; the right side is solved as the mirror of the left, so symmetric inputs give exactly mirrored shoulders.
- **Limits:** upward rotation without arms: 26° (cadaveric isolated shrug, JSES Int 2023), controls 85 % (22°); the 43–50° reached with full arm elevation (Ludewig 2010, McClure 2001) is the raised-arm limit (85 %, see *Arms and hands*). Downward rotation 10° and the AC range 25° are approximations, marked in `src/spine-rom.js`. No scapulohumeral rhythm is imposed. Combined shoulder inputs share one envelope per side.
- **Change to clavicle behaviour:** the clavicle's axial (posterior) rotation is now solved by the girdle instead of being a separate control; the clavicle's shape, rest position, elevation and protraction controls and limits are unchanged.

| Command | Output |
|---|---|
| `node tools/shoulder-check.js [--json out.json]` | scapula IDs, AC connection, rib-cage clearance, gliding contact, symmetry, proportions, limits, neutral restoration, in every spinal and shoulder demonstration and in combined poses |

## Pelvis and hyoid

Added around the approved sacrum and coccyx (unchanged) and the approved hip axis and posture (pelvic incidence ≈ 53°, sacral slope 41°, pelvic tilt 12°).

- **Hip bones:** `HIP_L`, `HIP_R`, mirror images, each the fused ilium, ischium and pubis: iliac crest with tubercle, ASIS and AIIS, iliac fossa, gluteal surface, auricular surface and iliac tuberosity, PSIS and PIIS, greater sciatic notch, arcuate line (pelvic brim), acetabulum (lunate surface, fossa, notch, rim), superior and inferior pubic rami, pubic body and tubercle, obturator foramen (open), ischial body, spine, tuberosity and ramus. Hover names each region. The local frame of each bone has its origin at the acetabulum centre, the future hip joint.
- **Measured on the built surfaces** (`tools/pelvis-check.js`; female references, scaled for 183 cm where stature matters): inlet transverse 129 mm (127–135), obstetric conjugate 118 mm (115–127), interspinous 108 mm (107–110), intertuberous 111 mm (111–118), subpubic angle 85° (85–95), symphysis height 42 mm, interpubic gap 4.4 mm (4–5), inter-ASIS 242 mm, intercristal 278 mm, crest summit at the L4–L5 interspace, hip bone height 226 mm (≈ 200 at 163 cm), hip joint centres 176 mm apart (Bell et al. 1990 regression), socket Ø 49 mm, acetabulum inclination 44° and anteversion 17°.
- **Joints:** the sacroiliac joints are a 2.5 mm joint space whose iliac side is carved from the sacrum's own surface, so the auricular surfaces stay congruent; the cartilage layer (`SIJ_L`, `SIJ_R`) sits between them. The pubic symphysis is a fibrocartilaginous disc (`PUBIC_SYMPHYSIS`) between flat symphyseal surfaces. Both joint elements use the disc / cartilage palette and sit halfway between the bones they join.
- **Rig:** the pelvis is the root. *Tilt*, *Hip hike* and *Turn* (pose.root, ±15°, ±10°, ±10°) rotate both hip bones and the sacrum together about the hip axis — one transform, applied once; the spine's own angles ride on top, so pelvic movement is never applied twice. Separate, much smaller relative movement at the pelvic joints: sacroiliac **nutation / counternutation** (sacrum, with the spine, against both hip bones about the transverse SI axis, ±2°; Sturesson 1989/2000) and **counter-rotation** of the hip bones (±0.5° each, single-leg-stance values; the symphysis shears ≤ 1.5 mm, Walheim & Selvik 1984). Inputs beyond these are clamped. Zero input returns the rest skeleton itself.
- **Demonstrations:** *Pelvic tilt forward* and *Pelvic tilt back*: the pelvis tilts 10° and the lumbar spine compensates by the same angle, so T12 and everything above stay upright (exact).
- **Attachment frames** (in every posed model and in `export-rig.js`): acetabulum centre and axis of each hip bone (now carrying the femurs), glenoid centre and normal of each scapula (now carrying the humeri), atlas top (future skull), and a grip frame on each hand.
- **Hyoid:** `HYOID`, U-shaped body with greater and lesser horns, at the level of C3 (the most common level in women), body ≈ 37 mm in front of C3. It has no bony joint; since the head stage it moves halfway between C3 and the cranium (see *Head*).
- **Approximations for review:** obturator foramen 58 × 29 mm (a little narrow); sacroiliac contact ≈ 11 cm² per side, limited by the approved sacrum's lateral surface (adult auricular surfaces ≈ 12–18 cm²); the pelvic-joint axis is a fixed transverse axis (real SI motion is helical and small); the hyoid's position will be revisited with the mandible and neck.

| Command | Output |
|---|---|
| `node tools/pelvis-check.js [--json out.json]` | inventory of the trunk skeleton, hip-bone proportions, joint spaces, clearances, hyoid level, rig behaviour (root applied once, pelvic-joint limits, every demonstration, pelvic tilts, attachment frames, exact reset) |

## Arms and hands

Added on the scapulae without changing the approved spine, rib cage, sternum, clavicles, or the scapulae and pelvis under review.

- **Bones** (32 per side, `_L` / `_R`, mirror images): `HUMERUS`; `ULNA`, `RADIUS`; carpals `SCAPHOID`, `LUNATE`, `TRIQUETRUM`, `PISIFORM`, `TRAPEZIUM`, `TRAPEZOID`, `CAPITATE`, `HAMATE`; metacarpals `MC1` … `MC5`; phalanges `PP1` … `PP5`, `MP2` … `MP5`, `DP1` … `DP5`; thumb sesamoids `SES_R`, `SES_U`. Hover names 37 parts: humeral head, tubercles and intertubercular groove, deltoid tuberosity, capitulum, trochlea, epicondyles, olecranon and coronoid fossae; olecranon, coronoid process, trochlear and radial notches, ulnar head and styloid; radial head, neck and tuberosity, distal radius and styloid; each carpal; base, shaft and head of metacarpals and phalanges, distal tufts, sesamoids.
- **Measured** (`tools/arm-check.js`; adult female, scaled to 183 cm): humerus 347 mm (19.0 % of stature; female mean ≈ 18.8 %), ulna 269 (14.7 %; 14.8 %), radius 246 (13.4 %; 13.5 %), hand 196 (10.7 %; 10.7 %), arm span 1.03 × stature. Humeral head Ø 44 mm, neck–shaft angle 135°, retroversion 25°, carrying angle 13° (female 13–16°). Relaxed standing: elbow at 63.4 % of stature (Drillis & Contini 63.0 %), wrist 49.7 % (48.5 %).
- **Joints:** every joint turns about the centre of its articular surfaces, and the opposing surface is carved from the same centre, so joint spaces stay constant through the range: glenohumeral (head sphere, 1 mm from the glenoid), humeroulnar (trochlea about the flexion axis), humeroradial (capitulum), proximal and distal radioulnar (radial head – ulnar head axis), wrist (head of the capitate, Youm et al. 1978), MCP (metacarpal head), PIP, DIP and IP (condylar spools), thumb CMC. Intercarpal, carpometacarpal and intermetacarpal joint spaces (1 mm) are carved along the surface where neighbouring bones are equally deep. The humeral fossae take the ulna's own olecranon in full extension and coronoid in full flexion; the ulna's shaft lies behind the forearm axis and is hollowed where the radial tuberosity passes, so the radius crosses in front of it in pronation.
- **Rest pose (Reset):** relaxed standing: arm hanging with 32° humeral internal rotation, elbow 12° flexed, forearm in mid-position (palm toward the thigh), wrist 4° flexed and 6° ulnar, fingers in the resting cascade (flexion increasing from index to little finger, PIP most, DIP least), thumb beside the index finger.
- **Rig:** scapula → humerus (GH) → ulna (elbow) → radius (forearm rotation) → carpus (wrist) → metacarpals → phalanges; thumb CMC → MC1 → PP1 (with the sesamoids) → DP1. Arm controls are humerothoracic (relative to the chest), so the arm moves with the trunk; the humeral head stays on the glenoid as the scapula moves. Controls per side are changes from relaxed standing: shoulder flexion / extension, abduction / adduction, internal / external rotation (one shared envelope), elbow flexion, forearm pronation / supination, wrist flexion / extension and radial / ulnar deviation (one envelope), fingers (open ↔ rest ↔ fist), spread (together ↔ apart) and thumb (out ↔ across the palm). Fingers and thumb blend between three hand shapes with every MCP, PIP, DIP, CMC and thumb joint inside its range; ring and little metacarpals cup in a fist. Limits are 85 % of mean active ranges (AAOS 1965, Soucie et al. 2011; Hume et al. 1990 for the fingers; Cooney et al. 1981 for the thumb CMC). Zero input returns the rest skeleton itself.
- **Scapulohumeral rhythm (raised-arm girdle mode):** humeral elevation adds scapular upward rotation (≈ 0.29° per degree, Inman 1944, Ludewig 2009, up to 85 % of the 45° with-arm range) and clavicle elevation (0.08° per degree) and retraction (0.12° per degree) to the girdle's own controls. With the arm raised the girdle solver also solves the clavicle's retraction, and the clavicle may use its full referenced retraction (22.5°) and posterior rotation (27.5°), as in vivo during elevation (Ludewig 2009: ≈ 15–20° and ≈ 30°); clavicle elevation stays near the rhythm, the AC range stays 25°, and the medial border keeps gliding on the ribs (within 1.6 mm of its rest distance in every pose). The scapula turns up ≈ 21.5° with the arms forward and ≈ 23.5° overhead; the glenohumeral joint takes the rest (≈ 126° overhead; in vivo ≈ 120°). Girdle-only inputs behave exactly as before.
- **Demonstrations:** *Arms forward*, *Arms to the sides*, *Arms overhead*, *Elbow curl*, *Palms up*, *Fist*, *Open hand*, *Grip*.
- **Changes to existing behaviour:** the girdle solver now also receives the arm's rhythm and, with the arm raised, solves clavicle retraction within the full referenced sternoclavicular ranges (approved for the arm stage; girdle-only inputs behave exactly as before; all shoulder checks pass, the clavicle-limit check now tests raised-arm poses against the full ranges); the shoulder attachment frames name the humeri; the frame is larger (see *Spinal rig*). The pixel pass works on the area around the bones only (identical output, faster on the larger frame).
- **Approximations and open points for review:**
  - Scapular upward rotation with the arm raised reaches ≈ 22–24° (in vivo 45–50° overhead). More would lift the medial border off the ribs (tested: 31–38° only with 17–19 mm of winging), because the resting scapula's internal rotation is low (≈ 6°, see *Shoulder girdle*). The clavicle reaches its full retraction by ≈ 90° of elevation.
  - The greater tubercle therefore meets the acromion beyond ≈ 110° of abduction, and the abduction control stops there (`ARM.abductionCap`, was 95°); raising the arm forward (flexion) still reaches 153°. Coupling abduction with humeral external rotation was tested and made the clearance worse at this upward rotation, so it was not added.
  - The wrist moves as one unit about the capitate head (radiocarpal and midcarpal shares not modelled); the thumb CMC saddle is treated as a ball joint with three limited rotations.
  - Fingertip height with the hand hanging open is 39.7 % of stature (Drillis & Contini 37.7 %, about one SD high): the 13° carrying angle angles the forearm outward.
  - Carpals are smooth blended ellipsoids with carved joint surfaces, not CT-accurate shapes; only the two thumb sesamoids are built.
- **References:** Trotter & Gleser 1952 (long bones and stature); Drillis & Contini 1966, Winter 2009 (segment lengths); Buryanov & Kotiuk 2010 (hand proportions); Standring, *Gray's Anatomy* 42e; Youm et al. 1978 (wrist centre); AAOS 1965, Greene & Heckman 1994, Soucie et al. 2011 (joint ranges); Hume et al. 1990 (finger motion); Cooney et al. 1981 (thumb CMC); Inman, Saunders & Abbott 1944, McClure et al. 2001, Ludewig et al. 2009 (scapulohumeral rhythm); Lee & Jung 2015, El-Shennawy et al. 2001 (resting hand, CMC IV–V). Also listed in `src/arm-core.js`.

| Command | Output |
|---|---|
| `node tools/arm-check.js [--json out.json]` | inventory and IDs, proportions, rest placement, joint spaces, no intersections within the limb or with the trunk at rest, in every demonstration and at 16 range ends, symmetry, limits, rhythm, joint centres, attachment frames, frame fit, exact reset |

## Legs and feet

Added on the hip bones without changing the approved spine, rib cage, shoulder girdle or arms, or the pelvis under review.

- **Bones** (32 per side, `_L` / `_R`, mirror images): `FEMUR`, `PATELLA`, `TIBIA`, `FIBULA`; tarsals `TALUS`, `CALCANEUS`, `NAVICULAR`, `CUBOID`, `CUN1` … `CUN3` (medial, intermediate, lateral cuneiform); metatarsals `MT1` … `MT5`; toe phalanges `PPT1` … `PPT5`, `MPT2` … `MPT5`, `DPT1` … `DPT5`; hallux sesamoids `SESF_M`, `SESF_L` (all 26 foot bones plus the two sesamoids). Hover names 38 parts (101–138): femoral head, neck, trochanters, linea aspera, condyles and epicondyles, patellar surface, intercondylar fossa; patella; tibial plateaus, intercondylar eminence, tuberosity, anterior border, medial malleolus, plafond; fibular head, shaft, lateral malleolus; talar trochlea and head; calcaneal tuberosity and body; each tarsal; base, shaft and head of metatarsals and phalanges, the fifth metatarsal tuberosity, distal tufts, sesamoids.
- **Measured** (`tools/leg-check.js`; adult female, scaled toward 183 cm): femur 484 mm head to condyles (26.4 % of stature; female ≈ 26.6–27 %, Trotter & Gleser 1952, Feldesman 1990), tibia 410 mm plateau to medial malleolus (22.4 %; ≈ 22 %), bony foot 259 mm (≈ 268 with heel and toe soft tissue, 14.6 %; foot length ≈ 15.2 %, Drillis & Contini 1966). Hip centre 951.6 mm (52.0 %, approved pelvis), knee axis 510 mm (27.9 %; 28.5 %), ankle centre 75 mm (4.1 %; 3.9 %). Femoral head Ø 47 mm in the approved Ø 49 mm socket (1 mm joint space), neck–shaft angle 127°, anteversion 13° (female means), oval neck ≈ 28 × 23 mm; patella ≈ 44 × 42 × 21 mm, patellar tendon 53 mm (Insall–Salvati ≈ 1.2).
- **Joints:** each joint turns about the centre of its articular surfaces and the opposing surface is carved from the same centre, so joint spaces stay constant through the range: hip (head sphere), knee (condyles about the fixed flexion axis, plateaus carved from it), patellofemoral (trochlear groove and facets as a spool; the patella's back is carved from it, so it has the median ridge and two facets), ankle (talar trochlea about the oblique talocrural axis through the malleoli, 8° down and 20° back laterally, Inman 1976; malleolar facets are planes across it), subtalar (posterior facet a spherical cap centred on the subtalar axis, 42° up and 23° medial, Inman 1976; middle and anterior facets and the talonavicular joint a sphere about the talar head on the same axis), MTP (metatarsal heads round about the toe's flexion axis), PIP, DIP and hallux IP (condylar spools). Tibiofibular, intertarsal, tarsometatarsal and intermetatarsal joint spaces (1 mm) are carved along the surface where neighbouring bones are equally deep, as in the carpus.
- **Rest pose (Reset):** relaxed standing: mechanical axis hip – knee – ankle vertical, knees straight, feet flat and hip-width apart (ankle centres 176 mm apart), toes out 7°, lesser toes 10–12° flexed at the middle joints. The feet stand on the floor through soft tissue that is not built yet: calcaneus 17 mm above the floor (heel pad ≈ 17–19 mm, Prichasuk 1994, Uzel 2006), metatarsal heads and sesamoids 11 mm (forefoot pad ≈ 10 mm), toe tips 8 mm.
- **Rig:** hip bone → femur (hip) → tibia and fibula (knee) → talus (ankle) → calcaneus with the whole rigid midfoot and forefoot (subtalar) → toe phalanges (MTP, PIP, DIP, IP); patella on the trochlea at the angle where the patellar tendon keeps its length (≈ 1 : 1 with knee flexion); hallux sesamoids glide under the first metatarsal head by half the MTP angle. The femoral head stays centred in the acetabulum. Leg controls are changes from relaxed standing and keep the thigh's direction in space when the pelvis tilts, hikes or turns (the hip joint takes that motion; the hip readout is relative to the pelvis). Controls per side: hip flexion / extension, abduction / adduction, internal / external rotation (one shared envelope), knee flexion, ankle plantarflexion ("point") / dorsiflexion ("flex"), subtalar inversion / eversion ("tilt the foot"; one envelope with the ankle), toes (up ↔ rest ↔ curled). Limits are 85 % of mean active ranges (AAOS 1965, Greene & Heckman 1994, Roaas & Andersson 1982: hip 120 / 30 / 45 / 30 / 45 / 45, knee 135, ankle 20 / 50; subtalar inversion 25 and eversion 10, Milgrom 1985; toes per Norkin & White: hallux MTP 70 / 45, IP 75; lesser MTP 40 / 40, PIP 60, DIP 45). The midfoot (Chopart, Lisfranc) is rigid. Zero input returns the rest skeleton itself. The legs hang from the pelvis: the feet stay on the floor only at rest (squats and lunges with planted feet need floor contact, a later stage).
- **Demonstrations:** *Knee raise*, *Leg to the side* (the left arm moves out 15°, out of the thigh's way), *Leg back*, *Knee bend*; *Point the foot*, *Flex the foot*, *Tilt the foot*, *Toes up*, *Toes curled* on the left leg lifted forward (hip 40°, knee 70°), because a standing foot would point through the floor until floor contact exists.
- **Attachment frames:** the acetabulum frames now name the femurs; a sole frame on each foot (point on the floor under the foot, sole normal, foot axis) waits for floor contact.
- **Changes to existing behaviour:** the lab has *Legs* and *Feet* controls, a *Legs and feet* layer, leg readouts and nine leg demos; the region buttons are a 3 × 3 grid; the renderer's joint line between touching bones now includes leg bones (as for the arms); the arm check’s trunk test leaves arm–leg contacts to the leg check; the shoulder check’s symmetry test skips demos with different left and right arm inputs; in the approved demos *Side bend left / right* and *Twist left / right* the arm on the bending or turning side now moves out (see below).
- **Approximations and open points for review:**
  - The approved hip height (52 % of stature) is above the mean (≈ 51–52 % in women); the knee axis is placed at 27.9 % so femur and tibia keep female long-bone ratios. Height alone did not set these; they follow the cited ratios and the approved pelvis.
  - External rotation of the straight hip stops at ≈ 12° (`LEG.erCap`): the femoral neck meets the approved pelvis' bone at the inferoposterior acetabular margin (bone starts ≈ 50° from the acetabular axis there; the acetabular notch is open in vivo). Flexion or abduction frees it (full 38° from ≈ 40° of flexion or 25° of abduction); extension tightens it. A thinner, oval neck was tried; the rest needs a review of the acetabular notch in the pelvis.
  - Adduction of the straight leg stops at 5° (`LEG.addCap`), where it meets the other leg; it crosses in front from ≈ 45° of hip flexion. Behind, the lesser trochanter meets the ischial tuberosity (ischiofemoral space), so adduction stays at 5° in extension.
  - Arms follow the chest (approved), so a trunk side bend or twist swings the hanging arm on that side into the thigh (10–15 mm into the bone in the approved demos). In *Side bend left / right* that arm now moves out 20° (abduction) and in *Twist left / right* 10°, the least that keeps at least 1 mm of bone clearance; the spinal poses of these demos are unchanged. Soft tissue (a later stage) will need more room. The abducted thigh likewise meets a hanging hand beyond ≈ 20° of leg abduction, so *Leg to the side* moves the left arm out 15°.
  - The knee is a hinge about a fixed axis (no screw-home rotation or femoral roll-back); the patella turns ≈ 1 : 1 with the knee (in vivo ≈ 0.7). The ankle and subtalar axes are fixed. The toe control blends three shapes; the midfoot does not flex.
  - Bone shapes are smooth blended ellipsoids with carved joint surfaces, not CT-accurate shapes; the trochlear surface ends ≈ 55° below its centre, where the condyles take over.
- **References:** Trotter & Gleser 1952, Feldesman et al. 1990 (long bones and stature); Drillis & Contini 1966, Winter 2009 (segment heights); Standring, *Gray's Anatomy* 42e; Yoshioka et al. 1987, Kingsley & Olmsted 1948 (neck–shaft angle, anteversion); Insall & Salvati 1971 (patellar tendon); Inman 1976 (ankle and subtalar axes); AAOS 1965, Greene & Heckman 1994, Roaas & Andersson 1982 (hip, knee, ankle ranges); Milgrom et al. 1985 (subtalar range); Norkin & White, *Measurement of Joint Motion* (toes); Prichasuk 1994, Uzel et al. 2006 (heel and forefoot pads). Also listed in `src/leg-core.js`.

| Command | Output |
|---|---|
| `node tools/leg-check.js [--json out.json]` | inventory and IDs, proportions and joint heights, standing on the floor, joint spaces, no intersections within the limb, with the pelvis (hip impingement), the other leg and the arms at rest, in every demonstration and at 19 range ends, symmetry, limits and clearance caps, joint centres, pelvic tilt, attachment frames, frame fit, exact reset |

## Head

Added on the approved atlas (C1) without changing the spine, rib cage, shoulder girdle, pelvis, arms or legs.

- **Bones** (4 elements, stable IDs): `CRANIUM` — the 21 bones of the adult skull fused by sutures (frontal, parietals, temporals, occipital, sphenoid, ethmoid, nasals, maxillae, zygomatics, lacrimals, palatines, inferior nasal conchae, vomer) as one rigid element whose bones are named hover regions, with the sutures drawn as lines and the orbits and nasal cavity drawn dark; `MANDIBLE` (body, mental region, ramus, condyle, coronoid process); `TEETH_UPPER` and `TEETH_LOWER`, 16 teeth each, every tooth a named part with its FDI number (11–18, 21–28, 31–38, 41–48), sitting in sockets 0.3 mm wide (periodontal space).
- **Construction:** the skull is built in a head frame with its origin at the porion midpoint and the Frankfurt plane (porion – orbitale) level, the natural head position of relaxed standing. The occipital condyles are carved as surfaces of revolution about the atlanto-occipital axis given by the approved atlas' superior facets, 1.2 mm from them, so nodding keeps the joint space. Teeth use Wheeler's crown and root dimensions on a Class I arch (overbite 2 mm, occlusal plane 9°); the lower arch is placed by search so the teeth meet 0.4 mm apart.
- **Measured** (`tools/head-check.js`; female means from Howells 1973 in brackets): maximum length g–op 181 mm (176), breadth eu–eu 136 (137), bizygomatic 130 (124), basion–bregma 133 (128), upper face n–pr 65 (65), face n–me 116 (113), bigonial 102 (93), ramus 61 (55). The vertex is at 1809 mm; with ≈ 6 mm of scalp the head reaches 1815 mm, 15 mm under the 1830 mm stature (open point below).
- **Joints:** atlanto-occipital joint space 1.2–1.3 mm through the whole nod and tilt range; temporomandibular joint space 1.4–2.3 mm (built 2.5 mm to the fossa and the articular eminence; the articular disc between them is not built); teeth in occlusion 0.5 mm apart at the closest, premolars and molars within 1.2 mm, incisors and canines 1.3 mm behind the upper ones.
- **Rig:** C1 → cranium (atlanto-occipital: *Nod* about the facets' axis; *Tilt* about the coronal curvature centre of the tilting side's facet) → mandible (temporomandibular). *Open the mouth*: pure hinge rotation for the first 11°, then hinge with the condyles gliding down the eminence at 38° to the Frankfurt plane; *Jaw forward*: both condyles forward; *Jaw to the side*: the other side's condyle forward, the working condyle shifting sideways only as much as the rigid mandible needs (Bennett shift). Where the lower incisors or canines would run into the upper teeth, the hinge opens just enough to keep 0.3 mm (incisal and canine guidance). Upper teeth move with the cranium, lower teeth with the mandible. Rest (Reset) is the mandibular rest position: lower incisors 3 mm below occlusion.
- **Ranges** (85 % of the referenced ranges, as everywhere): nod 8.5° chin down, 12.8° chin up (C0–C1 ≈ 10° flexion, 15° extension), tilt ±4.3° (≈ 5°); opening 38 mm between the incisal edges (45 mm), jaw forward 7.6 mm (9 mm), to the side ±8.5 mm (10 mm), with the condyles gliding up to 14 mm (in vivo ≈ 12–20 mm). Nod with tilt and jaw forward with side shift each share one elliptical envelope.
- **Controls and demonstrations:** the *Neck* region is now *Head and neck* (still nine region buttons): Bend, Side bend and Twist move C1–C7 as before; below them *Nod* and *Tilt* (head on the atlas) and *Open the mouth*, *Jaw forward*, *Jaw to the side*. Presets *Nod*, *Chin up*, *Head tilt*, *Open mouth*, *Jaw forward*, *Jaw to the side*. Visibility has a *Skull, jaw and teeth* layer; Technical details show the head and jaw (nod, tilt, mouth opening, jaw position, hinge angle, condyle glide, guidance).
- **Attachment:** the `HEAD` frame on C1 now names the cranium.
- **Changes to existing behaviour:** the hyoid no longer follows C3 alone: it moves halfway between C3 and the cranium (it hangs from the skull by the stylohyoid ligaments and suprahyoid muscles); without this, a full neck twist with the jaw shifted to the side put the mandible 1.6 mm into the hyoid. The renderer's joint line between touching bones now includes the head elements, and the darkest line tone is also used for sutures, tooth contacts, the orbits and the nasal cavity (as it already was for foramen walls). The lab's render workers weight the skull's cost (it is ≈ 7× costlier per unit of box than other bones). The full figure now takes ≈ 20 % longer to render.
- **Approximations and open points for review:**
  - The head reaches 1815 mm with scalp, 15 mm under the stature: the approved atlas height plus referenced cranial dimensions do not add up to 1830 mm. Raising the head would need a taller neck or a larger cranium than the female references; neither was changed.
  - The basion–dens interval is 7.6 mm at rest (normal ≤ 8.5 mm on CT) but swings from 4.9 to 12.5 mm through the nod range, because the nod axis is the curvature centre of the approved atlas facets, ≈ 23 mm from the basion.
  - Bizygomatic (130 mm), bigonial (102 mm) and ramus height (61 mm) are above the female means, within ≈ 2 SD; the face is slightly broad.
  - The cranium is one rigid element; its 21 bones are labelled regions bounded by geometric rules (planes through bregma, lambda, pterion and asterion; face rules), not individually modelled bones. The inside of the skull (cranial fossae, sinuses) and the fine base (foramina other than the foramen magnum, pterygoid plates, styloid detail) are simplified.
  - The temporomandibular joint has no articular disc; the condylar path is a straight line at 38°, not the S-shaped eminence; the jaw rotation is a single hinge axis through both condyles.
  - The atlanto-occipital tilt pivots about one facet's centre at a time (a fixed axis per side); the joint does not couple tilt with rotation.
- **References:** Howells 1973, Martin & Saller 1957, Bass (cranial and mandibular measurements, landmarks); Standring, *Gray's Anatomy* 42e; Ash & Nelson, *Wheeler's Dental Anatomy* (teeth, arch form, occlusion); Okeson, *Management of Temporomandibular Disorders and Occlusion* (rest position, condylar movement, jaw ranges, guidance); White & Panjabi 1990, Panjabi et al. 1988 (C0–C1 ranges); Harris et al. 1994, Rojas et al. 2007 (basion–dens interval).

| Command | Output |
|---|---|
| `node tools/head-check.js [--json out.json]` | inventory and named parts, craniometrics, landmarks, head height, head position, atlanto-occipital joint space and basion–dens interval through nod and tilt, TMJ space, occlusion and rest gap, jaw ranges and tooth guidance, no intersections of skull, jaw and teeth with any bone in 54 poses (every demonstration, range ends, the neck at its limits with the head and jaw), symmetry, limits and envelopes, attachment, frame fit, exact reset (≈ 2 min) |

## Body

- **What it is:** `src/body-core.js`. One closed surface (a signed distance field) around the skeleton, rebuilt for every pose from the posed bones; nothing is stored per pose. It is drawn on the Body tab with the skin palette below; hover names the part under the cursor (220 parts, e.g. *Deltoid (left)*, *Breast (right)*) and its region (Head, Neck, Trunk, Shoulders, Arms, Hands, Legs, Feet). *Visibility* colours the skin by part or by region; the bone layers are hidden on this tab.
- **Shapes** (345, each bound to one or two bones): the trunk is a **loft**, a chain of eleven rounded cross-sections (ellipse to squircle) on C7, T2, T5, T8, T11, T12, L3, L5 and the pelvis; between sections size and roundness follow a cubic curve, so the outline has no kinks, and each segment bends with its own vertebrae. Rigid **ellipsoids** (fat pads, bony landmarks, breasts, buttocks, face) move with one bone. **Muscles** (97 stretching shapes: deltoid, pectoralis, latissimus, biceps, triceps, forearm groups, gluteus maximus, quadriceps, hamstrings, adductors, calf, tibialis anterior, neck muscles …) run from origin to insertion; in a pose their ends move with their bones and the cross-section scales by √(rest length / length), within 0.8–1.25, so the volume stays constant: the biceps is 84 % long and 109 % thick in *Elbow curl*. **Round cones** form limbs, fingers and toes.
- **Joining:** a polynomial smooth minimum, by group: trunk, neck and head ← shoulders ← arms and hands ← each finger; trunk ← legs and feet ← each toe. Each group blends only into its parent, so a hanging arm does not melt into the hip and fingers stay apart. The loft's segments join each other without blending (their outlines already match). Left and right shapes blend as pairs, so a symmetric pose gives an exactly symmetric skin. Eye sockets, ear bowls and the navel are carved out. The field is cached on a sparse 32 mm grid per pose (≈ 20 ms).
- **Build:** 183 cm, 78 kg, ≈ 27 % body fat. Girths come from the ANSUR II female survey (Gordon et al. 2014; n = 1986) scaled by √((78 / 1830) / (67.76 / 1628.5)) = 1.012 for this stature and weight. The outline follows the owner's reference renders (a curvy, smooth female figure) as far as the survey allows (± 1.5 SD): waist at the navel 742 mm (−1.3 SD), buttock 1072 mm (+0.5), hip breadth 375 mm (+0.6), chest 1010 mm (+0.6), thigh 659 mm (+0.6), calf, ankle, arm and wrist within ± 0.9. Volume is checked against the weight with Siri's density at 27 % fat (1.0377 kg/L) plus 1.3 L of lung and gut gas (Wilmore 1969): 75.6 L against 76.5 L (−1.2 %). Facial soft tissue after De Greef et al. 2006; heel and forefoot pads as in the leg stage; origins and insertions after Gray's Anatomy (41st ed.) and Netter (7th ed.).
- **Feet (ankle down):** fitted to the owner's Blender model (`iteration-4-athletic-studio-setup.blend`, object *body*; shape only, its rig is ignored). Its foot is 239.5 mm long and ours 278 mm (set by the approved bones and the ANSUR foot length), so the reference foot was scaled ×1.16 along and ×1.13 across, heights unchanged. A fitter moved and resized the ankle and foot shapes toward 22,039 points of the reference surface while keeping ≥ 1 mm of skin over every foot bone, the lower leg above 160 mm unchanged and the sole on the floor: mean gap 4.4 → 1.8 mm (heel 0.7, ankle 1.2, midfoot and forefoot ≈ 2.6, toes 2.3). Tested in all foot and leg demos: no bone shows through, no holes. The model mesh is exported to `out/ref/` (git-ignored) and is not part of the repo.
- **Approximate, open for review:**
  - Feet: the reference's length and wider stance are not copied (bones are the baseline); the toes are separate rounded segments, so the gaps between them are a little deeper than in the reference.
  - The shapes are smooth blobs, not muscle fibres; fat is not mapped region by region. Trunk muscles mostly lie under the loft and show only where they reach its surface.
  - The skin does not slide over bones and does not compress where body parts press together (a raised thigh passes into the belly).
  - With the arms raised, the shoulder-blade muscles show as bumps on the upper back.
  - The neck girth is +1.3 SD; the head girth is −1.5 SD with no hair; the top of the scalp is 15 mm under the stature (head stage).
  - No hair; the face is a neutral mannequin (closed eyes and mouth); chest and groin are smooth.
  - A body frame costs ≈ 1.5–1.8 × a skeleton frame in the lab (≈ 28 s against ≈ 15 s for a new pose at 1 mm/px).
- **Renderer:** `src/spine-render.js` gained a skin palette, outlines and creases for the body (code only; skeleton renders are unchanged).

| Command | Checks |
|---|---|
| `node tools/body-check.js [--json out.json]` | inventory and part names, stretching shapes, symmetry, every bone inside the skin at rest and in all 37 demonstrations, floor and scalp, girths and breadths against ANSUR II, volume against the weight, elbow-curl bulge, exact reset, frame fit, render time (12 checks, ≈ 3 min) |

## Pixel style

One model, every view: each bone is a signed distance field in millimetres, projected orthographically. Light is fixed to the
camera (top left). 4×4 supersampling, hard tone steps, 3×3 majority clusters (no lone pixels), 1 px outline, contour lines where
depth jumps more than 3 mm (never single dots), rim light on top edges, darkest tone kept for lines and cavities. Where two
thorax, limb or skull bones touch without a depth jump (clavicle on the manubrium, rib head on its vertebra, jaw on the skull) a joint
line separates them. Sutures, tooth contacts, the orbits and the nasal cavity use the darkest line tone, like foramen walls.

| | outline | line | shade | mid | light | highlight |
|---|---|---|---|---|---|---|
| Bone | `#2b211b` | `#5c4a3b` | `#8e7860` | `#bca98a` | `#e0d4b8` | `#faf4e3` |
| Disc, costal and joint cartilage | (bone) | `#4b5157` | `#7b878a` | `#a7b2b0` | `#cdd6d1` | `#eef3ee` |
| Skin (proposed with the body stage) | `#3b2219` | `#6d3f2e` | `#a5684f` | `#c98d6f` | `#e2b294` | `#f4d3bb` |

## Code

| Path | What it is |
|---|---|
| `src/spine-core.js` | anatomy data, assembly (rig) and the shapes of every element |
| `src/spine-rom.js` | movement limits, distribution, coupling and references (one place to review and adjust) |
| `src/spine-rig.js` | the rig: pose → segment angles → rigid vertebrae and deforming discs |
| `src/thorax-core.js` | ribs, costal cartilages, sternum and clavicles: data, placement on the spine, shapes |
| `src/shoulder-core.js` | both scapulae: reference data, shape, placement on the clavicle and rib cage, gliding surface |
| `src/pelvis-core.js` | both hip bones, sacroiliac joints, pubic symphysis and hyoid: reference data, shapes, placement on the sacrum, pelvic-joint ranges |
| `src/arm-core.js` | both upper limbs: reference data, bone shapes and joint surfaces, ranges of motion, hand shapes, forward kinematics, scapulohumeral rhythm |
| `src/leg-core.js` | both lower limbs: reference data, bone shapes and joint surfaces, ranges of motion and clearance caps, toe shapes, forward kinematics, patellar tracking |
| `src/head-core.js` | the skull: cranium (bone regions, sutures), mandible and 32 teeth; reference data, landmarks, atlanto-occipital and temporomandibular kinematics, tooth guidance |
| `src/body-core.js` | the body: skin shapes (trunk loft, muscles, fat pads, face), their binding to the bones, blending groups, ANSUR II and volume references, the skin's distance field |
| `src/thorax-rig.js` | the full skeleton rig: rib-cage response to spinal poses, shoulder girdle solver, pelvis root and pelvic joints, arms, legs, head and jaw, hyoid suspension, attachment frames, demonstrations |
| `src/spine-render.js` | ray caster and the pixel-art pass |
| `src/measure.js` | landmark measurements from the model |
| `app/` | the lab's page (`shell.html`) and interface (`app.js`) |
| `index.html` | built from `src/` and `app/` by `node tools/build.js` |

| Command (Node, no dependencies) | Output |
|---|---|
| `node tools/build.js` | rebuilds `index.html` |
| `node tools/render-views.js out 4` | the eight spine views as transparent PNGs in `out/` |
| `node tools/validate.js out` | validation report: counts, curves, balance, lengths, contacts, view consistency |
| `node tools/export-rig.js out/spine-rig.json` | element frames, motion segments, pivots, limits, coupling, demo poses, the thorax, shoulder girdle, pelvis, arms and legs (frames, joints, attachments, limits, hand and toe shapes, attachment frames for the hands and feet), the head (frames, joints, landmarks, teeth, limits) and the body (build, ANSUR targets, palette, parts and regions, every shape with its kind, bones and blend group) |

## Credits

The "pixelfx bone" palette preset uses the bone ramp from [pixelfx](https://github.com/patch-gg/pixelfx) (MIT, © 2026 Patch, © 2026 Hugo Duprez).
