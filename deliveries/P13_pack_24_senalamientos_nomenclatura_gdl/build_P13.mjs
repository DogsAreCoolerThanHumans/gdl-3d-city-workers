#!/usr/bin/env node
/**
 * Wave-3 Props Kitbash Shard Builder: P13 — Pack 24 Senalamientos y Nomenclatura Urbana GDL
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (16 x 4.8 x 12 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - Comprehensive 24-piece Guadalajara urban wayfinding & street-signage kitbash library.
 *   - Calibration_Grid_Base: 16 x 12 m metric calibration grid platform (Y = 0.000 m) with 1 m
 *     grid inlays, 24 raised mounting pads, curbs, and 4 honey-cantera corner display piers.
 *   - Regulatory_Alto_And_Speed_Signs: Octagonal crimson ALTO sign with 3D letters, Zona 30
 *     speed-limit ring sign, No Estacionarse E-slash sign, and Ceda el Paso yield post.
 *   - Amber_Warning_Diamond_Posts: 4 amber-gold 45-deg warning diamond posts (Cruce Peatonal,
 *     Topes speed-bump, Zona Ciclista with solar flasher, and Glorieta roundabout arrows).
 *   - Jade_Highway_Directional_Gantry: Full-span 3D tubular space-frame overhead boulevard
 *     gantry (Y <= 4.74 m) with twin jade destination boards + cantilevered Bandera Vial +
 *     roadside Kilometraje chevron marker.
 *   - Colonial_Street_Name_Plaques: 4 scrolled wrought-iron & ceramic corner street-name
 *     plaques on cantera piers plus a 4-way fluted cast-iron colonial cruciform street post.
 *   - Ciclovia_And_Transit_Totems: SITEUR/Mi Macro station totem, Ciclovia GDL bike-lane totem,
 *     Mi Transporte bus-stop flag post, and 6-blade Centro Historico pedestrian fingerpost.
 *   - Heritage_Backlit_Map_Kiosks: 2 double-sided cast-iron & bronze Centro Historico backlit
 *     tourist map kiosks with warm Zero-Blue amber illumination.
 *   - Reflective_Curb_Bollards: 6 cast-iron Paseo Alcalde chain-linked heritage bollards and
 *     6 contemporary reflective orange/amber curb & flex bollards.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "P13");
if (!entry) {
  throw new Error("Shard P13 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared indexed 3D relief grid (~0.52 vertices/tri).
 */
function addReliefGrid(mb, x0, x1, z0, z1, nx, nz, evalFn) {
  const start = mb.vertexCount;
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const heights = new Float32Array((nx + 1) * (nz + 1));
  const colors = new Array((nx + 1) * (nz + 1));

  for (let iz = 0; iz <= nz; iz++) {
    const z = z0 + iz * dz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = x0 + ix * dx;
      const sample = evalFn(x, z, ix, iz);
      const idx = iz * (nx + 1) + ix;
      heights[idx] = sample.y;
      colors[idx] = sample.rgba;
    }
  }

  for (let iz = 0; iz <= nz; iz++) {
    const z = z0 + iz * dz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = x0 + ix * dx;
      const idx = iz * (nx + 1) + ix;
      const y = heights[idx];
      const hL = heights[iz * (nx + 1) + Math.max(0, ix - 1)];
      const hR = heights[iz * (nx + 1) + Math.min(nx, ix + 1)];
      const hD = heights[Math.max(0, iz - 1) * (nx + 1) + ix];
      const hU = heights[Math.min(nz, iz + 1) * (nx + 1) + ix];
      const spanX = (Math.min(nx, ix + 1) - Math.max(0, ix - 1)) * dx || 1;
      const spanZ = (Math.min(nz, iz + 1) - Math.max(0, iz - 1)) * dz || 1;
      const nrmX = -(hR - hL) / spanX;
      const nrmZ = -(hU - hD) / spanZ;
      mb.addVertex(x, y, z, nrmX, 1.0, nrmZ, x * 0.5, z * 0.5, colors[idx]);
    }
  }

  const stride = nx + 1;
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = start + iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      mb.addQuad(a, c, d, b);
    }
  }
}

/**
 * Adds a 45-degree rotated square warning diamond sign plate in the XY plane facing +Z.
 */
function addDiamondPlate(mb, cx, cy, cz, halfDiag, thickness, colFace, colBorder) {
  const hd = halfDiag;
  const hb = hd * 0.86;
  const zF = cz + thickness * 0.5;
  const zB = cz - thickness * 0.5;

  // Outer amber/border diamond front & back + 4 perimeter bevel edges
  const fT = [cx, cy + hd, zF];
  const fR = [cx + hd, cy, zF];
  const fD = [cx, cy - hd, zF];
  const fL = [cx - hd, cy, zF];
  const bT = [cx, cy + hd, zB];
  const bR = [cx + hd, cy, zB];
  const bD = [cx, cy - hd, zB];
  const bL = [cx - hd, cy, zB];

  mb.addFlatQuad(fL, fD, fR, fT, colBorder, { groundY: cy - 1.5 });
  mb.addFlatQuad(bT, bR, bD, bL, shadeColor(colBorder, 0.80), { groundY: cy - 1.5 });
  mb.addFlatQuad(bT, fT, fR, bR, colBorder, { groundY: cy - 1.5 });
  mb.addFlatQuad(bR, fR, fD, bD, colBorder, { groundY: cy - 1.5 });
  mb.addFlatQuad(bD, fD, fL, bL, colBorder, { groundY: cy - 1.5 });
  mb.addFlatQuad(bL, fL, fT, bT, colBorder, { groundY: cy - 1.5 });

  // Inner embossed amber face diamond
  const zEmb = zF + 0.008;
  mb.addFlatQuad(
    [cx - hb, cy, zEmb],
    [cx, cy - hb, zEmb],
    [cx + hb, cy, zEmb],
    [cx, cy + hb, zEmb],
    colFace,
    { groundY: cy - 1.5 }
  );
}

/**
 * Adds a galvanized signpost with bolted base flange & rear sign-clamp brackets.
 */
function addSignPost(mbMetal, px, y0, pz, height, radius, colPost, colClamp) {
  mbMetal.addCylinder(px, y0, pz, radius * 2.5, radius * 2.2, 0.04, 10, colClamp, { groundY: y0 });
  mbMetal.addCylinder(px, y0 + 0.04, pz, radius, radius, height - 0.04, 10, colPost, {
    rings: 2,
    groundY: y0,
  });
  for (const cy of [y0 + height - 0.55, y0 + height - 0.18]) {
    mbMetal.addRing(px, cy, pz, radius * 0.9, radius * 1.55, 0.04, 8, colClamp, { groundY: y0 });
  }
}

function buildP13() {
  const scene = new GltfSceneBuilder("P13_Pack_24_Senalamientos_Nomenclatura_GDL");

  // Warm Zero-Blue Urban Signage & Cast-Iron Nomenclature Materials
  const matStoneGrid = scene.addMaterial("Cantera_Y_Concreto_Calibracion", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matEnamelSign = scene.addMaterial("Esmalte_Reflectivo_Vial_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.28,
  });
  const matGalvSteel = scene.addMaterial("Acero_Galvanizado_Estructura_Gantry", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matCastIronBronze = scene.addMaterial("Hierro_Fundido_Y_Bronce_Nomenclatura", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.38,
  });
  const matBacklitAmber = scene.addMaterial("Kiosco_Y_Baliza_Ambar_ZeroBlue", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.58, 0.15],
  });

  // Palette from WORK_QUEUE.json: ["#E8A317", "#C8281E", "#2D6A4F", "#F2EEE6", "#2E2C2A", "#D8914E"]
  const colWarningAmber = hexToLinear("#E8A317");
  const colAltoCrimson = hexToLinear("#C8281E");
  const colHighwayJade = hexToLinear("#2D6A4F");
  const colJadeBright = hexToLinear("#3B7F5E");
  const colEnamelIvory = hexToLinear("#F2EEE6");
  const colGraphite = hexToLinear("#2E2C2A");
  const colBronzeCantera = hexToLinear("#D8914E");
  const colCanteraLight = hexToLinear("#E3CEB0");
  const colCanteraBase = hexToLinear("#BFB09C");
  const colGalv = hexToLinear("#C6C0B6");
  const colMiBiciOrange = hexToLinear("#FF6B00");
  const colGlowAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // =========================================================================
  // 1. Calibration_Grid_Base (16 x 12 m grounded metric grid + 24 pads + 4 cantera corner piers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Calibration_Grid_Base");
    const mb = grp.addPrimitive(matStoneGrid, "metric_calibration_deck_and_cantera_piers");

    // Strictly grounded 16.0 x 12.0 m base slab seated at Y = 0.000 m (X in [-8,+8], Z in [-6,+6])
    mb.addBox(0, 0.08, 0, 16.0, 0.16, 12.0, colGraphite, { groundY: 0.0, aoStrength: 0.22 });

    // 1.0 m Metric Calibration Stone Grid Surface (Y = 0.18 m)
    addReliefGrid(mb, -7.88, 7.88, -5.88, 5.88, 96, 72, (x, z, ix, iz) => {
      const onMeterLineX = Math.abs(x - Math.round(x)) < 0.06;
      const onMeterLineZ = Math.abs(z - Math.round(z)) < 0.06;
      const isAxis = Math.abs(x) < 0.08 || Math.abs(z) < 0.08;
      let c = ((Math.floor(x + 8) + Math.floor(z + 6)) % 2 === 0) ? colCanteraBase : shadeColor(colCanteraBase, 0.92);
      if (isAxis) c = colBronzeCantera;
      else if (onMeterLineX || onMeterLineZ) c = colCanteraLight;
      const joint = (onMeterLineX || onMeterLineZ) ? -0.003 : 0.003;
      return { y: 0.18 + joint, rgba: c };
    });

    // 24 Lathed Circular Cantera Calibration Specimen Mounting Pads
    for (const pz of [-1.25, 2.55, 3.55]) {
      for (let k = 0; k < 8; k++) {
        const px = -6.0 + k * 1.72;
        if (Math.abs(px) < 0.5 && pz === -1.25) continue;
        mb.addLathe(
          px, 0.18, pz,
          [[0.34, 0], [0.32, 0.035], [0.26, 0.05], [0.0, 0.05]],
          16,
          colCanteraLight,
          { groundY: 0.18 }
        );
      }
    }

    // Beveled perimeter calibration curbstones
    for (const sz of [-5.90, 5.90]) {
      mb.addBox(0, 0.12, sz, 15.96, 0.22, 0.20, colCanteraLight, { groundY: 0.0 });
    }
    for (const sx of [-7.90, 7.90]) {
      mb.addBox(sx, 0.12, 0, 0.20, 0.22, 11.60, colCanteraLight, { groundY: 0.0 });
    }

    // 4 Honey-Cantera Architectural Facade Corner Piers showcasing the 4 Wall-Mounted Street Plaques!
    const pierXs = [-6.4, -3.6, 3.6, 6.4];
    for (const px of pierXs) {
      mb.addBox(px, 0.18 + 1.28, 1.55, 0.96, 2.56, 0.62, colCanteraLight, { groundY: 0.18, aoStrength: 0.32 });
      mb.addCorniceProfile(px, 2.66, 1.55, 0.98, 0.16, null, colBronzeCantera, {
        wrapRect: [0.96, 0.62],
        height: 0.18,
        groundY: 2.4,
      });
    }

    childNodes.push(scene.addNode({ name: "Calibration_Grid_Base", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Regulatory_Alto_And_Speed_Signs (ALTO, Zona 30, No Estacionarse, Ceda el Paso + Row B)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Regulatory_Alto_And_Speed_Signs");
    const mbPost = grp.addPrimitive(matGalvSteel, "regulatory_galvanized_sign_posts");
    const mbSign = grp.addPrimitive(matEnamelSign, "regulatory_crimson_and_ivory_plates");

    for (const rowZ of [2.55, 3.55]) {
      // Octagonal Crimson ALTO Stop Sign with 3D block letters
      addSignPost(mbPost, -6.0, 0.18, rowZ, 2.55, 0.035, colGalv, colGraphite);
      {
        const cx = -6.0;
        const cy = 2.42;
        const cz = rowZ + 0.05;
        for (const [rad, zOff, col] of [
          [0.44, 0.0, colEnamelIvory],
          [0.40, 0.008, colAltoCrimson],
        ]) {
          const start = mbSign.vertexCount;
          mbSign.addVertex(cx, cy, cz + zOff, 0, 0, 1, 0.5, 0.5, col);
          for (let k = 0; k < 8; k++) {
            const a = Math.PI / 8 + (TAU * k) / 8;
            mbSign.addVertex(cx + rad * Math.cos(a), cy + rad * Math.sin(a), cz + zOff, 0, 0, 1, 0.5, 0.5, col);
          }
          for (let k = 0; k < 8; k++) {
            mbSign.addTriangle(start, start + 1 + k, start + 1 + ((k + 1) % 8));
          }
        }
        mbSign.addBox(cx, cy, cz - 0.012, 0.72, 0.72, 0.018, colGalv, { groundY: 2.0 });
        for (let lt = 0; lt < 4; lt++) {
          const lx = cx - 0.22 + lt * 0.145;
          mbSign.addBox(lx, cy, cz + 0.016, 0.09, 0.22, 0.012, colEnamelIvory, { groundY: 2.0 });
        }
      }

      // Circular ZONA 30 / VELOCIDAD 50 Maximum Speed Regulatory Sign
      addSignPost(mbPost, -4.28, 0.18, rowZ, 2.55, 0.035, colGalv, colGraphite);
      {
        const cx = -4.28;
        const cy = 2.42;
        const cz = rowZ + 0.05;
        for (const [rad, zOff, col] of [
          [0.42, 0.0, colAltoCrimson],
          [0.32, 0.008, colEnamelIvory],
        ]) {
          const start = mbSign.vertexCount;
          mbSign.addVertex(cx, cy, cz + zOff, 0, 0, 1, 0.5, 0.5, col);
          for (let k = 0; k < 24; k++) {
            const a = (TAU * k) / 24;
            mbSign.addVertex(cx + rad * Math.cos(a), cy + rad * Math.sin(a), cz + zOff, 0, 0, 1, 0.5, 0.5, col);
          }
          for (let k = 0; k < 24; k++) {
            mbSign.addTriangle(start, start + 1 + k, start + 1 + ((k + 1) % 24));
          }
        }
        mbSign.addBox(cx, cy, cz - 0.012, 0.62, 0.62, 0.016, colGalv, { groundY: 2.0 });
        mbSign.addBox(cx - 0.09, cy + 0.02, cz + 0.016, 0.11, 0.24, 0.012, colGraphite, { groundY: 2.0 });
        mbSign.addBox(cx + 0.09, cy + 0.02, cz + 0.016, 0.12, 0.24, 0.012, colGraphite, { groundY: 2.0 });
        mbSign.addBox(cx + 0.09, cy + 0.02, cz + 0.022, 0.05, 0.14, 0.008, colEnamelIvory, { groundY: 2.0 });
        mbSign.addBox(cx, 1.86, cz, 0.48, 0.22, 0.022, colEnamelIvory, { groundY: 1.7 });
      }

      // NO ESTACIONARSE / VUELTA PROHIBIDA Sign with Crimson Prohibition Ring & Slash
      addSignPost(mbPost, -2.56, 0.18, rowZ, 2.55, 0.035, colGalv, colGraphite);
      {
        const cx = -2.56;
        const cy = 2.42;
        const cz = rowZ + 0.05;
        mbSign.addBox(cx, cy, cz, 0.68, 0.78, 0.024, colEnamelIvory, { groundY: 2.0 });
        const ringPts = [];
        for (let k = 0; k <= 24; k++) {
          const a = (TAU * k) / 24;
          ringPts.push([cx + 0.26 * Math.cos(a), cy + 0.05 + 0.26 * Math.sin(a), cz + 0.018]);
        }
        mbSign.addTube(ringPts, 0.032, 7, colAltoCrimson, { groundY: 2.0 });
        mbSign.addBox(cx - 0.06, cy + 0.05, cz + 0.016, 0.045, 0.26, 0.01, colGraphite, { groundY: 2.0 });
        for (const dy of [-0.11, 0.0, 0.11]) {
          mbSign.addBox(cx + 0.02, cy + 0.05 + dy, cz + 0.016, 0.16, 0.04, 0.01, colGraphite, { groundY: 2.0 });
        }
        mbSign.addTube([[cx - 0.18, cy + 0.23, cz + 0.025], [cx + 0.18, cy - 0.13, cz + 0.025]], 0.026, 6, colAltoCrimson, {
          groundY: 2.0,
        });
      }

      // Inverted Triangle CEDA EL PASO + UNA VIA directional arrow plaque
      addSignPost(mbPost, -0.84, 0.18, rowZ, 2.55, 0.035, colGalv, colGraphite);
      {
        const cx = -0.84;
        const cy = 2.45;
        const cz = rowZ + 0.05;
        mbSign.addFlatQuad(
          [cx - 0.44, cy + 0.30, cz],
          [cx, cy - 0.42, cz],
          [cx + 0.44, cy + 0.30, cz],
          [cx + 0.44, cy + 0.30, cz],
          colAltoCrimson,
          { groundY: 2.0 }
        );
        mbSign.addFlatQuad(
          [cx - 0.31, cy + 0.22, cz + 0.008],
          [cx, cy - 0.27, cz + 0.008],
          [cx + 0.31, cy + 0.22, cz + 0.008],
          [cx + 0.31, cy + 0.22, cz + 0.008],
          colEnamelIvory,
          { groundY: 2.0 }
        );
        mbSign.addBox(cx, 1.82, cz, 0.76, 0.24, 0.024, colGraphite, { groundY: 1.7 });
        mbSign.addBox(cx, 1.82, cz + 0.016, 0.52, 0.07, 0.01, colEnamelIvory, { groundY: 1.7 });
      }
    }

    childNodes.push(scene.addNode({ name: "Regulatory_Alto_And_Speed_Signs", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Amber_Warning_Diamond_Posts (2 Rows of 4 Amber Warning Diamonds + Solar Beacons)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Amber_Warning_Diamond_Posts");
    const mbPost = grp.addPrimitive(matGalvSteel, "warning_diamond_galvanized_posts");
    const mbWarn = grp.addPrimitive(matEnamelSign, "amber_diamond_warning_plates_and_glyphs");
    const mbBeacon = grp.addPrimitive(matBacklitAmber, "solar_warning_amber_flasher");

    const warnXs = [0.88, 2.60, 4.32, 6.04];

    for (const rowZ of [2.55, 3.55]) {
      for (let i = 0; i < 4; i++) {
        const wx = warnXs[i];
        const hasBeacon = i === 2;
        addSignPost(mbPost, wx, 0.18, rowZ, hasBeacon ? 2.95 : 2.58, 0.035, colGalv, colGraphite);
        addDiamondPlate(mbWarn, wx, 2.38, rowZ + 0.05, 0.46, 0.024, colWarningAmber, colGraphite);

        const gz = rowZ + 0.075;
        if (i === 0) {
          mbWarn.addSphere(wx, 2.56, gz, 0.045, 0.045, 0.015, 6, 8, colGraphite, { groundY: 2.0 });
          mbWarn.addTube([[wx, 2.50, gz], [wx - 0.02, 2.34, gz], [wx - 0.10, 2.18, gz]], 0.020, 5, colGraphite, { groundY: 2.0 });
          mbWarn.addTube([[wx - 0.01, 2.35, gz], [wx + 0.09, 2.18, gz]], 0.020, 5, colGraphite, { groundY: 2.0 });
          mbWarn.addTube([[wx - 0.11, 2.40, gz], [wx, 2.48, gz], [wx + 0.11, 2.38, gz]], 0.016, 5, colGraphite, { groundY: 2.0 });
        } else if (i === 1) {
          const bumpPts = [];
          for (let b = 0; b <= 14; b++) {
            const t = b / 14;
            bumpPts.push([wx - 0.24 + 0.48 * t, 2.28 + 0.12 * Math.abs(Math.sin(t * Math.PI * 2)), gz]);
          }
          mbWarn.addTube(bumpPts, 0.024, 6, colGraphite, { groundY: 2.0 });
          mbWarn.addBox(wx, 1.78, rowZ + 0.05, 0.46, 0.20, 0.022, colWarningAmber, { groundY: 1.7 });
        } else if (i === 2) {
          for (const dx of [-0.12, 0.12]) {
            mbWarn.addRing(wx + dx, 2.30, gz, 0.065, 0.09, 0.015, 14, colGraphite, { groundY: 2.0 });
          }
          mbWarn.addTube([[wx - 0.12, 2.30, gz], [wx, 2.44, gz], [wx + 0.12, 2.30, gz]], 0.014, 5, colGraphite, { groundY: 2.0 });
          mbPost.addBox(wx, 3.05, rowZ + 0.04, 0.24, 0.24, 0.12, colGraphite, { groundY: 2.8 });
          mbBeacon.addCylinder(wx, 3.05, rowZ + 0.11, 0.085, 0.085, 0.03, 16, colGlowAmber, { groundY: 2.8, aoStrength: 0.02 });
          mbPost.addBox(wx, 3.22, rowZ + 0.02, 0.34, 0.03, 0.26, colGraphite, { groundY: 3.0 });
        } else {
          for (let a = 0; a < 3; a++) {
            const arcPts = [];
            for (let s = 0; s <= 7; s++) {
              const ang = (TAU * a) / 3 + (s / 7) * 1.45;
              arcPts.push([wx + 0.17 * Math.cos(ang), 2.38 + 0.17 * Math.sin(ang), gz]);
            }
            mbWarn.addTube(arcPts, 0.020, 5, colGraphite, { groundY: 2.0 });
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Amber_Warning_Diamond_Posts", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Jade_Highway_Directional_Gantry (Pieces 9-11: Space-frame Gantry, Bandera Vial, Chevron)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Jade_Highway_Directional_Gantry");
    const mbTruss = grp.addPrimitive(matGalvSteel, "tubular_space_frame_highway_gantry");
    const mbBoard = grp.addPrimitive(matEnamelSign, "jade_green_directional_gantry_boards");
    const mbLamp = grp.addPrimitive(matBacklitAmber, "gantry_overhead_sign_luminaires");

    // Piece 9: Full-Span Boulevard Space-Frame Gantry at Z = -4.35 m (X in [-6.8, +6.8], Y = 0.18 -> 4.74 m <= 4.80 m!)
    const gz = -4.35;
    for (const sx of [-6.4, 6.4]) {
      // Twin vertical lattice support columns with bolted concrete plinths
      mbTruss.addBox(sx, 0.32, gz, 0.62, 0.28, 0.62, colCanteraLight, { groundY: 0.18 });
      for (const dz of [-0.20, 0.20]) {
        mbTruss.addCylinder(sx, 0.46, gz + dz, 0.085, 0.085, 4.16, 10, colGalv, { rings: 2, groundY: 0.4 });
      }
      for (let r = 0; r < 8; r++) {
        const yA = 0.65 + r * 0.48;
        mbTruss.addTube([[sx, yA, gz - 0.20], [sx, yA + 0.48, gz + 0.20]], 0.028, 5, colGalv, { groundY: 0.5 });
      }
    }

    // Horizontal 3D Triangular/Box Space-Frame Overhead Truss Bridge (Y = 3.85 -> 4.55 m, X in [-6.5, +6.5])
    const chords = [
      [3.88, gz - 0.22],
      [3.88, gz + 0.22],
      [4.52, gz - 0.22],
      [4.52, gz + 0.22],
    ];
    for (const [cy, cz] of chords) {
      mbTruss.addTube([[-6.5, cy, cz], [6.5, cy, cz]], 0.048, 10, colGalv, { groundY: 3.8 });
    }
    const nPanels = 16;
    for (let p = 0; p < nPanels; p++) {
      const x0 = -6.4 + p * 0.80;
      const x1 = x0 + 0.80;
      mbTruss.addTube([[x0, 3.88, gz + 0.22], [x1, 4.52, gz + 0.22]], 0.024, 8, colGalv, { groundY: 3.8 });
      mbTruss.addTube([[x0, 4.52, gz - 0.22], [x1, 3.88, gz - 0.22]], 0.024, 8, colGalv, { groundY: 3.8 });
      mbTruss.addTube([[x0, 4.52, gz - 0.22], [x0, 4.52, gz + 0.22]], 0.024, 7, colGalv, { groundY: 3.8 });
      mbTruss.addTube([[x0, 3.88, gz - 0.22], [x0, 3.88, gz + 0.22]], 0.024, 7, colGalv, { groundY: 3.8 });
      mbTruss.addTube([[x0, 3.88, gz - 0.22], [x1, 4.52, gz + 0.22]], 0.020, 6, colGalv, { groundY: 3.8 });
    }

    // Twin Jade-Green Centro Historico / Av. Vallarta Overhead Destination Boards + Luminaires
    for (const [bx, bw, hasAmberExit] of [[-2.45, 4.9, false], [2.85, 4.3, true]]) {
      mbBoard.addBox(bx, 4.18, gz + 0.28, bw, 1.08, 0.05, colEnamelIvory, { groundY: 3.6 });
      mbBoard.addBox(bx, 4.18, gz + 0.31, bw - 0.14, 0.94, 0.02, colHighwayJade, { groundY: 3.6 });
      // Ivory destination text bars & lane downward arrows
      mbBoard.addBox(bx - 0.35, 4.34, gz + 0.33, bw * 0.58, 0.14, 0.015, colEnamelIvory, { groundY: 3.6 });
      mbBoard.addBox(bx - 0.45, 4.06, gz + 0.33, bw * 0.46, 0.11, 0.015, colEnamelIvory, { groundY: 3.6 });
      if (hasAmberExit) {
        mbBoard.addBox(bx + bw * 0.34, 4.18, gz + 0.33, 0.85, 0.82, 0.018, colWarningAmber, { groundY: 3.6 });
      }
      // Overhead gooseneck sign luminaires (top Y = 4.74 m <= 4.80 m!)
      for (const lx of [bx - bw * 0.28, bx + bw * 0.28]) {
        mbTruss.addTube([[lx, 4.55, gz + 0.22], [lx, 4.72, gz + 0.55], [lx, 4.66, gz + 0.72]], 0.020, 7, colGalv, {
          groundY: 4.5,
        });
        mbLamp.addBox(lx, 4.64, gz + 0.74, 0.32, 0.06, 0.16, colGlowAmber, { groundY: 4.5, aoStrength: 0.03 });
      }
    }

    // Piece 10: Cantilevered Single-Mast Jade "Bandera Vial" Avenue Sign at (-6.3, -1.85)
    mbTruss.addCylinder(-6.3, 0.18, -1.85, 0.11, 0.09, 3.85, 16, colGalv, { rings: 3, groundY: 0.18 });
    mbTruss.addTube([[-6.3, 3.82, -1.85], [-4.1, 3.82, -1.85]], 0.045, 8, colGalv, { groundY: 3.5 });
    mbTruss.addTube([[-6.3, 3.38, -1.85], [-4.1, 3.38, -1.85]], 0.045, 8, colGalv, { groundY: 3.2 });
    mbBoard.addBox(-5.05, 3.60, -1.78, 2.05, 0.72, 0.04, colHighwayJade, { groundY: 3.2 });
    mbBoard.addBox(-5.05, 3.60, -1.75, 1.85, 0.12, 0.015, colEnamelIvory, { groundY: 3.2 });

    // Piece 11: Roadside Kilometraje & Bifurcation Chevron Marker at (+6.4, -1.85)
    addSignPost(mbTruss, 6.4, 0.18, -1.85, 2.45, 0.038, colGalv, colGraphite);
    mbBoard.addBox(6.4, 2.15, -1.79, 0.62, 0.88, 0.03, colWarningAmber, { groundY: 1.8 });
    mbBoard.addBox(6.4, 2.25, -1.76, 0.42, 0.12, 0.015, colGraphite, { yaw: 0.55, groundY: 1.8 });
    mbBoard.addBox(6.4, 2.05, -1.76, 0.42, 0.12, 0.015, colGraphite, { yaw: -0.55, groundY: 1.8 });

    childNodes.push(scene.addNode({ name: "Jade_Highway_Directional_Gantry", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Colonial_Street_Name_Plaques (4 corner wall plaques + 3 fluted 4-way cast-iron posts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Colonial_Street_Name_Plaques");
    const mbIron = grp.addPrimitive(matCastIronBronze, "scrolled_cast_iron_plaque_frames_and_post");
    const mbTile = grp.addPrimitive(matEnamelSign, "enamel_and_ceramic_nomenclature_plates");

    // Pieces 12-15: 4 Distinct Colonial Street-Name Plaques on Front & Back of the 4 Honey-Cantera Corner Piers!
    const plaqueStyles = [
      { x: -6.4, bg: colGraphite, border: colBronzeCantera },
      { x: -3.6, bg: colEnamelIvory, border: colAltoCrimson },
      { x: 3.6, bg: colHighwayJade, border: colEnamelIvory },
      { x: 6.4, bg: colEnamelIvory, border: colBronzeCantera },
    ];
    for (const ps of plaqueStyles) {
      for (const zSide of [-1, 1]) {
        const py = 1.72;
        const pz = 1.55 + zSide * 0.33;
        mbIron.addBox(ps.x, py, pz, 0.78, 0.44, 0.04, colGraphite, { groundY: 1.4 });
        mbTile.addBox(ps.x, py, pz + zSide * 0.025, 0.70, 0.36, 0.02, ps.bg, { groundY: 1.4 });
        mbTile.addBox(ps.x, py + 0.04, pz + zSide * 0.04, 0.54, 0.08, 0.012, ps.border, { groundY: 1.4 });
        mbTile.addBox(ps.x, py - 0.09, pz + zSide * 0.04, 0.38, 0.045, 0.012, ps.border, { groundY: 1.4 });

        for (const vSign of [-1, 1]) {
          for (const hSign of [-1, 1]) {
            const scroll = [];
            for (let s = 0; s <= 12; s++) {
              const t = s / 12;
              const a = t * Math.PI * 1.45;
              scroll.push([
                ps.x + hSign * (0.05 + 0.29 * t),
                py + vSign * (0.24 + 0.10 * Math.sin(a)),
                pz + zSide * 0.02,
              ]);
            }
            mbIron.addTube(scroll, 0.014, 7, colGraphite, { groundY: 1.4 });
          }
        }
      }
    }

    // 3 Fluted Cast-Iron 4-Way Cruciform Colonial Corner Street-Name Posts (Centro, Tlaquepaque & Zapopan styles!)
    for (const [cx, cz] of [[-5.0, 0.20], [0.0, 0.20], [5.0, 0.20]]) {
      mbIron.addLathe(
        cx, 0.18, cz,
        [[0.25, 0], [0.22, 0.22], [0.14, 0.48], [0.11, 1.15], [0.16, 1.25], [0.08, 1.40]],
        16,
        colGraphite,
        { groundY: 0.18 }
      );
      mbIron.addCylinder(cx, 1.58, cz, 0.075, 0.062, 1.65, 16, colGraphite, {
        flutes: 8,
        rings: 2,
        groundY: 1.5,
      });
      mbIron.addLathe(cx, 3.23, cz, [[0.13, 0], [0.07, 0.14], [0.11, 0.26], [0.0, 0.38]], 14, colBronzeCantera, {
        groundY: 3.0,
      });
      for (let dir = 0; dir < 4; dir++) {
        const yaw = (TAU * dir) / 4;
        const dx = Math.cos(yaw) * 0.44;
        const dz = -Math.sin(yaw) * 0.44;
        mbIron.addBox(cx + dx, 3.00 + (dir % 2) * 0.20, cz + dz, 0.78, 0.20, 0.035, colGraphite, { yaw, groundY: 2.8 });
        mbTile.addBox(cx + dx, 3.00 + (dir % 2) * 0.20, cz + dz, 0.68, 0.13, 0.045, colEnamelIvory, { yaw, groundY: 2.8 });
      }
    }

    childNodes.push(scene.addNode({ name: "Colonial_Street_Name_Plaques", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Ciclovia_And_Transit_Totems (Pieces 17-20: SITEUR, Ciclovia, Mi Transporte & Fingerpost)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Ciclovia_And_Transit_Totems");
    const mbBody = grp.addPrimitive(matCastIronBronze, "transit_and_ciclovia_totem_bodies");
    const mbPanel = grp.addPrimitive(matEnamelSign, "wayfinding_badges_and_fingerpost_blades");
    const mbGlow = grp.addPrimitive(matBacklitAmber, "siteur_totem_illuminated_crown");

    const tz = -1.25;

    // Piece 17 (X = -4.2): SITEUR / Mi Macro Station Entrance Monolith Totem (H = 3.55 m)
    mbBody.addBox(-4.2, 0.18 + 1.65, tz, 0.68, 3.30, 0.24, colGraphite, { groundY: 0.18, aoStrength: 0.30 });
    mbPanel.addBox(-4.2, 3.32, tz, 0.72, 0.38, 0.28, colMiBiciOrange, { groundY: 3.0 });
    mbGlow.addBox(-4.2, 3.32, tz + 0.15, 0.34, 0.24, 0.02, colGlowAmber, { groundY: 3.0, aoStrength: 0.03 });
    mbPanel.addBox(-4.2, 2.55, tz + 0.13, 0.56, 0.72, 0.02, colHighwayJade, { groundY: 2.0 });

    // Piece 18 (X = -2.1): Ciclovia GDL Active-Mobility Totem
    mbBody.addBox(-2.1, 0.18 + 1.25, tz, 0.46, 2.50, 0.16, colHighwayJade, { groundY: 0.18 });
    mbPanel.addCylinder(-2.1, 2.32, tz + 0.09, 0.18, 0.18, 0.02, 18, colEnamelIvory, { groundY: 2.0 });
    mbPanel.addBox(-2.1, 2.62, tz, 0.48, 0.14, 0.18, colMiBiciOrange, { groundY: 2.5 });

    // Piece 19 (X = +2.1): Mi Transporte Official Parabus Flag Post
    addSignPost(mbBody, 2.1, 0.18, tz, 2.95, 0.045, colGraphite, colBronzeCantera);
    mbPanel.addBox(2.38, 2.68, tz, 0.52, 0.66, 0.04, colJadeBright, { groundY: 2.3 });
    for (let r = 0; r < 3; r++) {
      mbPanel.addBox(2.38, 2.20 - r * 0.16, tz, 0.48, 0.12, 0.035, r === 0 ? colMiBiciOrange : colWarningAmber, {
        groundY: 1.8,
      });
    }

    // Piece 20 (X = +4.2): Centro Historico 6-Blade Multi-Directional Pedestrian Wayfinding Fingerpost
    mbBody.addLathe(
      4.2, 0.18, tz,
      [[0.22, 0], [0.18, 0.22], [0.10, 0.55], [0.065, 3.18], [0.11, 3.28], [0.0, 3.42]],
      16,
      colGraphite,
      { groundY: 0.18 }
    );
    for (let b = 0; b < 6; b++) {
      const yaw = b * 0.92;
      const by = 2.45 + b * 0.14;
      const dx = Math.cos(yaw) * 0.42;
      const dz = -Math.sin(yaw) * 0.42;
      mbPanel.addBox(4.2 + dx, by, tz + dz, 0.82, 0.12, 0.03, b % 2 === 0 ? colBronzeCantera : colGraphite, {
        yaw,
        groundY: 2.3,
      });
    }

    childNodes.push(scene.addNode({ name: "Ciclovia_And_Transit_Totems", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Heritage_Backlit_Map_Kiosks (Pieces 21-22: 2 double-sided backlit tourist map kiosks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Heritage_Backlit_Map_Kiosks");
    const mbFrame = grp.addPrimitive(matCastIronBronze, "heritage_kiosk_cast_iron_frames_and_hoods");
    const mbStone = grp.addPrimitive(matStoneGrid, "heritage_kiosk_cantera_plinths");
    const mbMap = grp.addPrimitive(matBacklitAmber, "zero_blue_warm_backlit_centro_map_panels");

    for (const [kx, kz] of [[0.0, -1.25], [0.0, 1.55]]) {
      mbStone.addBox(kx, 0.18 + 0.22, kz, 1.56, 0.44, 0.56, colCanteraLight, { groundY: 0.18, aoStrength: 0.32 });
      for (const sx of [-0.66, 0.66]) {
        mbFrame.addCylinder(kx + sx, 0.62, kz, 0.078, 0.070, 1.88, 24, colGraphite, {
          flutes: 8,
          rings: 3,
          groundY: 0.6,
        });
        mbFrame.addLathe(kx + sx, 2.50, kz, [[0.10, 0], [0.06, 0.12], [0.09, 0.22], [0.0, 0.34]], 12, colBronzeCantera, {
          groundY: 2.4,
        });
      }
      mbFrame.addBox(kx, 1.60, kz, 1.24, 1.52, 0.20, colGraphite, { groundY: 0.8 });
      mbFrame.addArch(kx, 2.36, kz, 1.48, 0.48, 0.28, 0.14, 16, colBronzeCantera, {
        keystone: true,
        groundY: 2.3,
      });

      for (const zSide of [-0.11, 0.11]) {
        mbMap.addBox(kx, 1.62, kz + zSide, 1.08, 1.32, 0.02, colGlowAmber, { groundY: 1.0, aoStrength: 0.03 });
        for (let g = -2; g <= 2; g++) {
          mbFrame.addBox(kx + g * 0.20, 1.62, kz + zSide * 1.12, 0.015, 1.24, 0.008, colBronzeCantera, { groundY: 1.0 });
          mbFrame.addBox(kx, 1.62 + g * 0.24, kz + zSide * 1.12, 1.02, 0.015, 0.008, colBronzeCantera, { groundY: 1.0 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Heritage_Backlit_Map_Kiosks", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Reflective_Curb_Bollards (Pieces 23-24: 6 Alcalde chain bollards + 6 reflective bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Reflective_Curb_Bollards");
    const mbIron = grp.addPrimitive(matCastIronBronze, "paseo_alcalde_cast_iron_bollards_and_chains");
    const mbOrange = grp.addPrimitive(matEnamelSign, "vialidad_reflective_curb_bollards");
    const mbLed = grp.addPrimitive(matBacklitAmber, "bollard_solar_amber_crown_leds");

    const bz = 5.15;

    // Piece 23 Group (X in [-6.8 .. -1.3]): 6 Colonial Paseo Alcalde Cast-Iron Bell Bollards + Draping Chains!
    const alcaldeXs = [-6.8, -5.7, -4.6, -3.5, -2.4, -1.3];
    for (let i = 0; i < alcaldeXs.length; i++) {
      const bx = alcaldeXs[i];
      mbIron.addLathe(
        bx, 0.18, bz,
        [
          [0.21, 0.00],
          [0.20, 0.12],
          [0.15, 0.24],
          [0.13, 0.68],
          [0.17, 0.76],
          [0.12, 0.88],
          [0.08, 0.96],
          [0.00, 1.00],
        ],
        24,
        colGraphite,
        { groundY: 0.18, aoStrength: 0.30 }
      );
      mbIron.addRing(bx, 0.92, bz, 0.12, 0.15, 0.03, 18, colBronzeCantera, { groundY: 0.8 });

      if (i < alcaldeXs.length - 1) {
        const nx = alcaldeXs[i + 1];
        const chainPts = [];
        for (let c = 0; c <= 16; c++) {
          const t = c / 16;
          chainPts.push([bx + (nx - bx) * t, 0.82 - 0.22 * Math.sin(Math.PI * t), bz]);
        }
        mbIron.addTube(chainPts, 0.018, 8, colGraphite, { groundY: 0.5 });
      }
    }

    // Piece 24 Group (X in [+1.3 .. +6.8]): 6 Contemporary Vialidad Reflective Bollards with Solar LED Caps!
    const modXs = [1.3, 2.4, 3.5, 4.6, 5.7, 6.8];
    for (let j = 0; j < modXs.length; j++) {
      const mx = modXs[j];
      const isFlexOrange = j % 2 === 1;
      mbIron.addCylinder(mx, 0.18, bz, 0.14, 0.13, 0.05, 18, colGraphite, { groundY: 0.18 });
      mbOrange.addCylinder(
        mx,
        0.23,
        bz,
        isFlexOrange ? 0.065 : 0.105,
        isFlexOrange ? 0.062 : 0.102,
        0.82,
        20,
        isFlexOrange ? colMiBiciOrange : colGraphite,
        { rings: 3, groundY: 0.20 }
      );
      for (const ry of [0.76, 0.90]) {
        mbLed.addCylinder(
          mx,
          ry,
          bz,
          isFlexOrange ? 0.069 : 0.109,
          isFlexOrange ? 0.068 : 0.108,
          0.065,
          20,
          colGlowAmber,
          { groundY: 0.7, aoStrength: 0.02 }
        );
      }
      mbLed.addSphere(mx, 1.06, bz, 0.05, 0.03, 0.05, 8, 10, colGlowAmber, { groundY: 1.0, aoStrength: 0.02 });
    }

    childNodes.push(scene.addNode({ name: "Reflective_Curb_Bollards", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (SignagePackGDL_Root)
  // =========================================================================
  scene.addNode({
    name: "SignagePackGDL_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_P13.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P13:", JSON.stringify(stats));
}

buildP13();
