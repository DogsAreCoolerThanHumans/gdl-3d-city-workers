#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I01 — Atrio Mercado Libertad San Juan de Dios Interior
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "I01_atrio_mercado_san_juan_de_dios.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildAtrioSanJuanDeDios() {
  const scene = new GltfSceneBuilder("I01_Atrio_Mercado_San_Juan_De_Dios");

  const matConcrete = scene.addMaterial("Concreto_Zohn_Atrio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matTerrazzo = scene.addMaterial("Terrazo_Piso_Mercado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.44,
  });
  const matTerracotta = scene.addMaterial("Puestos_Fondas_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Acero_Barandales_Atrio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.38,
  });
  const matWater = scene.addMaterial("Agua_Fuente_Atrio", {
    baseColorFactor: [0.64, 0.84, 0.76, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.10,
  });
  const matGlow = scene.addMaterial("Lamparas_Mercado_Ambar", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colSand = hexToLinear("#D9C4A8");
  const colTerra = hexToLinear("#C86A3B");
  const colMarigold = hexToLinear("#E6B24E");
  const colConcreteDark = hexToLinear("#5E564E");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colCream = hexToLinear("#EFE5D6");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Terrazzo_Market_Floor (48 x 48 m inlaid terrazzo atrium floor, Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Terrazzo_Market_Floor");
    const mbFloor = grp.addPrimitive(matTerrazzo, "atrium_terrazzo_floor");

    mbFloor.addBox(0, 0.14, 0, 48.0, 0.28, 48.0, colSand, { groundY: 0.0, aoStrength: 0.24 });
    // Geometric modernist terrazzo floor grid inlays & compass medallion around central fountain
    for (let i = -5; i <= 5; i++) {
      mbFloor.addBox(i * 4.2, 0.295, 0, 0.22, 0.03, 46.0, colConcreteDark, { groundY: 0.28 });
      mbFloor.addBox(0, 0.295, i * 4.2, 46.0, 0.03, 0.22, colConcreteDark, { groundY: 0.28 });
    }
    mbFloor.addRing(0, 0.29, 0, 6.2, 7.6, 0.03, 48, colTerra, { groundY: 0.28 });
    mbFloor.addRing(0, 0.29, 0, 9.6, 10.6, 0.03, 48, colMarigold, { groundY: 0.28 });

    childNodes.push(scene.addNode({ name: "Terrazzo_Market_Floor", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Parabolic_Concrete_Shell_Roof (Zohn's dramatic folded parabolic vaults!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Parabolic_Concrete_Shell_Roof");
    const mbShell = grp.addPrimitive(matConcrete, "folded_parabolic_shells");
    const mbRib = grp.addPrimitive(matMetal, "shell_tension_ties_ribs");

    // 5 Parallel sweeping parabolic thin-shell vaults arching cleanly from Y = 11.8 m up to Y = 15.8 m!
    const numVaults = 5;
    const spanZ = 48.0 / numVaults;
    const baseY = 11.8;
    const rise = 3.9;
    const arcSegs = 14;
    const xSlices = 8;

    for (let v = 0; v < numVaults; v++) {
      const z0 = -24.0 + v * spanZ;
      for (let ix = 0; ix < xSlices; ix++) {
        const xA = -24.0 + (48.0 * ix) / xSlices;
        const xB = -24.0 + (48.0 * (ix + 1)) / xSlices;
        const waveA = 0.45 * Math.cos((Math.PI * xA) / 24.0);
        const waveB = 0.45 * Math.cos((Math.PI * xB) / 24.0);
        for (let s = 0; s < arcSegs; s++) {
          const u0 = s / arcSegs, u1 = (s + 1) / arcSegs;
          const za = z0 + u0 * spanZ, zb = z0 + u1 * spanZ;
          const p0 = 4.0 * u0 * (1.0 - u0), p1 = 4.0 * u1 * (1.0 - u1);
          const yA0 = baseY + (rise + waveA) * p0, yA1 = baseY + (rise + waveA) * p1;
          const yB0 = baseY + (rise + waveB) * p0, yB1 = baseY + (rise + waveB) * p1;
          mbShell.addFlatQuad([xA, yA0 + 0.24, za], [xB, yB0 + 0.24, za], [xB, yB1 + 0.24, zb], [xA, yA1 + 0.24, zb], colSand, {
            groundY: 11.5,
          });
          mbShell.addFlatQuad([xA, yA1, zb], [xB, yB1, zb], [xB, yB0, za], [xA, yA0, za], shadeColor(colSand, 0.84), {
            groundY: 11.5,
          });
        }
      }
      // Sculpted interior parabolic concrete arch ribs at X = -23, -11.5, 0, +11.5, +23 m
      for (const rx of [-23.0, -11.5, 0.0, 11.5, 23.0]) {
        const pts = [];
        const wM = 0.45 * Math.cos((Math.PI * rx) / 24.0);
        for (let s = 0; s <= arcSegs; s++) {
          const u = s / arcSegs;
          pts.push([rx, baseY + (rise + wM) * 4.0 * u * (1.0 - u), z0 + u * spanZ]);
        }
        mbRib.addTube(pts, 0.24, 6, colConcreteDark, { groundY: 11.5 });
      }
    }
    // 16 Towering Y-braced modernist concrete columns supporting the parabolic roof valleys
    for (const cx of [-22.0, -11.0, 11.0, 22.0]) {
      for (const cz of [-22.0, -11.0, 11.0, 22.0]) {
        mbShell.addCylinder(cx, 0.28, cz, 0.46, 0.38, 11.6, 12, colSand, { groundY: 0.28 });
      }
    }

    childNodes.push(scene.addNode({ name: "Parabolic_Concrete_Shell_Roof", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Helical_Mezzanine_Ramps (Iconic sculptural concrete helical atrium ramps!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Helical_Mezzanine_Ramps");
    const mbConc = grp.addPrimitive(matConcrete, "helical_ramp_slabs");
    const mbRail = grp.addPrimitive(matMetal, "helical_ramp_handrails");

    // Twin iconic sculptural helical concrete ramps at NW (-10, -10) & SE (+10, +10) rising to Levels 2 & 3 (Y = 0.28 -> 9.0 m)
    for (const [rx, rz] of [[-10.5, -10.5], [10.5, 10.5]]) {
      mbConc.addCylinder(rx, 0.28, rz, 1.35, 1.25, 9.4, 18, colConcreteDark, { groundY: 0.28 });
      const turns = 1.75, steps = 48;
      const rIn = 1.35, rOut = 4.65;
      const railPts = [];
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps, t1 = (s + 1) / steps;
        const a0 = t0 * turns * TAU, a1 = t1 * turns * TAU;
        const y0 = 0.34 + t0 * 8.4, y1 = 0.34 + t1 * 8.4;
        const i0 = [rx + rIn * Math.cos(a0), y0, rz + rIn * Math.sin(a0)];
        const i1 = [rx + rIn * Math.cos(a1), y1, rz + rIn * Math.sin(a1)];
        const o0 = [rx + rOut * Math.cos(a0), y0, rz + rOut * Math.sin(a0)];
        const o1 = [rx + rOut * Math.cos(a1), y1, rz + rOut * Math.sin(a1)];
        mbConc.addFlatQuad(i0, i1, o1, o0, colSand, { groundY: 0.28 });
        mbConc.addFlatQuad(o1, o0, [o0[0], y0 + 1.05, o0[2]], [o1[0], y1 + 1.05, o1[2]], colCream, { groundY: 0.28 });
        railPts.push([o0[0], y0 + 1.15, o0[2]]);
      }
      mbRail.addTube(railPts, 0.065, 6, colTerra, { groundY: 0.28 });
    }

    childNodes.push(scene.addNode({ name: "Helical_Mezzanine_Ramps", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Upper_Balcony_Galleries (Levels 2 & 3 perimeter atrium walkways & rails)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Upper_Balcony_Galleries");
    const mbConc = grp.addPrimitive(matConcrete, "mezzanine_gallery_decks");
    const mbRail = grp.addPrimitive(matMetal, "mezzanine_tubular_rails");

    for (const fy of [4.6, 8.8]) {
      // 4 Perimeter open mezzanine walkways ringing the 26 x 26 m central atrium void
      mbConc.addBox(0, fy, -18.5, 47.6, 0.42, 10.6, colSand, { groundY: 0.28 });
      mbConc.addBox(0, fy, 18.5, 47.6, 0.42, 10.6, colSand, { groundY: 0.28 });
      mbConc.addBox(-18.5, fy, 0, 10.6, 0.42, 26.8, colSand, { groundY: 0.28 });
      mbConc.addBox(18.5, fy, 0, 10.6, 0.42, 26.8, colSand, { groundY: 0.28 });

      // Continuous tubular steel atrium guardrails & stanchions ringing the central void (±13.1 m)
      for (const hOff of [0.52, 1.04]) {
        const y = fy + 0.21 + hOff;
        mbRail.addTube([[-13.1, y, -13.1], [13.1, y, -13.1], [13.1, y, 13.1], [-13.1, y, 13.1], [-13.1, y, -13.1]], 0.048, 6, colConcreteDark, {
          groundY: fy,
        });
      }
      for (let p = -12; p <= 12; p += 2.0) {
        mbRail.addCylinder(p, fy + 0.21, -13.1, 0.032, 0.032, 1.06, 6, colConcreteDark, { groundY: fy });
        mbRail.addCylinder(p, fy + 0.21, 13.1, 0.032, 0.032, 1.06, 6, colConcreteDark, { groundY: fy });
        mbRail.addCylinder(-13.1, fy + 0.21, p, 0.032, 0.032, 1.06, 6, colConcreteDark, { groundY: fy });
        mbRail.addCylinder(13.1, fy + 0.21, p, 0.032, 0.032, 1.06, 6, colConcreteDark, { groundY: fy });
      }
    }

    childNodes.push(scene.addNode({ name: "Upper_Balcony_Galleries", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Artisan_And_Fonda_Stalls (24 lively leather-craft, huarache & fonda stalls!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Artisan_And_Fonda_Stalls");
    const mbStall = grp.addPrimitive(matTerracotta, "fonda_and_leather_stalls");
    const mbMetal = grp.addPrimitive(matMetal, "stall_counters_and_stools");

    const cols = [colTerra, colMarigold, colJade, colSand];
    const addMarketBooth = (cx, y0, cz, yaw, idx) => {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const toW = (lx, ly, lz) => [cx + lx * c + lz * s, ly, cz - lx * s + lz * c];
      const col = cols[idx % cols.length];
      // Stall counter box + colorful header fascia + back display shelving
      mbStall.addBox(cx, y0 + 0.48, cz, 3.6, 0.96, 1.45, col, { yaw, groundY: y0 });
      const [fx, fy, fz] = toW(0, y0 + 2.85, 0.65);
      mbStall.addBox(fx, fy, fz, 3.8, 0.56, 0.16, shadeColor(col, 1.08), { yaw, groundY: y0 + 2.0 });
      for (const sx of [-1.75, 1.75]) {
        const [px, py, pz] = toW(sx, y0, 0.65);
        mbMetal.addCylinder(px, py, pz, 0.04, 0.04, 2.85, 6, colConcreteDark, { groundY: y0 });
      }
      // 3 Fonda diner stools in front of stall + display wares atop counter
      for (const ox of [-1.1, 0.0, 1.1]) {
        const [stX, stY, stZ] = toW(ox, y0, 1.25);
        mbMetal.addCylinder(stX, stY, stZ, 0.04, 0.04, 0.56, 6, colConcreteDark, { groundY: y0 });
        mbStall.addCylinder(stX, stY + 0.56, stZ, 0.18, 0.18, 0.06, 10, colMarigold, { groundY: y0 });
        const [wx, wy, wz] = toW(ox, y0 + 1.12, 0.15);
        mbStall.addSphere(wx, wy, wz, 0.20, 0.16, 0.20, 5, 7, cols[(idx + 1) % cols.length], { groundY: y0 + 0.9 });
      }
    };

    let idx = 0;
    // Ground floor (Y = 0.28 m), Level 2 fonda balcony (Y = 4.81 m) & Level 3 artisan gallery (Y = 9.01 m) booths!
    for (const fy of [0.28, 4.81, 9.01]) {
      for (const x of [-16, -10, -4, 4, 10, 16]) {
        addMarketBooth(x, fy, -19.5, 0, idx++);
        addMarketBooth(x, fy, 19.5, Math.PI, idx++);
      }
      for (const z of [-10, -4, 4, 10]) {
        addMarketBooth(-19.5, fy, z, Math.PI * 0.5, idx++);
        addMarketBooth(19.5, fy, z, -Math.PI * 0.5, idx++);
      }
    }

    childNodes.push(scene.addNode({ name: "Artisan_And_Fonda_Stalls", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Concrete_Celosia_Screens (Iconic Zohn perforated modernist lattice walls!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Concrete_Celosia_Screens");
    const mbConc = grp.addPrimitive(matConcrete, "zohn_concrete_celosias");

    // Rhythmic modernist concrete sun-breaker & diamond-lattice celosía perimeter enclosure walls!
    for (const side of [-1, 1]) {
      for (let i = -11; i <= 11; i++) {
        const p = i * 2.0;
        // Vertical concrete sun-fins rising full height along perimeter walls (±23.6 m)
        mbConc.addBox(p, 6.2, side * 23.6, 0.18, 11.4, 0.65, colSand, { groundY: 0.28 });
        mbConc.addBox(side * 23.6, 6.2, p, 0.65, 11.4, 0.18, colSand, { groundY: 0.28 });
      }
      // Horizontal celosía cross-slats creating crisp geometric shadow lattice
      for (let y = 2.0; y <= 10.5; y += 1.7) {
        mbConc.addBox(0, y, side * 23.6, 46.0, 0.16, 0.52, colCream, { groundY: 0.28 });
        mbConc.addBox(side * 23.6, y, 0, 0.52, 0.16, 46.0, colCream, { groundY: 0.28 });
      }
    }

    childNodes.push(scene.addNode({ name: "Concrete_Celosia_Screens", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Central_Courtyard_Fountain (Iconic modernist tiered central patio fountain)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Courtyard_Fountain");
    const mbStone = grp.addPrimitive(matConcrete, "atrium_fountain_basin");
    const mbWater = grp.addPrimitive(matWater, "atrium_fountain_water_jets");

    const y0 = 0.28;
    mbStone.addLathe(
      0, y0, 0,
      [
        [5.6, 0.0], [5.6, 0.72], [5.75, 0.82], [5.15, 0.82], [5.15, 0.32],
        [1.4, 0.32], [1.2, 1.45], [2.6, 1.75], [2.75, 1.95], [2.35, 1.95],
        [0.75, 1.65], [0.55, 2.85], [1.15, 3.05], [0.0, 3.05],
      ],
      32,
      colSand,
      { groundY: y0 }
    );
    mbWater.addCylinder(0, y0 + 0.68, 0, 5.14, 5.14, 0.05, 32, colJade, { capBottom: false, groundY: y0 });
    for (let j = 0; j < 14; j++) {
      const a = (TAU * j) / 14;
      const pts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const r = 4.4 - 2.6 * t;
        pts.push([r * Math.cos(a), y0 + 0.76 + 2.4 * Math.sin(Math.PI * t) + 0.8 * t, r * Math.sin(a)]);
      }
      mbWater.addTube(pts, 0.048, 5, colCream, { groundY: y0, aoStrength: 0.08 });
    }

    childNodes.push(scene.addNode({ name: "Central_Courtyard_Fountain", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Hanging_Warm_Market_Lamps (Suspended modernist chandelier pendants!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Hanging_Warm_Market_Lamps");
    const mbMetal = grp.addPrimitive(matMetal, "pendant_lamp_cables_shades");
    const mbGlow = grp.addPrimitive(matGlow, "pendant_warm_amber_globes");

    // 25 Suspended warm modernist conical market pendant lamps hanging cleanly from parabolic vaults
    for (let ix = -2; ix <= 2; ix++) {
      for (let iz = -2; iz <= 2; iz++) {
        const lx = ix * 8.2, lz = iz * 8.2;
        const lampY = Math.abs(ix) <= 1 && Math.abs(iz) <= 1 ? 8.2 : 10.2;
        mbMetal.addCylinder(lx, lampY + 0.25, lz, 0.018, 0.018, 13.8 - lampY, 6, colConcreteDark, { groundY: lampY });
        mbMetal.addLathe(lx, lampY + 0.10, lz, [[0.48, 0.0], [0.22, 0.22], [0.08, 0.34]], 14, colTerra, { groundY: lampY });
        mbGlow.addSphere(lx, lampY, lz, 0.24, 0.26, 0.24, 7, 10, colAmber, { groundY: lampY, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Hanging_Warm_Market_Lamps", mesh: grp.index }));
  }

  scene.addNode({
    name: "AtrioSanJuan_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "I01",
      architect: "Alejandro Zohn — Mercado Libertad Interior",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "I01",
    title: "Atrio Mercado Libertad San Juan de Dios Interior",
    category: "interior",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "I01_atrio_mercado_san_juan_de_dios.glb",
    builderScript: "build_I01.mjs",
    lat: 20.67542,
    lon: -103.34048,
    catedralOffsetM: [729.8, 0.0, 143.9],
    yawDeg: 0.0,
    dimensionsM: { widthX: 48.0, heightY: 16.0, depthZ: 48.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "AtrioSanJuan_Root",
      "Terrazzo_Market_Floor",
      "Parabolic_Concrete_Shell_Roof",
      "Helical_Mezzanine_Ramps",
      "Upper_Balcony_Galleries",
      "Artisan_And_Fonda_Stalls",
      "Concrete_Celosia_Screens",
      "Central_Courtyard_Fountain",
      "Hanging_Warm_Market_Lamps",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I01_atrio_mercado_san_juan_de_dios.glb:", JSON.stringify(stats));
}

buildAtrioSanJuanDeDios();
