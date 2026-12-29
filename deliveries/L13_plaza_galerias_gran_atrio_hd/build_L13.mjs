#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L13 — Plaza Galerías Gran Atrio & Domo Comercial
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Av. Rafael Sanzio & Vallarta, Zapopan, Jalisco):
 *   - Grounded 140 x 110 m travertine/cantera commercial plinth & landscaped entrance plaza
 *     (Y = 0.000 m) with stepped approach stairs, raised stone planters & sculpted avenue palms
 *   - Sweeping elliptical/barrel curved skylight steel-ribbed glass dome spanning the grand
 *     central atrium with radial structural trusses, longitudinal purlins & clerestory crown
 *   - Two-tier perimeter retail mezzanine galleries with fluted travertine columns, glass &
 *     brass balustrades, bridge walkways, escalators & recessed illuminated boutique bays
 *   - Monumental stone colonnade main portico facade facing South (+Z) with deep arched
 *     entry bays, cantilevered steel-and-glass awning, & warm amber cornice uplights
 *   - Central circular atrium fountain court with tiered travertine water basin, arched water
 *     jets, food-court terrace tables, parasols & indoor atrium palms
 *   - Grand 24 m illuminated exterior Plaza Galerías architectural sign pylon at plaza forecourt
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L13_plaza_galerias_gran_atrio_hd.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPlazaGalerias() {
  const scene = new GltfSceneBuilder("L13_Plaza_Galerias_Gran_Atrio_HD");

  // PBR Materials
  const matTravertine = scene.addMaterial("Travertino_Galerias_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matCantera = scene.addMaterial("Cantera_Calida_Atrio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matSteel = scene.addMaterial("Acero_Domo_Galerias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.34,
  });
  const matBrass = scene.addMaterial("Laton_Barandales_Galerias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matGlass = scene.addMaterial("Cristal_Domo_Atrio", {
    baseColorFactor: [0.90, 0.88, 0.80, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Palmas_Y_Jardineras", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
  });
  const matGlow = scene.addMaterial("Iluminacion_Ambar_Galerias", {
    baseColorFactor: [1, 0.88, 0.58, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.52, 0.10],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCream = hexToLinear("#E5D8C5");
  const colSand = hexToLinear("#C7A882");
  const colDarkSteel = hexToLinear("#3A3632");
  const colOrange = hexToLinear("#FF6B00");
  const colStoneMid = hexToLinear("#8C7D6B");
  const colGold = hexToLinear("#D8914E");
  const colPalmGreen = hexToLinear("#2D6A4F");
  const colPalmLight = hexToLinear("#468255");
  const colWaterJade = hexToLinear("#4E7D6E");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Helper: sculpted Zapopan avenue palm tree (ringed trunk + 8 arched fronds)
  const addPalmTree = (mbTrunk, mbLeaf, px, y0, pz, h) => {
    mbTrunk.addCylinder(px, y0, pz, 0.34, 0.20, h, 8, colStoneMid, { rings: 3, groundY: y0, aoStrength: 0.32 });
    const crownY = y0 + h;
    for (let f = 0; f < 8; f++) {
      const a = (TAU * f) / 8 + (px + pz) * 0.1;
      const reach = 2.6 + (f % 2) * 0.5;
      const pts = [
        [px, crownY, pz],
        [px + reach * 0.48 * Math.cos(a), crownY + 1.05, pz + reach * 0.48 * Math.sin(a)],
        [px + reach * Math.cos(a), crownY - 0.15, pz + reach * Math.sin(a)],
      ];
      mbLeaf.addTube(pts, 0.18, 5, f % 2 === 0 ? colPalmGreen : colPalmLight, { groundY: y0, aoStrength: 0.18 });
    }
  };

  // -------------------------------------------------------------------------
  // 1. Exterior_Plinth_And_Plaza (138 x 108 m grounded strictly at Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Exterior_Plinth_And_Plaza");
    const mbStone = grp.addPrimitive(matCantera, "plaza_deck_steps_planters");
    const mbLeaf = grp.addPrimitive(matFoliage, "plaza_palm_fronds");

    // Full commercial estate sidewalk deck resting strictly at Y = 0.000 m
    mbStone.addBox(0, 0.16, 0, 138.0, 0.32, 108.0, colStoneMid, { groundY: 0.0, aoStrength: 0.26 });
    // Raised travertine mall platform (Y = 0.32 -> 0.96 m)
    mbStone.addBox(0, 0.64, -4.0, 124.0, 0.64, 86.0, colCream, { groundY: 0.0, aoStrength: 0.28 });

    // Grand South entrance terraced promenade stairs (Z = +39..+47 m)
    for (let s = 0; s < 4; s++) {
      mbStone.addBox(0, 0.40 + s * 0.16, 42.2 - s * 0.85, 44.0 - s * 1.4, 0.16, 1.05, shadeColor(colCream, 0.94 + s * 0.02), {
        groundY: 0.0,
        aoStrength: 0.24,
      });
    }

    // 10 Sculpted travertine palm planter islands lining the South plaza & side walkways
    const palmCoords = [
      [-48, 46], [-34, 46], [-24, 46], [24, 46], [34, 46], [48, 46],
      [-64, -18], [-64, 14], [64, -18], [64, 14],
    ];
    for (const [px, pz] of palmCoords) {
      mbStone.addLathe(px, 0.32, pz, [[2.35, 0.0], [2.35, 0.68], [2.48, 0.78], [1.95, 0.78], [1.95, 0.56], [0.0, 0.56]], 12, colSand, {
        groundY: 0.32,
        aoStrength: 0.28,
      });
      addPalmTree(mbStone, mbLeaf, px, 0.88, pz, 7.2 + ((Math.abs(px) % 3) * 0.8));
    }

    // Decorative radial stone inlay rings on the South forecourt promenade
    mbStone.addRing(0, 0.32, 46.5, 5.5, 7.2, 0.04, 36, colSand, { groundY: 0.32 });
    mbStone.addRing(0, 0.32, 46.5, 10.5, 11.4, 0.04, 48, colCream, { groundY: 0.32 });

    childNodes.push(scene.addNode({ name: "Exterior_Plinth_And_Plaza", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Curved_Skylight_Rib_Dome (Iconic sweeping barrel + elliptical atrium dome)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Curved_Skylight_Rib_Dome");
    const mbSteel = grp.addPrimitive(matSteel, "skylight_curved_steel_ribs");
    const mbGlass = grp.addPrimitive(matGlass, "skylight_glazed_vault_panels");
    const mbBrass = grp.addPrimitive(matBrass, "skylight_crown_lantern");

    const springY = 15.6;
    // Central grand elliptical glass-and-steel atrium cupola (rx = 26 m, rz = 20 m, apex Y = 25.8 m)
    const rxD = 26.0;
    const rzD = 20.0;
    const domeH = 9.8;
    const radialRibs = 24;
    const latRings = 7;

    // Drum tension ring curb resting on atrium roof deck
    for (let i = 0; i < radialRibs; i++) {
      const a0 = (TAU * i) / radialRibs;
      const a1 = (TAU * (i + 1)) / radialRibs;
      mbSteel.addTube(
        [[rxD * Math.cos(a0), springY, -4.0 + rzD * Math.sin(a0)], [rxD * Math.cos(a1), springY, -4.0 + rzD * Math.sin(a1)]],
        0.48,
        6,
        colDarkSteel,
        { groundY: 14.0 }
      );
    }

    // 24 Curved steel meridian arch trusses + glazed skylight panels
    for (let k = 0; k < radialRibs; k++) {
      const a0 = (TAU * k) / radialRibs;
      const a1 = (TAU * (k + 1)) / radialRibs;
      const ribPts = [];
      for (let r = 0; r <= latRings; r++) {
        const th = (Math.PI * 0.44 * r) / latRings;
        const cf = Math.cos(th);
        const sf = Math.sin(th);
        ribPts.push([rxD * cf * Math.cos(a0), springY + domeH * sf, -4.0 + rzD * cf * Math.sin(a0)]);
      }
      mbSteel.addTube(ribPts, 0.28, 6, colDarkSteel, { groundY: 14.0, aoStrength: 0.22 });

      // Faceted glass skylight panes between consecutive curved ribs
      for (let r = 0; r < latRings; r++) {
        const th0 = (Math.PI * 0.44 * r) / latRings;
        const th1 = (Math.PI * 0.44 * (r + 1)) / latRings;
        const p00 = [rxD * Math.cos(th0) * Math.cos(a0), springY + domeH * Math.sin(th0), -4.0 + rzD * Math.cos(th0) * Math.sin(a0)];
        const p10 = [rxD * Math.cos(th0) * Math.cos(a1), springY + domeH * Math.sin(th0), -4.0 + rzD * Math.cos(th0) * Math.sin(a1)];
        const p11 = [rxD * Math.cos(th1) * Math.cos(a1), springY + domeH * Math.sin(th1), -4.0 + rzD * Math.cos(th1) * Math.sin(a1)];
        const p01 = [rxD * Math.cos(th1) * Math.cos(a0), springY + domeH * Math.sin(th1), -4.0 + rzD * Math.cos(th1) * Math.sin(a0)];
        mbGlass.addFlatQuad(p00, p10, p11, p01, colCream, { groundY: 14.0, aoStrength: 0.14 });
      }
    }

    // Concentric horizontal steel purlin rings tying the skylight dome ribs
    for (let r = 1; r <= latRings; r++) {
      const th = (Math.PI * 0.44 * r) / latRings;
      const cf = Math.cos(th);
      const y = springY + domeH * Math.sin(th);
      const pts = [];
      for (let i = 0; i <= 32; i++) {
        const a = (TAU * i) / 32;
        pts.push([rxD * cf * Math.cos(a), y, -4.0 + rzD * cf * Math.sin(a)]);
      }
      mbSteel.addTube(pts, r === latRings ? 0.36 : 0.16, 6, r === latRings ? colGold : colDarkSteel, { groundY: 14.0 });
    }
    // Crown skylight oculus ventilator cap (Y = 25.0 -> 25.95 m)
    mbBrass.addLathe(0, springY + domeH * Math.sin(Math.PI * 0.44), -4.0, [[5.0, 0.0], [4.6, 0.45], [2.4, 0.85], [0.0, 0.98]], 24, colGold, {
      groundY: 22.0,
    });

    // Twin flanking vaulted barrel skylight wings running East (-54..-26) and West (+26..+54) along the retail mall spine
    for (const sideX of [-1, 1]) {
      const xStart = sideX * 25.0;
      const xEnd = sideX * 56.0;
      const halfSpanZ = 9.5;
      const rise = 4.6;
      const bays = 6;
      const arcSegs = 10;
      for (let b = 0; b <= bays; b++) {
        const rx = xStart + ((xEnd - xStart) * b) / bays;
        const pts = [];
        for (let s = 0; s <= arcSegs; s++) {
          const a = (Math.PI * s) / arcSegs;
          pts.push([rx, springY + rise * Math.sin(a), -4.0 - halfSpanZ * Math.cos(a)]);
        }
        mbSteel.addTube(pts, 0.22, 6, colDarkSteel, { groundY: 14.0 });
        if (b < bays) {
          const rxNext = xStart + ((xEnd - xStart) * (b + 1)) / bays;
          for (let s = 0; s < arcSegs; s++) {
            const a0 = (Math.PI * s) / arcSegs;
            const a1 = (Math.PI * (s + 1)) / arcSegs;
            const z0 = -4.0 - halfSpanZ * Math.cos(a0), y0 = springY + rise * Math.sin(a0);
            const z1 = -4.0 - halfSpanZ * Math.cos(a1), y1 = springY + rise * Math.sin(a1);
            mbGlass.addFlatQuad([rx, y0, z0], [rxNext, y0, z0], [rxNext, y1, z1], [rx, y1, z1], colCream, { groundY: 14.0, aoStrength: 0.14 });
          }
        }
      }
      // Ridge spine purlin along barrel vault
      mbSteel.addTube([[xStart, springY + rise, -4.0], [xEnd, springY + rise, -4.0]], 0.24, 6, colGold, { groundY: 14.0 });
    }

    childNodes.push(scene.addNode({ name: "Curved_Skylight_Rib_Dome", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Mezzanine_Galleries_And_Rails (2-tier mall perimeter wings + balconies)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Mezzanine_Galleries_And_Rails");
    const mbTrav = grp.addPrimitive(matTravertine, "mall_wings_and_mezzanines");
    const mbBrass = grp.addPrimitive(matBrass, "mezzanine_handrails_and_escalators");
    const mbGlass = grp.addPrimitive(matGlass, "mezzanine_glass_balustrades");
    const mbGlow = grp.addPrimitive(matGlow, "boutique_warm_shopfronts");

    // Four perimeter retail blocks enclosing the open central atrium court (-24..+24 X, -22..+14 Z)
    // West anchor wing, East anchor wing, North food-court wing, South flanking wings
    mbTrav.addBox(-46.0, 8.2, -4.0, 30.0, 14.6, 82.0, colCream, { groundY: 0.96, aoStrength: 0.30 });
    mbTrav.addBox(46.0, 8.2, -4.0, 30.0, 14.6, 82.0, colCream, { groundY: 0.96, aoStrength: 0.30 });
    mbTrav.addBox(0.0, 8.2, -33.5, 64.0, 14.6, 23.0, colCream, { groundY: 0.96, aoStrength: 0.30 });
    mbTrav.addBox(-24.0, 8.2, 26.5, 18.0, 14.6, 21.0, colCream, { groundY: 0.96, aoStrength: 0.30 });
    mbTrav.addBox(24.0, 8.2, 26.5, 18.0, 14.6, 21.0, colCream, { groundY: 0.96, aoStrength: 0.30 });

    // Exterior architectural vertical travertine pilasters & cornice reveals around perimeter walls
    for (let x = -58; x <= 58; x += 8.0) {
      mbTrav.addBox(x, 8.2, -45.4, 1.35, 14.6, 0.85, colSand, { groundY: 0.96, aoStrength: 0.28 });
    }
    for (let z = -42; z <= 34; z += 8.0) {
      for (const sx of [-1, 1]) {
        mbTrav.addBox(sx * 61.4, 8.2, z, 0.85, 14.6, 1.35, colSand, { groundY: 0.96, aoStrength: 0.28 });
      }
    }
    // Continuous warm roof parapet crown around entire mall mass
    mbTrav.addBox(0, 15.65, -45.0, 124.0, 1.15, 1.6, colSand, { groundY: 14.0 });
    mbTrav.addBox(-61.0, 15.65, -4.0, 1.6, 1.15, 83.0, colSand, { groundY: 14.0 });
    mbTrav.addBox(61.0, 15.65, -4.0, 1.6, 1.15, 83.0, colSand, { groundY: 14.0 });

    // Two-tier cantilevered interior mezzanine balconies ringing the central atrium (Y = 6.2 m & Y = 11.2 m)
    for (const my of [6.2, 11.2]) {
      const rxIn = 23.0, rzIn = 17.5;
      const rxOut = 29.5, rzOut = 23.0;
      const segs = 32;
      for (let i = 0; i < segs; i++) {
        const a0 = (TAU * i) / segs;
        const a1 = (TAU * (i + 1)) / segs;
        const xi0 = rxIn * Math.cos(a0), zi0 = -4.0 + rzIn * Math.sin(a0);
        const xi1 = rxIn * Math.cos(a1), zi1 = -4.0 + rzIn * Math.sin(a1);
        const xo0 = rxOut * Math.cos(a0), zo0 = -4.0 + rzOut * Math.sin(a0);
        const xo1 = rxOut * Math.cos(a1), zo1 = -4.0 + rzOut * Math.sin(a1);
        // Balcony floor slab & fascia edge
        mbTrav.addFlatQuad([xi0, my, zi0], [xi1, my, zi1], [xo1, my, zo1], [xo0, my, zo0], colCream, { groundY: 0.96 });
        // Glass balustrade panel along inner atrium rim
        mbGlass.addFlatQuad([xi0, my, zi0], [xi1, my, zi1], [xi1, my + 1.15, zi1], [xi0, my + 1.15, zi0], colCream, {
          groundY: my,
          aoStrength: 0.10,
        });
      }
      // Continuous brushed-brass top handrail encircling atrium mezzanine
      const rPts = [];
      for (let i = 0; i <= 32; i++) {
        const a = (TAU * i) / 32;
        rPts.push([rxIn * Math.cos(a), my + 1.18, -4.0 + rzIn * Math.sin(a)]);
      }
      mbBrass.addTube(rPts, 0.08, 6, colGold, { groundY: my });

      // Warm glowing boutique shopfront showcases recessed behind mezzanine columns
      for (let k = 0; k < 12; k++) {
        const a = (TAU * k) / 12;
        if (Math.sin(a) > 0.72) continue; // Keep South entry open
        const sx = (rxOut - 0.8) * Math.cos(a);
        const sz = -4.0 + (rzOut - 0.8) * Math.sin(a);
        mbGlow.addBox(sx, my - 2.4, sz, 0.35, 3.2, 4.4, colAmber, { yaw: -a, groundY: my - 4.0, aoStrength: 0.06 });
      }
    }

    // 16 Fluted interior atrium colonnade piers supporting mezzanine tiers
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      mbTrav.addCylinder(24.2 * Math.cos(a), 0.96, -4.0 + 18.8 * Math.sin(a), 0.56, 0.50, 14.6, 20, colCream, {
        flutes: 10,
        fluteDepth: 0.06,
        groundY: 0.96,
      });
    }

    // Twin crisscrossed diagonal atrium escalators rising from ground floor to Level 2
    for (const sx of [-1, 1]) {
      mbBrass.addTube([[sx * 12.5, 1.0, -14.0], [sx * 4.5, 6.4, -18.5]], 0.78, 6, colDarkSteel, { groundY: 1.0 });
      mbBrass.addTube([[sx * 12.5, 2.0, -14.0], [sx * 4.5, 7.4, -18.5]], 0.12, 6, colGold, { groundY: 1.0 });
    }

    childNodes.push(scene.addNode({ name: "Mezzanine_Galleries_And_Rails", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Main_Portico_Facade (Grand South stone colonnade, arches & canopy)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Main_Portico_Facade");
    const mbTrav = grp.addPrimitive(matTravertine, "portico_colonnade_arches");
    const mbSteel = grp.addPrimitive(matSteel, "portico_canopy_frame");
    const mbGlass = grp.addPrimitive(matGlass, "portico_glazed_curtainwall");
    const mbGlow = grp.addPrimitive(matGlow, "portico_warm_signage_glow");

    const fz = 38.0;
    // Grand stepped neoclassical/contemporary entrance portal frame (X = -18..+18 m, Y = 0.96..17.6 m)
    mbTrav.addBox(0, 15.6, fz, 40.0, 3.8, 3.6, colCream, { groundY: 12.0, aoStrength: 0.22 });
    mbTrav.addBox(0, 17.8, fz, 42.4, 0.92, 4.4, colSand, { groundY: 14.0, aoStrength: 0.18 });
    // Signature arched sculptural pediment crest crowning main Plaza Galerías entry
    const pedPts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (Math.PI * i) / 14;
      pedPts.push([-14.0 * Math.cos(a), 18.0 + 4.4 * Math.sin(a), fz + 0.6]);
    }
    mbTrav.addTube(pedPts, 0.78, 8, colCream, { groundY: 16.0 });

    // 8 Monumental fluted stone colonnade columns spanning the South portico
    for (let i = 0; i < 8; i++) {
      const cx = -16.8 + i * 4.8;
      mbTrav.addBox(cx, 1.36, fz + 1.0, 1.55, 0.80, 1.55, colSand, { groundY: 0.96, aoStrength: 0.34 });
      mbTrav.addCylinder(cx, 1.76, fz + 1.0, 0.56, 0.48, 11.4, 24, colCream, {
        flutes: 12,
        fluteDepth: 0.07,
        rings: 4,
        groundY: 0.96,
      });
      mbTrav.addBox(cx, 13.45, fz + 1.0, 1.52, 0.60, 1.52, colSand, { groundY: 12.0 });
    }

    // Triple recessed curtain-wall glass entry bays & revolving entrance doors
    mbGlass.addBox(0, 7.6, fz - 0.8, 30.0, 12.8, 0.35, colCream, { groundY: 0.96, aoStrength: 0.16 });
    for (const mx of [-10, -5, 0, 5, 10]) {
      mbSteel.addBox(mx, 7.6, fz - 0.6, 0.24, 12.8, 0.45, colDarkSteel, { groundY: 0.96 });
    }
    // Sweeping cantilevered steel-and-glass drop-off awning canopy at Y = 5.6 m
    mbSteel.addBox(0, 5.65, fz + 4.4, 34.0, 0.42, 6.2, colDarkSteel, { groundY: 5.0 });
    mbGlass.addBox(0, 5.90, fz + 4.4, 32.0, 0.14, 5.4, colCream, { groundY: 5.0 });
    // Glowing Curry-Orange & Warm Amber illuminated brand fascia across entrance entablature
    mbGlow.addBox(0, 15.6, fz + 1.92, 24.0, 1.65, 0.28, colOrange, { groundY: 14.0, aoStrength: 0.04 });
    // Row of 7 warm amber uplights under portico awning
    for (let u = -3; u <= 3; u++) {
      mbGlow.addCylinder(u * 4.4, 5.38, fz + 4.2, 0.34, 0.34, 0.12, 10, colAmber, { groundY: 5.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Main_Portico_Facade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Central_Atrium_Fountain_Court (Tiered fountain, jets, cafe tables, palms)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Atrium_Fountain_Court");
    const mbStone = grp.addPrimitive(matTravertine, "atrium_fountain_and_tables");
    const mbWater = grp.addPrimitive(matGlass, "atrium_fountain_water_jets");
    const mbBrass = grp.addPrimitive(matBrass, "fountain_nozzles_and_parasols");
    const mbLeaf = grp.addPrimitive(matFoliage, "atrium_indoor_palms");

    const fz = -4.0;
    const baseY = 0.96;

    // Tiered circular travertine atrium fountain basin (r = 7.4 m)
    mbStone.addLathe(
      0, baseY, fz,
      [
        [7.6, 0.0], [7.6, 0.32], [7.2, 0.34], [7.2, 0.92], [7.4, 1.02],
        [6.6, 1.02], [6.6, 0.40], [2.4, 0.40], [2.2, 1.55], [3.6, 1.85],
        [3.8, 2.05], [3.2, 2.05], [1.2, 1.75], [0.95, 3.15], [1.65, 3.35], [0.0, 3.35],
      ],
      32,
      colCream,
      { groundY: baseY, aoStrength: 0.26 }
    );
    // Shimmering jade-tinted water mirror surface + 16 parabolic arched water jets
    mbWater.addCylinder(0, baseY + 0.82, fz, 6.58, 6.58, 0.06, 32, colWaterJade, { capBottom: false, groundY: baseY });
    for (let j = 0; j < 16; j++) {
      const a = (TAU * j) / 16;
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const r = 5.8 - 3.6 * t;
        const y = baseY + 0.92 + 3.4 * Math.sin(Math.PI * t) + 1.2 * t;
        pts.push([r * Math.cos(a), y, fz + r * Math.sin(a)]);
      }
      mbWater.addTube(pts, 0.055, 5, colWaterJade, { groundY: baseY, aoStrength: 0.08 });
      mbBrass.addCylinder(5.8 * Math.cos(a), baseY + 0.72, fz + 5.8 * Math.sin(a), 0.12, 0.08, 0.30, 8, colGold, { groundY: baseY });
    }

    // 8 Food-court terrace cafe tables with warm ochre parasols + 4 tall indoor atrium palms
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + 0.2;
      const tx = 13.5 * Math.cos(a);
      const tz = fz + 11.2 * Math.sin(a);
      mbBrass.addCylinder(tx, baseY, tz, 0.24, 0.06, 0.82, 8, colDarkSteel, { groundY: baseY });
      mbStone.addCylinder(tx, baseY + 0.82, tz, 0.72, 0.72, 0.06, 12, colCream, { groundY: baseY });
      mbBrass.addCylinder(tx, baseY + 0.88, tz, 0.035, 0.035, 1.85, 6, colGold, { groundY: baseY });
      mbBrass.addLathe(tx, baseY + 2.45, tz, [[1.35, 0.0], [0.70, 0.35], [0.0, 0.56]], 10, k % 2 === 0 ? colOrange : colGold, {
        groundY: baseY + 2.0,
      });
    }
    for (const [px, pz] of [[-16.5, -14.5], [16.5, -14.5], [-16.5, 6.5], [16.5, 6.5]]) {
      mbStone.addCylinder(px, baseY, pz, 1.35, 1.25, 0.85, 12, colSand, { groundY: baseY });
      addPalmTree(mbStone, mbLeaf, px, baseY + 0.85, pz, 8.8);
    }

    childNodes.push(scene.addNode({ name: "Central_Atrium_Fountain_Court", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Entrance_Sign_Pylon (Iconic 24 m Zapopan commercial monument totem)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Entrance_Sign_Pylon");
    const mbStone = grp.addPrimitive(matTravertine, "pylon_travertine_shaft");
    const mbSteel = grp.addPrimitive(matSteel, "pylon_steel_fins");
    const mbGlow = grp.addPrimitive(matGlow, "pylon_backlit_tenant_panels");

    // Positioned prominently on the SE forecourt corner (X = +46 m, Z = +49 m, grounded at Y = 0.000)
    const px = 46.0;
    const pz = 49.0;
    // Stepped stone monument plinth (Y = 0.000 -> 1.8 m)
    mbStone.addBox(px, 0.45, pz, 8.6, 0.90, 4.4, colStoneMid, { groundY: 0.0, aoStrength: 0.32 });
    mbStone.addBox(px, 1.35, pz, 7.2, 0.90, 3.4, colSand, { groundY: 0.0, aoStrength: 0.28 });
    // Twin vertical tapered stone monument piers rising to Y = 23.8 m
    mbStone.addBox(px - 2.2, 12.6, pz, 1.85, 21.8, 2.2, colCream, { groundY: 1.8, aoStrength: 0.26 });
    mbStone.addBox(px + 2.2, 12.6, pz, 1.85, 21.8, 2.2, colCream, { groundY: 1.8, aoStrength: 0.26 });
    // Sweeping steel arch crown uniting both piers at Y = 24.4 m
    mbSteel.addBox(px, 23.8, pz, 7.4, 1.25, 2.6, colDarkSteel, { groundY: 20.0 });
    mbGlow.addBox(px, 21.2, pz, 4.6, 3.6, 2.35, colOrange, { groundY: 18.0, aoStrength: 0.04 });

    // 6 Stacked backlit anchor-tenant lightbox panels between piers
    for (let i = 0; i < 6; i++) {
      const ly = 3.8 + i * 2.55;
      mbSteel.addBox(px, ly, pz, 4.2, 2.05, 1.6, colDarkSteel, { groundY: 1.8 });
      mbGlow.addBox(px, ly, pz, 3.65, 1.55, 1.72, i % 2 === 0 ? colAmber : colGold, { groundY: 1.8, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Entrance_Sign_Pylon", mesh: grp.index }));
  }

  scene.addNode({
    name: "GaleriasAtrio_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L13",
      location: "Zapopan, Jalisco",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L13",
    title: "Plaza Galerías Gran Atrio & Domo Comercial",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L13_plaza_galerias_gran_atrio_hd.glb",
    builderScript: "build_L13.mjs",
    lat: 20.6788,
    lon: -103.4316,
    catedralOffsetM: [-8743.5, 0.0, -230.3],
    yawDeg: 0.0,
    dimensionsM: { widthX: 140.0, heightY: 26.0, depthZ: 110.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "GaleriasAtrio_Root",
      "Exterior_Plinth_And_Plaza",
      "Curved_Skylight_Rib_Dome",
      "Mezzanine_Galleries_And_Rails",
      "Main_Portico_Facade",
      "Central_Atrium_Fountain_Court",
      "Entrance_Sign_Pylon",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L13_plaza_galerias_gran_atrio_hd.glb:", JSON.stringify(stats));
}

buildPlazaGalerias();
