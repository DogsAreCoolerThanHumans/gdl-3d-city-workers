#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P32 — Pack Tinacos Calentadores Solares y Cuartos de Máquinas Azotea
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P32_pack_tinacos_calentadores_solares_cuartos_azotea.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildAzoteaTinacos() {
  const scene = new GltfSceneBuilder("P32_Pack_Tinacos_Calentadores_Solares_Cuartos_Azotea");

  const matWaterproof = scene.addMaterial("Impermeabilizante_Terracota_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matStucco = scene.addMaterial("Estuco_Pretiles_Cuarto_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matPoly = scene.addMaterial("Polietileno_Tinacos_Rotoplas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.52,
  });
  const matStainless = scene.addMaterial("Acero_Calentadores_Tuberias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matGlassTube = scene.addMaterial("Tubos_Al_Vacio_Solar", {
    baseColorFactor: [0.22, 0.20, 0.19, 1],
    metallicFactor: 0.45,
    roughnessFactor: 0.12,
  });
  const matTimber = scene.addMaterial("Madera_Pergola_Lavadero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colTerra = hexToLinear("#B7593B");
  const colCream = hexToLinear("#E6DCCB");
  const colBlackPoly = hexToLinear("#2C2A28");
  const colBeigePoly = hexToLinear("#D2C5B2");
  const colWood = hexToLinear("#C9A57C");
  const colGrey = hexToLinear("#5E5A56");
  const colSilver = hexToLinear("#D8D4CC");

  const childNodes = [];
  // Dimensions: widthX = 24 m (-12..+12), heightY = 4.8 m, depthZ = 18 m (-9..+9)

  // -------------------------------------------------------------------------
  // 1. Waterproof_Azotea_Base_Slabs (24 x 18 m terracotta & white waterproof bays)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Waterproof_Azotea_Base_Slabs");
    const mbWp = grp.addPrimitive(matWaterproof, "terracotta_waterproof_slabs");
    const mbStucco = grp.addPrimitive(matStucco, "roof_slab_substrate");

    mbStucco.addBox(0, 0.18, 0, 23.8, 0.36, 17.8, colCream, { groundY: 0.0, aoStrength: 0.28 });
    // Classic Guadalajara residential terracotta-red elastomeric waterproof roof bay (West) + cream bay (East)
    mbWp.addBox(-5.8, 0.38, 0, 11.4, 0.06, 16.8, colTerra, { groundY: 0.36 });
    mbWp.addBox(5.8, 0.38, 0, 11.4, 0.06, 16.8, colCream, { groundY: 0.36 });
    // Central dividing masonry party wall + drainage slope ridges
    mbStucco.addBox(0, 0.88, 0, 0.34, 1.02, 17.4, colCream, { groundY: 0.36 });

    childNodes.push(scene.addNode({ name: "Waterproof_Azotea_Base_Slabs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Elevated_Tinaco_Platforms (Brick & welded-steel elevated water-tank bases)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Elevated_Tinaco_Platforms");
    const mbBrick = grp.addPrimitive(matWaterproof, "brick_tinaco_pedestals");
    const mbSteel = grp.addPrimitive(matStainless, "steel_angle_iron_stands");

    // 4 Concrete/brick piers + 2 tall welded steel tripod/quad-leg elevated tinaco stands
    const brickBases = [[-8.6, -5.8], [-5.8, -5.8], [5.8, -5.8], [8.6, -5.8]];
    for (const [bx, bz] of brickBases) {
      mbBrick.addBox(bx, 0.86, bz, 1.48, 0.92, 1.48, shadeColor(colTerra, 0.86), { groundY: 0.41 });
      mbBrick.addBox(bx, 1.38, bz, 1.62, 0.12, 1.62, colCream, { groundY: 0.41 });
    }
    // 2 Tall welded angle-iron steel tinaco towers (height 1.85 m for gravity pressure!)
    for (const [sx, sz] of [[-8.6, -2.4], [8.6, -2.4]]) {
      for (const [dx, dz] of [[-0.62, -0.62], [0.62, -0.62], [0.62, 0.62], [-0.62, 0.62]]) {
        mbSteel.addCylinder(sx + dx, 0.41, sz + dz, 0.036, 0.036, 1.85, 8, colGrey, { groundY: 0.41 });
      }
      // X-bracing steel diagonals & top grating deck
      mbSteel.addTube([[sx - 0.62, 0.55, sz - 0.62], [sx + 0.62, 2.15, sz - 0.62]], 0.022, 6, colGrey, { groundY: 0.5 });
      mbSteel.addTube([[sx + 0.62, 0.55, sz + 0.62], [sx - 0.62, 2.15, sz + 0.62]], 0.022, 6, colGrey, { groundY: 0.5 });
      mbSteel.addBox(sx, 2.26, sz, 1.46, 0.08, 1.46, colGrey, { groundY: 2.0 });
    }

    childNodes.push(scene.addNode({ name: "Elevated_Tinaco_Platforms", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Ribbed_Black_Beige_Tinacos_Pipes (6 Iconic Mexican ribbed Rotoplas tinacos!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ribbed_Black_Beige_Tinacos_Pipes");
    const mbPoly = grp.addPrimitive(matPoly, "ribbed_tinacos_black_beige");
    const mbPipe = grp.addPrimitive(matStainless, "copper_cpvc_supply_piping");

    const addTinaco = (tx, y0, tz, col, scale = 1.0) => {
      // Authentic corrugated Mexican Rotoplas 1100L ribbed polyethylene water tank profile!
      const r = 0.56 * scale;
      const prof = [
        [r * 0.94, 0.00], [r * 0.98, 0.14], [r * 0.90, 0.24], [r * 1.00, 0.36],
        [r * 0.91, 0.48], [r * 1.00, 0.60], [r * 0.91, 0.72], [r * 1.00, 0.84],
        [r * 0.92, 0.96], [r * 0.98, 1.08], [r * 0.86, 1.24], [r * 0.52, 1.38],
        [r * 0.38, 1.42], [r * 0.40, 1.50], [r * 0.36, 1.54], [0.0, 1.54],
      ];
      mbPoly.addLathe(tx, y0, tz, prof.map(([rad, h]) => [rad, h * scale]), 44, col, { groundY: y0, aoStrength: 0.28 });
      // Vent gooseneck pipe (jarro de aire) + inline brass shutoff valve + filter cartridge + discharge manifold!
      mbPipe.addTube([
        [tx + r * 0.85, y0 + 0.18, tz],
        [tx + r + 0.22, y0 + 0.18, tz],
        [tx + r + 0.22, y0 + 1.85 * scale, tz],
        [tx + r + 0.36, y0 + 1.92 * scale, tz],
        [tx + r + 0.44, y0 + 1.78 * scale, tz],
      ], 0.024, 14, colSilver, { groundY: y0 });
      mbPipe.addTube([[tx + r + 0.22, y0 + 0.18, tz], [tx + r + 0.22, 0.46, tz], [tx + r + 0.22, 0.46, tz + 1.85]], 0.024, 14, colSilver, {
        groundY: 0.4,
      });
      // Inline sediment filter canister & shutoff handwheel on outlet pipe
      mbPoly.addCylinder(tx + r + 0.22, y0 + 0.32, tz + 0.12, 0.075, 0.075, 0.26, 16, colTerra, { groundY: y0 });
      mbPipe.addRing(tx + r + 0.22, y0 + 0.18, tz + 0.16, 0.04, 0.06, 0.02, 14, colTerra, { groundY: y0 });
    };

    // 6 Tinacos (alternating matte black & beige Tricapa!) perched on pedestals & steel towers (plus 2 on penthouse roof!)
    addTinaco(-8.6, 1.44, -5.8, colBlackPoly, 1.04);
    addTinaco(-5.8, 1.44, -5.8, colBeigePoly, 0.96);
    addTinaco(5.8, 1.44, -5.8, colBeigePoly, 1.02);
    addTinaco(8.6, 1.44, -5.8, colBlackPoly, 0.98);
    addTinaco(-8.6, 2.30, -2.4, colBeigePoly, 1.00);
    addTinaco(8.6, 2.30, -2.4, colBlackPoly, 1.00);

    childNodes.push(scene.addNode({ name: "Ribbed_Black_Beige_Tinacos_Pipes", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. EvacuatedTube_Solar_WaterHeaters (4 Full 18-tube stainless solar heaters!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("EvacuatedTube_Solar_WaterHeaters");
    const mbSteel = grp.addPrimitive(matStainless, "solar_heater_tanks_frames");
    const mbGlass = grp.addPrimitive(matGlassTube, "evacuated_borosilicate_tubes");

    // 6 Authentic Mexican 24-tube evacuated-tube solar water heaters (calentadores solares de gravedad!)
    const heaters = [[-8.4, 2.8], [-5.2, 2.8], [-2.0, 2.8], [2.0, 2.8], [5.2, 2.8], [8.4, 2.8]];
    for (const [hx, hz] of heaters) {
      mbSteel.addTube([[hx - 1.05, 1.56, hz - 0.72], [hx + 1.05, 1.56, hz - 0.72]], 0.24, 28, colSilver, { groundY: 1.0 });
      mbSteel.addSphere(hx - 1.05, 1.56, hz - 0.72, 0.08, 0.24, 0.24, 10, 18, colGrey, { groundY: 1.0 });
      mbSteel.addSphere(hx + 1.05, 1.56, hz - 0.72, 0.08, 0.24, 0.24, 10, 18, colGrey, { groundY: 1.0 });
      mbSteel.addCylinder(hx, 1.78, hz - 0.72, 0.016, 0.016, 0.55, 12, colSilver, { groundY: 1.5 });
      for (const sx of [-0.95, 0.95]) {
        mbSteel.addCylinder(hx + sx, 0.41, hz - 0.72, 0.025, 0.025, 1.05, 12, colGrey, { groundY: 0.41 });
        mbSteel.addTube([[hx + sx, 1.38, hz - 0.72], [hx + sx, 0.44, hz + 0.95]], 0.022, 10, colGrey, { groundY: 0.41 });
        mbSteel.addTube([[hx + sx, 0.44, hz - 0.72], [hx + sx, 0.44, hz + 0.95]], 0.020, 10, colGrey, { groundY: 0.41 });
      }
      mbSteel.addBox(hx, 0.48, hz + 0.95, 2.02, 0.08, 0.14, colSilver, { groundY: 0.41 });
      // 24 High-detail borosilicate evacuated glass tubes + silicone sealing collar rings!
      for (let t = 0; t < 24; t++) {
        const tx = hx - 0.94 + (1.88 * t) / 23;
        mbGlass.addTube([[tx, 1.40, hz - 0.62], [tx, 0.52, hz + 0.92]], 0.026, 12, colBlackPoly, { groundY: 0.45 });
        mbSteel.addRing(tx, 1.38, hz - 0.60, 0.024, 0.036, 0.025, 10, colTerra, { groundY: 1.2 });
      }
    }

    childNodes.push(scene.addNode({ name: "EvacuatedTube_Solar_WaterHeaters", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Stairwell_Machine_Penthouses (Twin stucco cubo de escalera penthouses!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stairwell_Machine_Penthouses");
    const mbStucco = grp.addPrimitive(matStucco, "stairwell_penthouses_stucco");
    const mbSteel = grp.addPrimitive(matStainless, "penthouse_doors_and_ac_units");

    // Two residential stairwell access & elevator machine room penthouses (cubo de escalera, Y = 0.41..3.35 m)
    for (const [px, pz] of [[-2.6, -5.2], [2.6, -5.2]]) {
      mbStucco.addBox(px, 1.85, pz, 3.8, 2.88, 4.4, colCream, { groundY: 0.41, aoStrength: 0.28 });
      mbStucco.addBox(px, 3.34, pz, 4.1, 0.18, 4.7, colTerra, { groundY: 3.0 });
      // Recessed metallic roof access door + small louvered ventilation window
      mbSteel.addBox(px, 1.48, pz + 2.22, 0.96, 2.12, 0.08, colGrey, { groundY: 0.41 });
      mbSteel.addBox(px, 2.45, pz - 2.22, 1.45, 0.65, 0.08, colGrey, { groundY: 2.0 });
      // Roof-mounted mini-split inverter AC condenser perched beside penthouse!
      mbSteel.addBox(px + (px < 0 ? -2.35 : 2.35), 0.78, pz + 0.5, 0.72, 0.64, 0.36, colSilver, { groundY: 0.41 });
      mbSteel.addRing(px + (px < 0 ? -2.35 : 2.35), 0.80, pz + 0.70, 0.14, 0.22, 0.04, 16, colBlackPoly, { groundY: 0.5 });
    }
    // Bonus tinaco mounted atop the West stairwell penthouse + 2 more residential tinacos on East penthouse!
    mbSteel.addLathe(-2.6, 3.42, -5.2, [[0.52, 0.0], [0.55, 0.35], [0.50, 0.55], [0.55, 0.85], [0.46, 1.15], [0.22, 1.32], [0.0, 1.34]], 36, colBlackPoly, {
      groundY: 3.4,
    });
    mbSteel.addLathe(2.6, 3.42, -5.2, [[0.52, 0.0], [0.55, 0.35], [0.50, 0.55], [0.55, 0.85], [0.46, 1.15], [0.22, 1.32], [0.0, 1.34]], 36, colBeigePoly, {
      groundY: 3.4,
    });
    // 4 Rooftop Yagi TV/Wi-Fi mast antennas + 4 whirlybird roof vents & 2 acrylic skylight domes!
    for (const [ax, az] of [[-10.2, -7.2], [10.2, -7.2], [-10.2, 7.2], [10.2, 7.2]]) {
      mbSteel.addCylinder(ax, 1.40, az, 0.024, 0.018, 2.85, 14, colSilver, { groundY: 1.4 });
      for (let d = 0; d < 8; d++) {
        mbSteel.addTube([[ax - 0.44 + d * 0.03, 3.95, az - 0.56 + d * 0.16], [ax + 0.44 - d * 0.03, 3.95, az - 0.56 + d * 0.16]], 0.010, 8, colSilver, {
          groundY: 3.5,
        });
      }
      // Classic spinning aluminum rooftop ventilator turbine (extractor eólico)
      mbSteel.addCylinder(ax * 0.48, 0.41, az * 0.92, 0.20, 0.18, 0.34, 18, colSilver, { groundY: 0.41 });
      mbSteel.addSphere(ax * 0.48, 0.88, az * 0.92, 0.28, 0.22, 0.28, 12, 18, colSilver, { groundY: 0.7 });
    }

    childNodes.push(scene.addNode({ name: "Stairwell_Machine_Penthouses", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Laundry_Pergolas_And_Parapets (Patio de servicio lavadero + perimeter walls)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Laundry_Pergolas_And_Parapets");
    const mbStucco = grp.addPrimitive(matStucco, "azotea_parapets_and_lavaderos");
    const mbWood = grp.addPrimitive(matTimber, "laundry_shade_pergolas");
    const mbSteel = grp.addPrimitive(matStainless, "clotheslines_and_tv_antennas");

    // Perimeter 0.95 m residential stucco parapet walls with terracotta coping
    for (const sz of [-8.75, 8.75]) {
      mbStucco.addBox(0, 0.88, sz, 23.8, 0.96, 0.28, colCream, { groundY: 0.41 });
      mbStucco.addBox(0, 1.40, sz, 23.9, 0.08, 0.34, colTerra, { groundY: 1.0 });
    }
    for (const sx of [-11.75, 11.75]) {
      mbStucco.addBox(sx, 0.88, 0, 0.28, 0.96, 17.4, colCream, { groundY: 0.41 });
      mbStucco.addBox(sx, 1.40, 0, 0.34, 0.08, 17.5, colTerra, { groundY: 1.0 });
    }
    // Two authentic Mexican rooftop laundry shade pergolas (cuarto de lavado) with concrete lavaderos & clotheslines!
    for (const sx of [-6.8, 6.8]) {
      const pz = 6.6;
      for (const [cx, cz] of [[sx - 2.2, pz - 1.4], [sx + 2.2, pz - 1.4], [sx + 2.2, pz + 1.4], [sx - 2.2, pz + 1.4]]) {
        mbWood.addBox(cx, 1.56, cz, 0.14, 2.30, 0.14, colWood, { groundY: 0.41 });
      }
      for (let s = 0; s < 10; s++) {
        mbWood.addBox(sx - 2.25 + s * 0.50, 2.76, pz, 0.10, 0.16, 3.2, colWood, { groundY: 2.5 });
      }
      // Classic concrete Mexican scrubbing sink (lavadero) with corrugated washboard & water basin
      mbStucco.addBox(sx - 0.85, 0.84, pz, 0.96, 0.86, 0.68, colSilver, { groundY: 0.41 });
      // Galvanized clothesline T-posts + 3 taut drying lines
      for (const lx of [sx - 1.8, sx + 1.8]) {
        mbSteel.addCylinder(lx, 0.41, pz - 2.2, 0.024, 0.024, 1.75, 8, colGrey, { groundY: 0.41 });
      }
      for (const dy of [1.95, 2.08]) {
        mbSteel.addTube([[sx - 1.8, dy, pz - 2.2], [sx + 1.8, dy, pz - 2.2]], 0.008, 5, colSilver, { groundY: 1.8 });
      }
    }

    childNodes.push(scene.addNode({ name: "Laundry_Pergolas_And_Parapets", mesh: grp.index }));
  }

  scene.addNode({
    name: "AzoteaTinacos_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P32",
      packType: "Guadalajara Residential Azotea Tinacos & Solar Water Heaters Kit",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P32",
    title: "Pack Tinacos Calentadores Solares y Cuartos de Maquinas Azotea",
    category: "props",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "P32_pack_tinacos_calentadores_solares_cuartos_azotea.glb",
    builderScript: "build_P32.mjs",
    lat: 20.67275,
    lon: -103.42625,
    catedralOffsetM: [-8187.2, 0.0, 439.5],
    yawDeg: 0.0,
    dimensionsM: { widthX: 24.0, heightY: 4.8, depthZ: 18.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "AzoteaTinacos_Root",
      "Waterproof_Azotea_Base_Slabs",
      "Elevated_Tinaco_Platforms",
      "Ribbed_Black_Beige_Tinacos_Pipes",
      "EvacuatedTube_Solar_WaterHeaters",
      "Stairwell_Machine_Penthouses",
      "Laundry_Pergolas_And_Parapets",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P32_pack_tinacos_calentadores_solares_cuartos_azotea.glb:", JSON.stringify(stats));
}

buildAzoteaTinacos();
