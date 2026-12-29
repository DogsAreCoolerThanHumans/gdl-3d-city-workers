#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L17 — Arcos del Milenio Escultura Monumental
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Sculptural & engineering fidelity (Sebastián — Enrique Carbajal, Av. Lázaro Cárdenas & Mariano Otero):
 *   - Landscaped_Triangular_Plinth: Grounded 76 x 56 m stepped concrete & emerald-lawn
 *     monumental traffic-island plaza resting strictly at Y = 0.000 m with radial gravel paths
 *     and sculptural ornamental agave/shrub clusters
 *   - Primary_Soaring_Arch_Pair: Twin iconic 51.5 m golden-yellow folded-steel geometric
 *     monumental arches with crisp hexagonal/rhomboid folded-plate cross-sections, internal
 *     stiffener flanges, and Sebastián's unmistakable stepped angular knee inflections
 *   - Secondary_Interlocking_Arches: Third (38 m) & fourth (27 m) interlocking folded-plate
 *     steel arches weaving dynamically through the primary pair at oblique sculptural angles
 *   - Faceted_Steel_Gusset_Base: Heavy faceted reinforced-concrete piers, bolted steel base
 *     gusset shoes, diagonal structural stiffener plates & anchor bolts grounding every arch leg
 *   - Plaza_Uplights_And_Curbs: Stepped perimeter stone traffic curbs, protective steel bollards,
 *     and 16 warm architectural Curry-Orange/Amber floodlight uplight housings aimed at the arches
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L17_arcos_del_milenio_monumental.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Extrude a crisp faceted folded-plate Sebastián steel arch beam along a 3D spine polyline
 * with variable cross-section width/depth and crisp flat-shaded facets + bolted rib seams.
 */
function addFoldedSteelArch(mb, spinePts, wBase, wCrown, dBase, dCrown, rgba, ribRgba) {
  const n = spinePts.length;
  if (n < 2) return;

  const frames = [];
  for (let i = 0; i < n; i++) {
    const p = spinePts[i];
    const prev = spinePts[Math.max(0, i - 1)];
    const next = spinePts[Math.min(n - 1, i + 1)];
    let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;

    // Pick stable binormal orthogonal to tangent (prefer horizontal transverse vector)
    let bx = -tz, by = 0, bz = tx;
    let bl = Math.hypot(bx, by, bz);
    if (bl < 0.15) {
      bx = 0; by = 0; bz = 1;
      bl = 1;
    }
    bx /= bl; by /= bl; bz /= bl;

    // Normal = cross(B, T)
    const nx = by * tz - bz * ty;
    const ny = bz * tx - bx * tz;
    const nz = bx * ty - by * tx;
    const nl = Math.hypot(nx, ny, nz) || 1;

    const u = i / (n - 1);
    const bell = Math.sin(Math.PI * u);
    const hw = (wBase + (wCrown - wBase) * bell) * 0.5;
    const hd = (dBase + (dCrown - dBase) * bell) * 0.5;

    // 8-sided chamfered folded-plate Sebastián steel beam profile with crisp specular facets
    const profile2D = [
      [-hw, -hd * 0.42],
      [-hw * 0.55, -hd],
      [hw * 0.55, -hd],
      [hw, -hd * 0.42],
      [hw, hd * 0.42],
      [hw * 0.55, hd],
      [-hw * 0.55, hd],
      [-hw, hd * 0.42],
    ];
    const ring = profile2D.map(([px, py]) => [
      p[0] + bx * px + (nx / nl) * py,
      p[1] + by * px + (ny / nl) * py,
      p[2] + bz * px + (nz / nl) * py,
    ]);
    frames.push({ p, ring, bx, by, bz, nx: nx / nl, ny: ny / nl, nz: nz / nl, hw, hd });
  }

  for (let i = 0; i < n - 1; i++) {
    const r0 = frames[i].ring;
    const r1 = frames[i + 1].ring;
    const m = r0.length;
    for (let k = 0; k < m; k++) {
      const kNext = (k + 1) % m;
      const facetShade = k % 2 === 0 ? 1.0 : 0.90;
      mb.addFlatQuad(r0[k], r0[kNext], r1[kNext], r1[k], shadeColor(rgba, facetShade), {
        groundY: 0.0,
        aoStrength: 0.24,
      });
    }
    // Raised welded steel plate bulkhead seam collar every 2 segments for crisp monumental scale
    if (i > 0 && i < n - 1 && i % 2 === 0) {
      const f = frames[i];
      const ribPts = [...f.ring, f.ring[0]];
      mb.addTube(ribPts, 0.14, 6, ribRgba, { groundY: 0.0, aoStrength: 0.20 });
    }
  }
}

function buildArcosDelMilenio() {
  const scene = new GltfSceneBuilder("L17_Arcos_Del_Milenio_Monumental");

  // PBR Materials
  const matYellowSteel = scene.addMaterial("Acero_Amarillo_Sebastian", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.36,
    roughnessFactor: 0.38,
  });
  const matDarkSteel = scene.addMaterial("Acero_Anclaje_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.42,
  });
  const matConcrete = scene.addMaterial("Concreto_Plinto_Milenio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matLawn = scene.addMaterial("Jardin_Agaves_Milenio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.88,
  });
  const matGlow = scene.addMaterial("Reflectores_Ambar_Milenio", {
    baseColorFactor: [1, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.54, 0.10],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colGoldBright = hexToLinear("#E8A317");
  const colGoldMid = hexToLinear("#D98A12");
  const colGoldDeep = hexToLinear("#B86E08");
  const colConcrete = hexToLinear("#5E5A54");
  const colDark = hexToLinear("#3B3732");
  const colJade = hexToLinear("#2D6A4F");
  const colLawnLight = hexToLinear("#3F805C");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Helper to generate Sebastián's faceted geometric arch spine rotated by yaw & shifted by (ox, oz)
  const makeArchSpine = (span, peakH, ox, oz, yawDeg, skewZ, steps = 28) => {
    const yaw = (yawDeg * Math.PI) / 180;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps; // 0..1
      const v = (u - 0.5) * 2.0; // -1..+1
      // Crisp geometric catenary-ogive profile with slight angular shoulder power (1.65)
      const lx = v * (span * 0.5);
      const yNorm = 1.0 - Math.pow(Math.abs(v), 1.72);
      const ly = 1.6 + (peakH - 1.6) * yNorm;
      const lz = skewZ * Math.sin(Math.PI * u);
      pts.push([ox + lx * c + lz * s, ly, oz - lx * s + lz * c]);
    }
    return pts;
  };

  // Precompute the 4 interlocking Sebastián arch spines at high sculptural resolution
  const arch1 = makeArchSpine(56.0, 50.8, -4.0, -4.0, 12, 3.2, 46);  // Tallest hero arch (~52 m)
  const arch2 = makeArchSpine(50.0, 44.2, 4.5, 3.5, -18, -2.8, 42);  // Second primary soaring arch
  const arch3 = makeArchSpine(42.0, 35.8, -1.5, 6.0, 42, 2.2, 38);   // Third interlocking oblique arch
  const arch4 = makeArchSpine(34.0, 26.5, 6.0, -6.5, -48, -1.8, 34); // Fourth lower interlocking arch

  // -------------------------------------------------------------------------
  // 1. Landscaped_Triangular_Plinth (76 x 56 m stepped monumental plaza, Y=0)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Landscaped_Triangular_Plinth");
    const mbConc = grp.addPrimitive(matConcrete, "triangular_plinth_concrete");
    const mbLawn = grp.addPrimitive(matLawn, "plinth_lawns_and_agaves");

    // 3-Tier sculpted chamfered triangular-elliptical concrete monument island resting strictly at Y = 0.000
    mbConc.addLathe(
      0, 0.0, 0,
      [
        [37.8, 0.00], [37.8, 0.36], [37.2, 0.42],
        [34.5, 0.42], [34.5, 0.84], [33.8, 0.90],
        [29.0, 0.90], [29.0, 1.32], [0.0, 1.32],
      ],
      3,
      colConcrete,
      { phase: Math.PI / 6, groundY: 0.0, aoStrength: 0.30 }
    );
    // Broad oval landscaped traffic-island outer concrete apron ensuring full ~76 x 56 m proportions
    mbConc.addBox(0, 0.16, 0, 76.0, 0.32, 56.0, shadeColor(colConcrete, 0.90), { groundY: 0.0, aoStrength: 0.28 });
    // Sculpted stepped lawn terraces & radial stone plaza deck
    mbLawn.addCylinder(0, 0.32, 0, 27.2, 26.4, 0.44, 36, colJade, { groundY: 0.0, aoStrength: 0.24 });
    mbConc.addCylinder(0, 0.76, 0, 19.5, 19.0, 0.38, 32, colConcrete, { groundY: 0.0, aoStrength: 0.22 });
    mbConc.addRing(0, 1.14, 0, 12.0, 18.8, 0.08, 32, shadeColor(colConcrete, 1.12), { groundY: 1.0 });

    // 28 Sculpted Jalisco agave & ornamental xeriscape rosettes planted around the berm
    for (let k = 0; k < 28; k++) {
      const a = (TAU * k) / 28;
      const rad = k % 2 === 0 ? 23.2 : 20.6;
      const ax = rad * Math.cos(a);
      const az = rad * Math.sin(a);
      for (let lf = 0; lf < 8; lf++) {
        const la = a + (TAU * lf) / 8;
        mbLawn.addTube(
          [[ax, 0.78, az], [ax + 0.98 * Math.cos(la), 1.46, az + 0.98 * Math.sin(la)]],
          0.13,
          5,
          lf % 2 === 0 ? colLawnLight : colJade,
          { groundY: 0.76 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Landscaped_Triangular_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Primary_Soaring_Arch_Pair (51.5 m & 44.5 m golden folded-steel arches!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Primary_Soaring_Arch_Pair");
    const mbArch = grp.addPrimitive(matYellowSteel, "primary_soaring_arches");

    addFoldedSteelArch(mbArch, arch1, 3.6, 5.2, 2.8, 3.8, colGoldBright, colGoldDeep);
    addFoldedSteelArch(mbArch, arch2, 3.2, 4.6, 2.5, 3.4, colGoldMid, colGoldDeep);

    // Sculptural angular welded saddle joint bracing where the primary arches intersect overhead
    mbArch.addBox(0.2, 39.5, -0.4, 7.6, 4.2, 6.8, colGoldDeep, { yaw: 0.28, groundY: 30.0, aoStrength: 0.20 });

    childNodes.push(scene.addNode({ name: "Primary_Soaring_Arch_Pair", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Secondary_Interlocking_Arches (36 m & 27 m weaving golden steel arches)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Secondary_Interlocking_Arches");
    const mbArch = grp.addPrimitive(matYellowSteel, "secondary_interlocking_arches");

    addFoldedSteelArch(mbArch, arch3, 2.8, 4.0, 2.2, 3.0, colGoldBright, colGoldDeep);
    addFoldedSteelArch(mbArch, arch4, 2.4, 3.4, 1.9, 2.6, colGoldMid, colGoldDeep);

    // Decorative diagonal tension box struts interlocking secondary ribs with primary legs
    mbArch.addTube([arch1[6], arch3[7]], 0.55, 6, colGoldDeep, { groundY: 10.0 });
    mbArch.addTube([arch2[21], arch4[16]], 0.50, 6, colGoldDeep, { groundY: 10.0 });

    childNodes.push(scene.addNode({ name: "Secondary_Interlocking_Arches", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Faceted_Steel_Gusset_Base (Heavy anchored footings for all 8 arch legs!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Faceted_Steel_Gusset_Base");
    const mbConc = grp.addPrimitive(matConcrete, "arch_concrete_footings");
    const mbSteel = grp.addPrimitive(matDarkSteel, "bolted_steel_gusset_shoes");
    const mbYellow = grp.addPrimitive(matYellowSteel, "yellow_gusset_stiffeners");

    const allArches = [arch1, arch2, arch3, arch4];
    for (const sp of allArches) {
      for (const endIdx of [0, sp.length - 1]) {
        const [fx, fy, fz] = sp[endIdx];
        const neighbor = sp[endIdx === 0 ? 1 : sp.length - 2];
        const yaw = Math.atan2(neighbor[0] - fx, neighbor[2] - fz);

        // Stepped reinforced-concrete foundation pedestal grounded cleanly at Y = 0.000
        mbConc.addBox(fx, 0.72, fz, 5.8, 1.44, 5.8, colConcrete, { yaw, groundY: 0.0, aoStrength: 0.36 });
        mbConc.addBox(fx, 1.56, fz, 4.8, 0.36, 4.8, shadeColor(colConcrete, 1.12), { yaw, groundY: 0.0 });
        // Heavy dark-steel bolted base plate shoe + 8 structural anchor bolts
        mbSteel.addBox(fx, 1.88, fz, 4.3, 0.34, 4.3, colDark, { yaw, groundY: 1.4 });
        for (const bx of [-1.75, 0.0, 1.75]) {
          for (const bz of [-1.75, 1.75]) {
            const c = Math.cos(yaw), s = Math.sin(yaw);
            mbSteel.addCylinder(fx + bx * c + bz * s, 1.98, fz - bx * s + bz * c, 0.14, 0.14, 0.30, 8, colGoldDeep, { groundY: 1.4 });
          }
        }
        // 4 Faceted triangular steel gusset fins welding arch leg into base shoe
        for (let g = 0; g < 4; g++) {
          const ga = yaw + (TAU * g) / 4;
          mbYellow.addBox(fx + 1.85 * Math.cos(ga), 3.05, fz + 1.85 * Math.sin(ga), 0.32, 2.35, 1.35, colGoldDeep, {
            yaw: -ga,
            groundY: 1.6,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Faceted_Steel_Gusset_Base", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Plaza_Uplights_And_Curbs (Curb ring, bollards, & 16 warm architectural uplights)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Plaza_Uplights_And_Curbs");
    const mbDark = grp.addPrimitive(matDarkSteel, "bollards_and_uplight_housings");
    const mbConc = grp.addPrimitive(matConcrete, "perimeter_protective_curbs");
    const mbGlow = grp.addPrimitive(matGlow, "architectural_amber_uplights");

    // Perimeter stepped traffic curb frame around 76 x 56 m monument island
    for (const sz of [-27.6, 27.6]) {
      mbConc.addBox(0, 0.34, sz, 76.0, 0.44, 0.85, colConcrete, { groundY: 0.0 });
    }
    for (const sx of [-37.6, 37.6]) {
      mbConc.addBox(sx, 0.34, 0, 0.85, 0.44, 56.0, colConcrete, { groundY: 0.0 });
    }

    // 24 Protective dark-steel plaza bollards around the outer promenade perimeter
    for (let i = 0; i < 24; i++) {
      const a = (TAU * i) / 24;
      const bx = 33.5 * Math.cos(a);
      const bz = 24.5 * Math.sin(a);
      mbDark.addCylinder(bx, 0.32, bz, 0.14, 0.12, 1.05, 8, colDark, { groundY: 0.32 });
      mbGlow.addCylinder(bx, 1.18, bz, 0.13, 0.13, 0.12, 8, colAmber, { groundY: 1.0, aoStrength: 0.04 });
    }

    // 16 Heavy architectural warm-amber floodlight uplight housings aimed at the golden arches
    for (let i = 0; i < 16; i++) {
      const a = (TAU * i) / 16 + 0.12;
      const ux = 16.5 * Math.cos(a);
      const uz = 16.5 * Math.sin(a);
      mbDark.addBox(ux, 1.38, uz, 0.92, 0.56, 0.72, colDark, { yaw: -a, groundY: 1.14 });
      mbGlow.addCylinder(ux, 1.66, uz, 0.32, 0.36, 0.12, 10, colAmber, { groundY: 1.14, aoStrength: 0.04 });
    }

    // Dedicated monumental plaque stele at South approach
    mbConc.addBox(0, 1.45, 24.0, 3.6, 2.2, 0.68, colConcrete, { groundY: 0.32 });
    mbDark.addBox(0, 1.62, 24.38, 2.8, 1.25, 0.08, colGoldBright, { groundY: 0.32 });

    childNodes.push(scene.addNode({ name: "Plaza_Uplights_And_Curbs", mesh: grp.index }));
  }

  scene.addNode({
    name: "ArcosMilenio_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L17",
      sculptor: "Sebastián (Enrique Carbajal)",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L17",
    title: "Arcos del Milenio Escultura Monumental",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L17_arcos_del_milenio_monumental.glb",
    builderScript: "build_L17.mjs",
    lat: 20.6542,
    lon: -103.3924,
    catedralOffsetM: [-4668.0, 0.0, 2493.3],
    yawDeg: 22.0,
    dimensionsM: { widthX: 78.0, heightY: 52.0, depthZ: 58.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "ArcosMilenio_Root",
      "Landscaped_Triangular_Plinth",
      "Primary_Soaring_Arch_Pair",
      "Secondary_Interlocking_Arches",
      "Faceted_Steel_Gusset_Base",
      "Plaza_Uplights_And_Curbs",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L17_arcos_del_milenio_monumental.glb:", JSON.stringify(stats));
}

buildArcosDelMilenio();
