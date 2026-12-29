#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L09 — Mercado San Juan de Dios (Mercado Libertad)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Alejandro Zohn, 1958, Centro Histórico de Guadalajara):
 *   - Grounded perimeter concrete & cantera plinth (Y = 0.000 m, 88 x 94 m footprint)
 *     with corner stepped staircases and sweeping diagonal modernist pedestrian ramps
 *   - 3-level exposed modernist structural concrete arcade with vertical sun-breaker fins
 *     (brise-soleil) and perforated diamond-grid celosias along upper facades
 *   - Signature undulating thin-shell parabolic concrete roof canopies with arched end ribs,
 *     sawtooth clerestory glazing strips, and cantilevered edge overhangs
 *   - Open-air 2nd/3rd-level mezzanine terrace walkways with modernist concrete parapets,
 *     tubular handrails, and sculpted corner planters
 *   - Grand double-height West & South entrance portals with projecting sculpted fascia
 *     signage bays and warm amber soffit uplights
 *   - Colorful perimeter street-market awnings (terracotta, marigold, ochre, jade),
 *     stall counters, and warm hanging colonial-modernist globes
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L09_mercado_san_juan_de_dios.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildMercadoSanJuanDeDios() {
  const scene = new GltfSceneBuilder("L09_Mercado_San_Juan_De_Dios");

  // PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Modernista_Zohn", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matConcreteDark = scene.addMaterial("Concreto_Estructural_Sombra", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.90,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Lonas_Mercado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Acero_Barandales_Marcos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.42,
  });
  const matGlass = scene.addMaterial("Clerestorio_Vidrio_Calido", {
    baseColorFactor: [0.92, 0.86, 0.74, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.18,
  });
  const matGlow = scene.addMaterial("Iluminacion_Ambar_Mercado", {
    baseColorFactor: [1, 0.88, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.92, 0.56, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED compliant)
  const colSandConcrete = hexToLinear("#D9C4A8");
  const colWarmStone = hexToLinear("#C9B294");
  const colTerracotta = hexToLinear("#C86A3B");
  const colBrick = hexToLinear("#A94A2A");
  const colAshConcrete = hexToLinear("#68615A");
  const colMarigold = hexToLinear("#E6B24E");
  const colDarkTrim = hexToLinear("#3B3430");
  const colJadeAwning = hexToLinear("#2D6A4F");
  const colAmberGlow = hexToLinear("#FFB74D");
  const colGlassTint = hexToLinear("#9E8E76");

  const childNodes = [];

  // Overall footprint: widthX = 86 m (-43..43), depthZ = 92 m (-46..46), heightY = ~18.6 m
  const W = 80.0; // Main building width
  const D = 86.0; // Main building depth
  const hw = W * 0.5;
  const hd = D * 0.5;

  // -------------------------------------------------------------------------
  // 1. Ground_Plinth_And_Ramps (Y = 0.000 -> 4.6 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ground_Plinth_And_Ramps");
    const mbConc = grp.addPrimitive(matConcrete, "plinth_and_ramps_concrete");
    const mbDark = grp.addPrimitive(matConcreteDark, "plinth_curbs_steps");

    // Full sidewalk apron resting cleanly at Y = 0.000
    mbDark.addBox(0, 0.14, 0, 88.0, 0.28, 94.0, colAshConcrete, { groundY: 0.0, aoStrength: 0.28 });
    // Raised main market podium deck (Y = 0.28 -> 0.80 m)
    mbConc.addBox(0, 0.54, 0, 82.0, 0.52, 88.0, colWarmStone, { groundY: 0.0, aoStrength: 0.30 });

    // Wide terraced entry stairs on all 4 facades
    const stairConfigs = [
      { cx: 0, cz: 45.2, sx: 18.0, sz: 2.6, yaw: 0 },
      { cx: 0, cz: -45.2, sx: 18.0, sz: 2.6, yaw: Math.PI },
      { cx: -42.2, cz: 0, sx: 22.0, sz: 2.6, yaw: Math.PI * 0.5 },
      { cx: 42.2, cz: 0, sx: 22.0, sz: 2.6, yaw: -Math.PI * 0.5 },
    ];
    for (const sc of stairConfigs) {
      for (let s = 0; s < 4; s++) {
        const sy = 0.28 + s * 0.13;
        const depth = sc.sz - s * 0.52;
        mbConc.addBox(sc.cx, sy + 0.065, sc.cz, sc.sx, 0.13, depth, shadeColor(colSandConcrete, 0.92 + s * 0.02), {
          yaw: sc.yaw,
          groundY: 0.0,
          aoStrength: 0.26,
        });
      }
    }

    // Sweeping modernist exterior diagonal ramps leading to 2nd-level food terrace (Y = 0.8 -> 5.2 m)
    const addSlopedRamp = (x0, z0, x1, z1, y0, y1, width, steps = 14) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const segLen = len / steps;
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const rx = x0 + dx * t;
        const rz = z0 + dz * t;
        const ry = y0 + (y1 - y0) * t;
        // Ramp deck slab
        mbConc.addBox(rx, ry, rz, width, 0.32, segLen * 1.06, colSandConcrete, {
          yaw,
          groundY: 0.28,
          aoStrength: 0.30,
        });
        // Low modernist side parapet curbs
        const nx = Math.cos(yaw);
        const nz = -Math.sin(yaw);
        for (const side of [-1, 1]) {
          mbDark.addBox(
            rx + side * (width * 0.48) * nx,
            ry + 0.60,
            rz + side * (width * 0.48) * nz,
            0.22,
            0.92,
            segLen * 1.04,
            colWarmStone,
            { yaw, groundY: 0.28, aoStrength: 0.24 }
          );
        }
        // Tapered structural support piers under every 3rd segment
        if (i % 3 === 1 && ry > 1.2) {
          mbDark.addCylinder(rx, 0.28, rz, 0.42, 0.34, ry - 0.36, 8, colAshConcrete, {
            groundY: 0.28,
            aoStrength: 0.36,
          });
        }
      }
    };

    // West Calzada Independencia monumental twin ramps + North/South ramps
    addSlopedRamp(-42.0, -34.0, -42.0, -14.0, 0.80, 5.20, 3.6, 12);
    addSlopedRamp(-42.0, 34.0, -42.0, 14.0, 0.80, 5.20, 3.6, 12);
    addSlopedRamp(-30.0, 44.5, -12.0, 44.5, 0.80, 5.20, 3.4, 11);
    addSlopedRamp(30.0, -44.5, 12.0, -44.5, 0.80, 5.20, 3.4, 11);

    // Corner pedestrian ramp landings
    for (const [lx, lz] of [[-42.0, -13.0], [-42.0, 13.0], [-11.0, 44.5], [11.0, -44.5]]) {
      mbConc.addBox(lx, 5.20, lz, 4.2, 0.34, 4.2, colSandConcrete, { groundY: 0.28, aoStrength: 0.28 });
      mbDark.addCylinder(lx, 0.28, lz, 0.48, 0.42, 4.80, 10, colAshConcrete, { groundY: 0.28, aoStrength: 0.38 });
    }

    childNodes.push(scene.addNode({ name: "Ground_Plinth_And_Ramps", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Concrete_Arcade_And_Celosias (3-level structural frame + brise-soleil)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Concrete_Arcade_And_Celosias");
    const mbConc = grp.addPrimitive(matConcrete, "arcade_columns_slabs");
    const mbDark = grp.addPrimitive(matConcreteDark, "recessed_market_core");
    const mbAccent = grp.addPrimitive(matTerracotta, "celosia_terracotta_panels");

    // Recessed shadowed market hall interior core (3 floors: Y = 0.8 -> 13.2 m)
    mbDark.addBox(0, 7.0, 0, W - 7.0, 12.4, D - 7.0, shadeColor(colDarkTrim, 0.88), {
      groundY: 0.8,
      aoStrength: 0.45,
    });

    // Horizontal modernist floor slab ribbons (Level 1 ceiling, Level 2 deck, Level 3 cornice)
    const floorYs = [5.20, 9.40, 13.20];
    for (let fi = 0; fi < floorYs.length; fi++) {
      const fy = floorYs[fi];
      const overhang = fi === 0 ? 1.6 : fi === 1 ? 1.0 : 1.8;
      mbConc.addBox(0, fy, 0, W + overhang * 2, 0.44, D + overhang * 2, shadeColor(colSandConcrete, 0.96 + fi * 0.02), {
        groundY: 0.8,
        aoStrength: 0.30,
      });
      // Shadowed recessed edge reveal band
      mbDark.addBox(0, fy - 0.30, 0, W + overhang * 1.4, 0.20, D + overhang * 1.4, colAshConcrete, {
        groundY: 0.8,
        aoStrength: 0.35,
      });
    }

    // Perimeter exposed structural concrete columns (11 bays along X, 12 bays along Z)
    const colsX = 10;
    const colsZ = 11;
    const placeColumn = (cx, cz) => {
      // Tapered modernist concrete pier rising from Y = 0.8 to 13.4 m
      mbConc.addBox(cx, 7.1, cz, 0.78, 12.6, 0.78, colSandConcrete, { groundY: 0.8, aoStrength: 0.36 });
      // Flared capital bracket supporting roof spandrel
      mbConc.addBox(cx, 12.85, cz, 1.18, 0.58, 1.18, colWarmStone, { groundY: 0.8, aoStrength: 0.24 });
    };

    for (let i = 0; i <= colsX; i++) {
      const x = -hw + (W * i) / colsX;
      placeColumn(x, -hd);
      placeColumn(x, hd);
    }
    for (let j = 1; j < colsZ; j++) {
      const z = -hd + (D * j) / colsZ;
      placeColumn(-hw, z);
      placeColumn(hw, z);
    }

    // Iconic Zohn modernist vertical brise-soleil fins & terracotta celosia screens on levels 2 & 3
    // Along North (-Z) and South (+Z) facades
    for (const sideZ of [-1, 1]) {
      const zFace = sideZ * (hd - 0.45);
      for (let i = 0; i < colsX; i++) {
        // Leave central 2 bays open for grand entrance portal
        if (i === 4 || i === 5) continue;
        const bx0 = -hw + (W * i) / colsX + 0.6;
        const bx1 = -hw + (W * (i + 1)) / colsX - 0.6;
        const bMid = (bx0 + bx1) * 0.5;
        // Terracotta spandrel panel at level 2
        mbAccent.addBox(bMid, 6.20, zFace - sideZ * 0.25, bx1 - bx0, 1.35, 0.24, i % 2 === 0 ? colTerracotta : colBrick, {
          groundY: 5.2,
          aoStrength: 0.26,
        });
        // 5 vertical concrete sun-breaker fins per bay across levels 2 & 3
        for (let f = 0; f < 5; f++) {
          const fx = bx0 + ((bx1 - bx0) * (f + 0.5)) / 5;
          mbConc.addBox(fx, 11.25, zFace, 0.16, 3.55, 0.72, colSandConcrete, {
            groundY: 9.4,
            aoStrength: 0.28,
          });
        }
        // Horizontal celosia concrete louver bar across mid-bay
        mbConc.addBox(bMid, 11.25, zFace, bx1 - bx0, 0.16, 0.56, colWarmStone, {
          groundY: 9.4,
          aoStrength: 0.24,
        });
      }
    }

    // Along West (-X) and East (+X) facades
    for (const sideX of [-1, 1]) {
      const xFace = sideX * (hw - 0.45);
      for (let j = 0; j < colsZ; j++) {
        if (j === 5) continue; // Main entrance bay
        const bz0 = -hd + (D * j) / colsZ + 0.6;
        const bz1 = -hd + (D * (j + 1)) / colsZ - 0.6;
        const bMid = (bz0 + bz1) * 0.5;
        mbAccent.addBox(xFace - sideX * 0.25, 6.20, bMid, 0.24, 1.35, bz1 - bz0, j % 2 === 0 ? colTerracotta : colBrick, {
          groundY: 5.2,
          aoStrength: 0.26,
        });
        for (let f = 0; f < 5; f++) {
          const fz = bz0 + ((bz1 - bz0) * (f + 0.5)) / 5;
          mbConc.addBox(xFace, 11.25, fz, 0.72, 3.55, 0.16, colSandConcrete, {
            groundY: 9.4,
            aoStrength: 0.28,
          });
        }
        mbConc.addBox(xFace, 11.25, bMid, 0.56, 0.16, bz1 - bz0, colWarmStone, {
          groundY: 9.4,
          aoStrength: 0.24,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Concrete_Arcade_And_Celosias", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Undulating_Shell_Roof_Canopies (Zohn's 1958 parabolic thin-shell vaults)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Undulating_Shell_Roof_Canopies");
    const mbShell = grp.addPrimitive(matConcrete, "parabolic_shell_vaults");
    const mbRib = grp.addPrimitive(matConcreteDark, "shell_arch_edge_ribs");
    const mbGlass = grp.addPrimitive(matGlass, "clerestory_skylight_glazing");

    // 7 parallel undulating parabolic concrete vault bays running East-West along Z
    const numVaults = 7;
    const vaultSpanZ = D / numVaults; // ~12.28 m per parabolic wave
    const roofBaseY = 13.45;
    const vaultRise = 4.55; // Peaks at Y = ~18.0 m (+ skylight crown to 18.8 m)
    const halfSpanX = hw + 2.2;
    const xSlices = 6;
    const arcSegs = 12;

    for (let v = 0; v < numVaults; v++) {
      const zStart = -hd + v * vaultSpanZ;
      const zCenter = zStart + vaultSpanZ * 0.5;
      const thickness = 0.28;

      // Extrude thin-shell parabolic barrel along X with subtle longitudinal wave modulation
      for (let ix = 0; ix < xSlices; ix++) {
        const x0 = -halfSpanX + (2 * halfSpanX * ix) / xSlices;
        const x1 = -halfSpanX + (2 * halfSpanX * (ix + 1)) / xSlices;
        const wave0 = 0.35 * Math.cos((Math.PI * x0) / halfSpanX);
        const wave1 = 0.35 * Math.cos((Math.PI * x1) / halfSpanX);

        for (let s = 0; s < arcSegs; s++) {
          const u0 = s / arcSegs;
          const u1 = (s + 1) / arcSegs;
          const za = zStart + u0 * vaultSpanZ;
          const zb = zStart + u1 * vaultSpanZ;
          // Parabolic arch profile: 4*u*(1-u) peaks at 1.0 in center
          const p0 = 4.0 * u0 * (1.0 - u0);
          const p1 = 4.0 * u1 * (1.0 - u1);

          const y00 = roofBaseY + (vaultRise + wave0) * p0;
          const y01 = roofBaseY + (vaultRise + wave0) * p1;
          const y10 = roofBaseY + (vaultRise + wave1) * p0;
          const y11 = roofBaseY + (vaultRise + wave1) * p1;

          const shellCol = shadeColor(colSandConcrete, 0.94 + 0.08 * ((p0 + p1) * 0.5));
          // Top exterior shell skin
          mbShell.addFlatQuad(
            [x0, y00 + thickness, za],
            [x1, y10 + thickness, za],
            [x1, y11 + thickness, zb],
            [x0, y01 + thickness, zb],
            shellCol,
            { groundY: 13.0, aoStrength: 0.22 }
          );
          // Underside soffit shell skin
          mbShell.addFlatQuad(
            [x0, y01, zb],
            [x1, y11, zb],
            [x1, y10, za],
            [x0, y00, za],
            shadeColor(colWarmStone, 0.80),
            { groundY: 13.0, aoStrength: 0.32 }
          );
        }
      }

      // Sculpted parabolic fascia edge ribs at West (-halfSpanX) and East (+halfSpanX) ends + mid-rib
      for (const rx of [-halfSpanX, 0, halfSpanX]) {
        const pts = [];
        const wMod = 0.35 * Math.cos((Math.PI * rx) / halfSpanX);
        for (let s = 0; s <= arcSegs; s++) {
          const u = s / arcSegs;
          const z = zStart + u * vaultSpanZ;
          const y = roofBaseY + (vaultRise + wMod) * (4.0 * u * (1.0 - u)) + 0.14;
          pts.push([rx, y, z]);
        }
        mbRib.addTube(pts, rx === 0 ? 0.22 : 0.30, 6, colWarmStone, { groundY: 13.0, aoStrength: 0.24 });

        // Recessed glazed lunette clerestory window under each parabolic end arch
        if (rx !== 0) {
          const sign = rx < 0 ? -1 : 1;
          const gx = rx - sign * 0.45;
          for (let s = 1; s < arcSegs - 1; s++) {
            const u0 = s / arcSegs;
            const u1 = (s + 1) / arcSegs;
            const za = zStart + u0 * vaultSpanZ;
            const zb = zStart + u1 * vaultSpanZ;
            const ya = roofBaseY + (vaultRise + wMod) * (4.0 * u0 * (1.0 - u0));
            const yb = roofBaseY + (vaultRise + wMod) * (4.0 * u1 * (1.0 - u1));
            if (sign > 0) {
              mbGlass.addFlatQuad([gx, roofBaseY, za], [gx, roofBaseY, zb], [gx, yb, zb], [gx, ya, za], colGlassTint, {
                groundY: 13.0,
                aoStrength: 0.18,
              });
            } else {
              mbGlass.addFlatQuad([gx, roofBaseY, zb], [gx, roofBaseY, za], [gx, ya, za], [gx, yb, zb], colGlassTint, {
                groundY: 13.0,
                aoStrength: 0.18,
              });
            }
          }
        }
      }

      // Longitudinal central ventilation lantern ridge cresting each vault
      mbRib.addBox(0, roofBaseY + vaultRise + 0.62, zCenter, W - 8.0, 0.55, 1.35, colAshConcrete, {
        groundY: 14.0,
        aoStrength: 0.22,
      });
    }

    // Perimeter concrete rain gutter beams connecting valley troughs
    for (let v = 0; v <= numVaults; v++) {
      const zv = -hd + v * vaultSpanZ;
      mbRib.addBox(0, roofBaseY - 0.06, zv, W + 4.4, 0.42, 0.62, colAshConcrete, {
        groundY: 13.0,
        aoStrength: 0.28,
      });
    }

    childNodes.push(scene.addNode({ name: "Undulating_Shell_Roof_Canopies", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Upper_Terrace_Balustrades (Level 2 & 3 open walkways + rails + planters)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Upper_Terrace_Balustrades");
    const mbMetal = grp.addPrimitive(matMetal, "terrace_tubular_handrails");
    const mbConc = grp.addPrimitive(matConcrete, "terrace_parapets_planters");
    const mbFoliage = grp.addPrimitive(matTerracotta, "terrace_planter_shrubs");

    const terraceLevels = [
      { y: 5.42, rx: hw + 1.45, rz: hd + 1.45 },
      { y: 9.62, rx: hw + 0.85, rz: hd + 0.85 },
    ];
    for (const tl of terraceLevels) {
      // Top & mid continuous perimeter metal handrails
      for (const railOff of [0.55, 1.05]) {
        const y = tl.y + railOff;
        const corners = [
          [-tl.rx, y, -tl.rz],
          [tl.rx, y, -tl.rz],
          [tl.rx, y, tl.rz],
          [-tl.rx, y, tl.rz],
          [-tl.rx, y, -tl.rz],
        ];
        mbMetal.addTube(corners, 0.045, 5, colDarkTrim, { groundY: tl.y, aoStrength: 0.22 });
      }
      // Vertical steel stanchions every ~4 m along perimeter
      for (let x = -tl.rx; x <= tl.rx + 0.1; x += 4.0) {
        for (const sz of [-1, 1]) {
          mbMetal.addCylinder(x, tl.y, sz * tl.rz, 0.032, 0.032, 1.08, 5, colDarkTrim, {
            capTop: false,
            capBottom: false,
            groundY: tl.y,
            aoStrength: 0.24,
          });
        }
      }
      for (let z = -tl.rz + 4.0; z < tl.rz - 0.1; z += 4.0) {
        for (const sx of [-1, 1]) {
          mbMetal.addCylinder(sx * tl.rx, tl.y, z, 0.032, 0.032, 1.08, 5, colDarkTrim, {
            capTop: false,
            capBottom: false,
            groundY: tl.y,
            aoStrength: 0.24,
          });
        }
      }
    }

    // 4 Corner modernist concrete terrace planters with sculpted jade shrubs on Level 2
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * (hw + 0.2);
        const pz = sz * (hd + 0.2);
        mbConc.addBox(px, 5.88, pz, 3.2, 0.92, 3.2, colWarmStone, { groundY: 5.4, aoStrength: 0.28 });
        mbFoliage.addSphere(px, 6.72, pz, 1.25, 0.82, 1.25, 6, 10, colJadeAwning, { groundY: 5.4, aoStrength: 0.22 });
      }
    }

    childNodes.push(scene.addNode({ name: "Upper_Terrace_Balustrades", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Entrance_Portals_And_Sign_Fascia (West & South grand modernist portals)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Entrance_Portals_And_Sign_Fascia");
    const mbConc = grp.addPrimitive(matConcrete, "portal_canopies_fascia");
    const mbAccent = grp.addPrimitive(matTerracotta, "signage_letter_bars");
    const mbGlow = grp.addPrimitive(matGlow, "portal_warm_soffit_lights");

    const portals = [
      { cx: -hw - 1.8, cz: 0, yaw: -Math.PI * 0.5, width: 16.5 }, // Main West (Calzada Independencia)
      { cx: 0, cz: hd + 1.8, yaw: 0, width: 16.5 },              // Main South (Javier Mina)
      { cx: 0, cz: -hd - 1.6, yaw: Math.PI, width: 14.0 },       // North portal
      { cx: hw + 1.6, cz: 0, yaw: Math.PI * 0.5, width: 14.0 },  // East portal
    ];

    for (const p of portals) {
      const c = Math.cos(p.yaw);
      const s = Math.sin(p.yaw);
      const toWorld = (lx, ly, lz) => [p.cx + lx * c + lz * s, ly, p.cz - lx * s + lz * c];

      // Sculpted projecting modernist cantilevered canopy slab at Y = 5.4 m
      mbConc.addBox(p.cx, 5.45, p.cz, p.width, 0.56, 4.4, colSandConcrete, {
        yaw: p.yaw,
        groundY: 0.8,
        aoStrength: 0.26,
      });
      // Upper monumental "MERCADO LIBERTAD" architectural sign fascia box (Y = 6.2 -> 8.1 m)
      const [sx, sy, sz] = toWorld(0, 7.15, 0.85);
      mbConc.addBox(sx, sy, sz, p.width * 0.92, 1.95, 1.15, colTerracotta, {
        yaw: p.yaw,
        groundY: 5.4,
        aoStrength: 0.22,
      });
      // Raised gold-marigold modernist block typography relief bars across sign fascia
      for (let b = -5; b <= 5; b++) {
        const [bx, by, bz] = toWorld(b * 1.12, 7.15, 1.48);
        mbAccent.addBox(bx, by, bz, 0.72, 0.92, 0.16, colMarigold, {
          yaw: p.yaw,
          groundY: 5.4,
          aoStrength: 0.16,
        });
      }
      // Twin fluted modernist portal piers flanking the entry opening
      for (const side of [-1, 1]) {
        const [px, py, pz] = toWorld(side * (p.width * 0.44), 0.8, 1.4);
        mbConc.addCylinder(px, py, pz, 0.48, 0.40, 4.50, 12, colWarmStone, {
          flutes: 8,
          fluteDepth: 0.06,
          groundY: 0.8,
          aoStrength: 0.34,
        });
      }
      // Row of 5 warm amber soffit downlight fixtures under entrance canopy
      for (let l = -2; l <= 2; l++) {
        const [lx, ly, lz] = toWorld(l * 2.8, 5.12, 0.6);
        mbGlow.addCylinder(lx, ly - 0.12, lz, 0.28, 0.28, 0.12, 10, colAmberGlow, {
          groundY: 5.0,
          aoStrength: 0.06,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Entrance_Portals_And_Sign_Fascia", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Perimeter_Market_Awnings (Street stalls, colorful pitched awnings, lamps)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Perimeter_Market_Awnings");
    const mbAwning = grp.addPrimitive(matTerracotta, "colorful_market_awnings");
    const mbFrame = grp.addPrimitive(matMetal, "stall_poles_and_counters");
    const mbGlow = grp.addPrimitive(matGlow, "stall_hanging_bulbs");

    const awningColors = [colTerracotta, colMarigold, colBrick, colJadeAwning, colSandConcrete];

    const addMarketStall = (cx, cz, yaw, colorIdx) => {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const toW = (lx, ly, lz) => [cx + lx * c + lz * s, ly, cz - lx * s + lz * c];

      const col = awningColors[colorIdx % awningColors.length];
      // Sloped canvas market awning roof
      const p0 = toW(-2.3, 3.65, -1.1);
      const p1 = toW(2.3, 3.65, -1.1);
      const p2 = toW(2.3, 2.85, 1.35);
      const p3 = toW(-2.3, 2.85, 1.35);
      mbAwning.addFlatQuad(p0, p1, p2, p3, col, { groundY: 0.8, aoStrength: 0.22 });
      // Scalloped front valance strip
      const [vx, vy, vz] = toW(0, 2.68, 1.35);
      mbAwning.addBox(vx, vy, vz, 4.6, 0.34, 0.06, shadeColor(col, 0.88), { yaw, groundY: 0.8, aoStrength: 0.20 });

      // Front steel canopy poles + display table counter
      for (const sx of [-2.15, 2.15]) {
        const [px, py, pz] = toW(sx, 0.80, 1.25);
        mbFrame.addCylinder(px, py, pz, 0.035, 0.035, 2.08, 6, colDarkTrim, { groundY: 0.8, aoStrength: 0.30 });
      }
      const [tx, ty, tz] = toW(0, 1.26, 0.35);
      mbFrame.addBox(tx, ty, tz, 4.1, 0.92, 1.15, colWarmStone, { yaw, groundY: 0.8, aoStrength: 0.32 });

      // Warm hanging market bulb under awning
      const [gx, gy, gz] = toW(0, 2.75, 0.35);
      mbGlow.addSphere(gx, gy, gz, 0.11, 0.14, 0.11, 5, 6, colAmberGlow, { groundY: 2.5, aoStrength: 0.05 });
    };

    let idx = 0;
    // South & North perimeter stalls flanking the main portals
    for (const sz of [-1, 1]) {
      const yaw = sz > 0 ? 0 : Math.PI;
      for (const x of [-33, -27, -21, -15, 15, 21, 27, 33]) {
        addMarketStall(x, sz * (hd + 1.1), yaw, idx++);
      }
    }
    // West & East perimeter stalls flanking the main portals
    for (const sx of [-1, 1]) {
      const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      for (const z of [-36, -30, -24, -18, 18, 24, 30, 36]) {
        addMarketStall(sx * (hw + 1.1), z, yaw, idx++);
      }
    }

    childNodes.push(scene.addNode({ name: "Perimeter_Market_Awnings", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: "SanJuanDeDios_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L09",
      architect: "Alejandro Zohn (1958)",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L09",
    title: "Mercado San Juan de Dios",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L09_mercado_san_juan_de_dios.glb",
    builderScript: "build_L09.mjs",
    lat: 20.67542,
    lon: -103.34052,
    catedralOffsetM: [725.7, 0.0, 143.9],
    yawDeg: 0.0,
    dimensionsM: { widthX: 88.0, heightY: 19.0, depthZ: 94.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "SanJuanDeDios_Root",
      "Ground_Plinth_And_Ramps",
      "Concrete_Arcade_And_Celosias",
      "Undulating_Shell_Roof_Canopies",
      "Upper_Terrace_Balustrades",
      "Entrance_Portals_And_Sign_Fascia",
      "Perimeter_Market_Awnings",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L09_mercado_san_juan_de_dios.glb:", JSON.stringify(stats));
}

buildMercadoSanJuanDeDios();
