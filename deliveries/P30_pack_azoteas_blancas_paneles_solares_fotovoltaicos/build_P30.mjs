#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P30 — Pack Azoteas Blancas Reflectivas con Paneles Solares Fotovoltaicos
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P30_pack_azoteas_blancas_paneles_solares_fotovoltaicos.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildAzoteasSolares() {
  const scene = new GltfSceneBuilder("P30_Pack_Azoteas_Blancas_Paneles_Solares");

  const matElastomer = scene.addMaterial("Impermeabilizante_Blanco_Reflectivo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.62,
  });
  const matConcrete = scene.addMaterial("Pretil_Concreto_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.84,
  });
  const matSolarCell = scene.addMaterial("Celda_Fotovoltaica_Monocristalina", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.14,
  });
  const matAluminum = scene.addMaterial("Aluminio_Anodizado_Racks", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  });
  const matGlass = scene.addMaterial("Domo_Acrilico_Tragaluz", {
    baseColorFactor: [0.90, 0.90, 0.84, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matAccent = scene.addMaterial("Gabinetes_Inversor_Naranja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.30,
    roughnessFactor: 0.42,
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colWhite = hexToLinear("#F2EFE9");
  const colOffWhite = hexToLinear("#E0DBD2");
  const colCellDark = hexToLinear("#35373A");
  const colCellMid = hexToLinear("#52555A");
  const colAlum = hexToLinear("#C4BCB0");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // Dimensions: widthX = 30 m (-15..+15), heightY = 3.6 m, depthZ = 22 m (-11..+11)

  // -------------------------------------------------------------------------
  // 1. White_Reflective_Waterproof_Decks (30 x 22 m pitched white elastomer decks!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("White_Reflective_Waterproof_Decks");
    const mbDeck = grp.addPrimitive(matElastomer, "white_elastomeric_roof_decks");
    const mbConc = grp.addPrimitive(matConcrete, "roof_drain_scuppers_slabs");

    // Structural concrete roof slab resting cleanly at Y = 0.000 -> 0.45 m
    mbConc.addBox(0, 0.225, 0, 29.8, 0.45, 21.8, colOffWhite, { groundY: 0.0, aoStrength: 0.28 });
    // Two modular white reflective elastomeric waterproofed bays with subtle drainage crown & scupper sumps
    mbDeck.addBox(-7.4, 0.48, 0, 14.2, 0.08, 20.6, colWhite, { groundY: 0.45 });
    mbDeck.addBox(7.4, 0.48, 0, 14.2, 0.08, 20.6, shadeColor(colWhite, 0.98), { groundY: 0.45 });
    // Expansion joint flashing strips & recessed stainless rainwater drain sumps
    mbConc.addBox(0, 0.54, 0, 0.36, 0.14, 20.8, colAlum, { groundY: 0.45 });
    for (const [dx, dz] of [[-13.6, -9.8], [-13.6, 9.8], [13.6, -9.8], [13.6, 9.8]]) {
      mbConc.addRing(dx, 0.50, dz, 0.14, 0.24, 0.06, 16, colCellMid, { groundY: 0.48 });
    }
    // Rubberized maintenance anti-slip walkway mats threading cleanly between solar rows
    for (const wz of [-8.8, 0.0, 8.8]) {
      mbConc.addBox(0, 0.535, wz, 27.6, 0.03, 0.88, colCellMid, { groundY: 0.50 });
    }

    childNodes.push(scene.addNode({ name: "White_Reflective_Waterproof_Decks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Perimeter_Parapet_Walls_Railings (Stucco parapets, metal coping & safety rails)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Perimeter_Parapet_Walls_Railings");
    const mbWall = grp.addPrimitive(matConcrete, "roof_parapet_walls");
    const mbAlum = grp.addPrimitive(matAluminum, "parapet_coping_and_guardrails");

    // Continuous 0.95 m stucco perimeter parapet walls + galvanized steel coping flashing
    for (const sz of [-10.75, 10.75]) {
      mbWall.addBox(0, 0.92, sz, 29.8, 0.96, 0.34, colOffWhite, { groundY: 0.45 });
      mbAlum.addBox(0, 1.42, sz, 29.9, 0.08, 0.42, colAlum, { groundY: 1.0 });
    }
    for (const sx of [-14.75, 14.75]) {
      mbWall.addBox(sx, 0.92, 0, 0.34, 0.96, 21.2, colOffWhite, { groundY: 0.45 });
      mbAlum.addBox(sx, 1.42, 0, 0.42, 0.08, 21.3, colAlum, { groundY: 1.0 });
    }
    // Perimeter tubular aluminum OSHA maintenance safety railings rising to Y = 2.05 m!
    for (const ry of [1.72, 2.04]) {
      mbAlum.addTube([[-14.5, ry, -10.5], [14.5, ry, -10.5], [14.5, ry, 10.5], [-14.5, ry, 10.5], [-14.5, ry, -10.5]], 0.032, 8, colAlum, {
        groundY: 1.4,
      });
    }
    for (let x = -14; x <= 14; x += 2.8) {
      for (const sz of [-10.5, 10.5]) {
        mbAlum.addCylinder(x, 1.44, sz, 0.024, 0.024, 0.62, 8, colAlum, { groundY: 1.4 });
      }
    }
    for (let z = -8.4; z <= 8.4; z += 2.8) {
      for (const sx of [-14.5, 14.5]) {
        mbAlum.addCylinder(sx, 1.44, z, 0.024, 0.024, 0.62, 8, colAlum, { groundY: 1.4 });
      }
    }

    childNodes.push(scene.addNode({ name: "Perimeter_Parapet_Walls_Railings", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Photovoltaic_Solar_Panel_Banks (64 High-detail monocrystalline 720W solar panels!)
  // -------------------------------------------------------------------------
  const panelCenters = [];
  {
    const grp = scene.createMeshGroup("Photovoltaic_Solar_Panel_Banks");
    const mbCell = grp.addPrimitive(matSolarCell, "solar_panel_monocrystalline_cells");
    const mbFrame = grp.addPrimitive(matAluminum, "solar_panel_anodized_frames");

    // 4 South-tilted commercial solar array rows x 16 panels/row = 64 panels (each 1.32 x 2.28 m, 20-deg tilt!)
    const rowZs = [-6.8, -2.6, 2.6, 6.8];
    const tilt = 0.34; // ~20 deg optimal Guadalajara/Zapopan latitude tilt!
    const ct = Math.cos(tilt), st = Math.sin(tilt);

    for (let r = 0; r < rowZs.length; r++) {
      const rz = rowZs[r];
      for (let i = 0; i < 16; i++) {
        const px = -12.6 + i * 1.68;
        // Leave central skylight gallery open on middle rows
        if ((r === 1 || r === 2) && Math.abs(px) < 2.2) continue;
        panelCenters.push([px, rz]);

        const pw = 1.54, pd = 2.15;
        const yMid = 1.15;
        const zFront = rz + (pd * 0.5) * ct, yFront = yMid - (pd * 0.5) * st;
        const zBack = rz - (pd * 0.5) * ct, yBack = yMid + (pd * 0.5) * st;
        // Anodized aluminum perimeter panel frame (4 tubular rails)
        mbFrame.addTube([
          [px - pw * 0.5, yFront, zFront],
          [px + pw * 0.5, yFront, zFront],
          [px + pw * 0.5, yBack, zBack],
          [px - pw * 0.5, yBack, zBack],
          [px - pw * 0.5, yFront, zFront],
        ], 0.032, 8, colAlum, { groundY: 0.5 });

        // High-density monocrystalline silicon half-cut cell grid (4x8 sub-cells + silver busbar ribs!)
        const subCols = 4, subRows = 8;
        for (let sc = 0; sc < subCols; sc++) {
          const x0 = px - pw * 0.47 + (pw * 0.94 * sc) / subCols;
          const x1 = px - pw * 0.47 + (pw * 0.94 * (sc + 1)) / subCols - 0.020;
          for (let sr = 0; sr < subRows; sr++) {
            const u0 = sr / subRows, u1 = (sr + 1) / subRows - 0.016;
            const za = zFront + (zBack - zFront) * u0, ya = yFront + (yBack - yFront) * u0 + 0.015;
            const zb = zFront + (zBack - zFront) * u1, yb = yFront + (yBack - yFront) * u1 + 0.015;
            mbCell.addFlatQuad([x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], (sc + sr) % 2 === 0 ? colCellDark : colCellMid, {
              groundY: 0.5,
              aoStrength: 0.14,
            });
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Photovoltaic_Solar_Panel_Banks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Aluminum_Ballast_Tilt_Racks (Tilted A-frame strut racks + concrete ballast blocks!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Aluminum_Ballast_Tilt_Racks");
    const mbAlum = grp.addPrimitive(matAluminum, "aluminum_tilt_racks_rails");
    const mbConc = grp.addPrimitive(matConcrete, "concrete_ballast_blocks");

    for (const [px, rz] of panelCenters) {
      // Concrete wind-ballast anchor blocks resting cleanly on elastomer deck (Y = 0.52 m)
      for (const dz of [-0.88, 0.88]) {
        mbConc.addBox(px, 0.62, rz + dz, 0.42, 0.20, 0.28, colOffWhite, { groundY: 0.52 });
      }
      // Front short leg, tall rear leg, diagonal wind brace, mounting rail clamps & microinverter!
      mbAlum.addCylinder(px - 0.45, 0.52, rz + 0.85, 0.026, 0.026, 0.30, 16, colAlum, { groundY: 0.52 });
      mbAlum.addCylinder(px + 0.45, 0.52, rz + 0.85, 0.026, 0.026, 0.30, 16, colAlum, { groundY: 0.52 });
      mbAlum.addCylinder(px - 0.45, 0.52, rz - 0.85, 0.028, 0.028, 1.02, 16, colAlum, { groundY: 0.52 });
      mbAlum.addCylinder(px + 0.45, 0.52, rz - 0.85, 0.028, 0.028, 1.02, 16, colAlum, { groundY: 0.52 });
      mbAlum.addTube([[px - 0.45, 0.64, rz + 0.85], [px - 0.45, 1.48, rz - 0.85]], 0.022, 12, colAlum, { groundY: 0.52 });
      mbAlum.addTube([[px + 0.45, 0.64, rz + 0.85], [px + 0.45, 1.48, rz - 0.85]], 0.022, 12, colAlum, { groundY: 0.52 });
      mbAlum.addTube([[px - 0.52, 1.08, rz - 0.45], [px + 0.52, 1.08, rz - 0.45]], 0.018, 12, colAlum, { groundY: 0.52 });
      mbAlum.addTube([[px - 0.52, 0.78, rz + 0.45], [px + 0.52, 0.78, rz + 0.45]], 0.018, 10, colAlum, { groundY: 0.52 });
      mbConc.addBox(px, 1.02, rz - 0.45, 0.24, 0.08, 0.18, colCellMid, { groundY: 0.8 });
    }

    childNodes.push(scene.addNode({ name: "Aluminum_Ballast_Tilt_Racks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Inverter_Boxes_Cable_Trays (String inverters, AC disconnects & conduit trays!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Inverter_Boxes_Cable_Trays");
    const mbAlum = grp.addPrimitive(matAluminum, "galvanized_cable_trays_conduits");
    const mbInv = grp.addPrimitive(matAccent, "solar_string_inverter_cabinets");

    // Galvanized ladder cable trays running down central maintenance spine & feeding all 4 array rows
    mbAlum.addBox(0, 0.62, 0, 0.42, 0.08, 18.2, colAlum, { groundY: 0.52 });
    for (const rz of [-6.8, -2.6, 2.6, 6.8]) {
      mbAlum.addBox(0, 0.60, rz - 1.15, 26.8, 0.06, 0.24, colAlum, { groundY: 0.52 });
    }
    // 4 Commercial three-phase solar string inverter cabinets mounted on steel H-rack at North edge (Z = -9.6 m)
    for (let i = 0; i < 4; i++) {
      const ix = -3.6 + i * 2.4;
      mbAlum.addCylinder(ix - 0.35, 0.52, -9.6, 0.04, 0.04, 1.65, 8, colAlum, { groundY: 0.52 });
      mbAlum.addCylinder(ix + 0.35, 0.52, -9.6, 0.04, 0.04, 1.65, 8, colAlum, { groundY: 0.52 });
      mbInv.addBox(ix, 1.45, -9.55, 0.72, 0.88, 0.36, i % 2 === 0 ? colOrange : colGold, { groundY: 0.8 });
      mbAlum.addBox(ix, 1.45, -9.35, 0.56, 0.68, 0.04, colWhite, { groundY: 0.8 });
      // Rigid steel conduit drop pipe from inverter into central cable tray
      mbAlum.addTube([[ix, 1.02, -9.55], [ix, 0.64, -9.55], [ix, 0.64, -8.8]], 0.025, 6, colAlum, { groundY: 0.52 });
    }

    childNodes.push(scene.addNode({ name: "Inverter_Boxes_Cable_Trays", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Glazed_Skylight_Curbs (Architectural barrel & pyramidal glazed skylights!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Glazed_Skylight_Curbs");
    const mbConc = grp.addPrimitive(matConcrete, "skylight_curb_bases");
    const mbAlum = grp.addPrimitive(matAluminum, "skylight_mullion_frames");
    const mbGlass = grp.addPrimitive(matGlass, "skylight_glazed_domes");

    // 6 Commercial architectural glazed skylight monitors + perimeter stainless inspection vents!
    for (const [sx, sz] of [[0, -2.6], [0, 2.6], [-13.4, 0.0], [13.4, 0.0]]) {
      mbConc.addBox(sx, 0.82, sz, sx === 0 ? 3.8 : 1.8, 0.64, sx === 0 ? 3.6 : 2.6, colOffWhite, { groundY: 0.52 });
      const rSky = sx === 0 ? 2.55 : 1.35;
      mbGlass.addLathe(sx, 1.14, sz, [[rSky, 0.0], [rSky * 0.65, 0.85], [rSky * 0.30, 1.55], [0.0, sx === 0 ? 2.05 : 1.25]], 12, colWhite, {
        phase: Math.PI / 4,
        groundY: 1.1,
      });
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI * 2 * k) / 8;
        mbAlum.addTube([[sx + rSky * Math.cos(a), 1.14, sz + rSky * Math.sin(a)], [sx, 1.14 + (sx === 0 ? 2.08 : 1.28), sz]], 0.045, 10, colCellDark, {
          groundY: 1.1,
        });
      }
      mbAlum.addSphere(sx, 1.14 + (sx === 0 ? 2.14 : 1.34), sz, 0.14, 0.14, 0.14, 10, 14, colGold, { groundY: 2.0 });
    }
    // 8 Rooftop HVAC & exhaust mushroom ventilator hoods along North & South parapet aisles
    for (const sx of [-11, -6, 6, 11]) {
      for (const sz of [-9.4, 9.4]) {
        mbAlum.addCylinder(sx, 0.52, sz, 0.24, 0.22, 0.42, 18, colAlum, { groundY: 0.52 });
        mbAlum.addLathe(sx, 0.94, sz, [[0.38, 0.0], [0.30, 0.18], [0.12, 0.28], [0.0, 0.30]], 20, colCellDark, { groundY: 0.9 });
      }
    }

    childNodes.push(scene.addNode({ name: "Glazed_Skylight_Curbs", mesh: grp.index }));
  }

  scene.addNode({
    name: "AzoteasSolares_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P30",
      packType: "Zapopan Commercial White Elastomeric & PV Solar Rooftop Kit",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P30",
    title: "Pack Azoteas Blancas Reflectivas con Paneles Solares Fotovoltaicos",
    category: "props",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "P30_pack_azoteas_blancas_paneles_solares_fotovoltaicos.glb",
    builderScript: "build_P30.mjs",
    lat: 20.67415,
    lon: -103.42295,
    catedralOffsetM: [-7844.2, 0.0, 284.5],
    yawDeg: 0.0,
    dimensionsM: { widthX: 30.0, heightY: 3.6, depthZ: 22.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "AzoteasSolares_Root",
      "White_Reflective_Waterproof_Decks",
      "Perimeter_Parapet_Walls_Railings",
      "Photovoltaic_Solar_Panel_Banks",
      "Aluminum_Ballast_Tilt_Racks",
      "Inverter_Boxes_Cable_Trays",
      "Glazed_Skylight_Curbs",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P30_pack_azoteas_blancas_paneles_solares_fotovoltaicos.glb:", JSON.stringify(stats));
}

buildAzoteasSolares();
