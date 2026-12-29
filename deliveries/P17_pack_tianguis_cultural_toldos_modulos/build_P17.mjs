#!/usr/bin/env node
/**
 * Wave-3 Props Kitbash Shard Builder: P17 — Pack Tianguis Cultural Toldos y Modulos
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (22 x 3.8 x 14 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - Inspired by Guadalajara's iconic Saturday Tianguis Cultural at Parque Agua Azul.
 *   - Paved_Market_Grid_Base: 22 x 14 m grounded park plaza platform (Y = 0.000 m), sculpted
 *     stone paver relief, painted vendor stall grid lines, curbs, and corner planter seats.
 *   - Tubular_Steel_Booth_Frames_6x: 6 interlocking snap-frame tubular steel market booths with
 *     weighted bases, pitched gable trusses, coupling sleeves, and telescoping awning poles.
 *   - Warm_Canvas_Tarp_Canopies: Vertex-shared draped canvas & tarp canopies in warm terracotta,
 *     crimson, golden ochre, jade-emerald, and manta cream with realistic catenary fabric sag,
 *     side sun-flaps, and tie-down cords.
 *   - Vinyl_And_Print_Display_Racks: 6 flip-bin LP vinyl record crates with 12-inch records,
 *     portable turntable listening deck, and 3 A-frame poster/zine silkscreen display racks.
 *   - Handicraft_And_Textile_Tables: Draped artisan trestle tables, stepped jewelry & pottery
 *     risers, lathed ceramic vessels, and hanging woven serape/garment display racks.
 *   - Acoustic_Busker_Gear_Corner: Woven performance rug, sculpted acoustic guitar on A-frame
 *     stand, vintage combo amp, tripod boom mic stand with coiled cable, cajon drum, and open
 *     hardshell guitar tip case.
 *   - Folding_Stools_And_Crates: 8 X-frame canvas folding stools, slatted wooden crates,
 *     vendor water cooler jug, and tubular hand-truck dolly (diablito).
 *   - Festoon_Warm_Bulb_Garlands: 4 perimeter festoon poles (Y <= 3.72 m) & crisscrossing
 *     catenary bulb garlands illuminating the central aisle and booth interiors.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "P17");
if (!entry) {
  throw new Error("Shard P17 not found in WORK_QUEUE.json");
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
      mb.addVertex(x, y, z, nrmX, 1.0, nrmZ, x * 0.45, z * 0.45, colors[idx]);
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
 * Vertex-shared draped gable market tarp canopy with catenary fabric sag, front visor awning & valance.
 */
function addDrapedBoothTarp(mb, cx, cz, widthX, depthZ, eaveY, ridgeY, frontSign, colMain, colStripe) {
  const segX = 24;
  const segZ = 24;
  const start = mb.vertexCount;
  const hx = widthX * 0.5 + 0.14;
  const hz = depthZ * 0.5 + 0.14;

  for (let iz = 0; iz <= segZ; iz++) {
    const vz = iz / segZ;
    // Local Z runs from back (-1) to front (+1 along frontSign)
    let localZ;
    let baseH;
    let isValance = false;
    if (iz === 0) {
      // Rear vertical sun-flap drop
      localZ = -hz;
      baseH = eaveY - 1.15;
      isValance = true;
    } else if (iz === segZ) {
      // Front scalloped valance drop
      localZ = hz + 0.58;
      baseH = eaveY - 0.42;
      isValance = true;
    } else if (iz === segZ - 1) {
      // Front projecting visor tip
      localZ = hz + 0.58;
      baseH = eaveY - 0.22;
    } else {
      const tSpan = (iz - 1) / (segZ - 2); // 0..1 across main roof
      localZ = -hz + 2 * hz * tSpan;
      const gable = 1.0 - Math.abs(tSpan * 2 - 1);
      baseH = eaveY + (ridgeY - eaveY) * gable;
    }

    for (let ix = 0; ix <= segX; ix++) {
      const vx = ix / segX;
      const x = cx - hx + 2 * hx * vx;
      const sag = isValance
        ? 0.045 * Math.abs(Math.sin(vx * Math.PI * 6))
        : -0.055 * Math.sin(vx * Math.PI * 2) * (0.4 + 0.6 * Math.sin(vz * Math.PI));
      const y = baseH + sag;
      const z = cz + frontSign * localZ;
      const stripe = Math.floor(vx * 6) % 2 === 0 ? colMain : colStripe;
      const ny = isValance ? 0.15 : 1.0;
      const nz = isValance ? (iz === 0 ? -frontSign : frontSign) : 0.0;
      mb.addVertex(x, y, z, 0, ny, nz, vx * 2.0, vz * 2.0, shadeColor(stripe, 0.90 + 0.12 * (y - eaveY + 0.5)));
    }
  }

  const stride = segX + 1;
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = start + iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (frontSign > 0) {
        mb.addQuad(a, c, d, b);
      } else {
        mb.addQuad(a, b, d, c);
      }
    }
  }
}

function buildP17() {
  const scene = new GltfSceneBuilder("P17_Pack_Tianguis_Cultural_Toldos_Modulos");

  // Warm Zero-Blue Tianguis Cultural PBR Materials (doubleSided on canvas tarps!)
  const matParkStone = scene.addMaterial("Adoquin_Parque_Agua_Azul", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matTubularSteel = scene.addMaterial("Acero_Tubular_Galvanizado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matCanvasTarp = scene.addMaterial("Lona_Y_Manta_Tianguis_DobleCara", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matWoodCraft = scene.addMaterial("Madera_Cajas_Mesas_Y_Guitarra", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.64,
  });
  const matVinylGear = scene.addMaterial("Vinilo_Amplificador_Y_Herrajes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.38,
  });
  const matFestoonGlow = scene.addMaterial("Focos_Calidos_Tianguis", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.58, 0.16],
  });

  // Palette from WORK_QUEUE.json: ["#D96B27", "#C83E2B", "#E6B44C", "#2D6A4F", "#F2E6D4", "#3A3531"]
  const colTerracotta = hexToLinear("#D96B27");
  const colCrimson = hexToLinear("#C83E2B");
  const colOchre = hexToLinear("#E6B44C");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#3D8060");
  const colMantaCream = hexToLinear("#F2E6D4");
  const colStone = hexToLinear("#D4C3AC");
  const colStoneDark = hexToLinear("#9A8B78");
  const colCharcoal = hexToLinear("#3A3531");
  const colVinylBlack = hexToLinear("#22201E");
  const colGalvSteel = hexToLinear("#B8B2A8");
  const colWoodLight = hexToLinear("#C8965E");
  const colWoodRich = hexToLinear("#7D4E2D");
  const colAmberBulb = hexToLinear("#FFB74D");

  const childNodes = [];

  // 6 Booth definitions (3 along North row Z = -4.05 facing +Z, 3 along South row Z = +4.05 facing -Z)
  const booths = [
    { id: 0, cx: -7.2, cz: -4.05, w: 4.4, d: 2.9, frontSign: 1, colA: colTerracotta, colB: colMantaCream, kind: "vinyl" },
    { id: 1, cx: -1.8, cz: -4.05, w: 4.4, d: 2.9, frontSign: 1, colA: colOchre, colB: colCrimson, kind: "prints" },
    { id: 2, cx: 3.6, cz: -4.05, w: 4.4, d: 2.9, frontSign: 1, colA: colJade, colB: colMantaCream, kind: "textile" },
    { id: 3, cx: -7.2, cz: 4.05, w: 4.4, d: 2.9, frontSign: -1, colA: colCrimson, colB: colOchre, kind: "vinyl" },
    { id: 4, cx: -1.8, cz: 4.05, w: 4.4, d: 2.9, frontSign: -1, colA: colMantaCream, colB: colTerracotta, kind: "craft" },
    { id: 5, cx: 3.6, cz: 4.05, w: 4.4, d: 2.9, frontSign: -1, colA: colOchre, colB: colJade, kind: "craft" },
  ];

  // =========================================================================
  // 1. Paved_Market_Grid_Base (22 x 14 m grounded Parque Agua Azul plaza + stall grid lines)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Paved_Market_Grid_Base");
    const mb = grp.addPrimitive(matParkStone, "parque_agua_azul_pavers_and_curbs");

    // Full 22.0 x 14.0 m grounded base slab strictly seated at Y = 0.000 m (X in [-11,+11], Z in [-7,+7])
    mb.addBox(0, 0.08, 0, 22.0, 0.16, 14.0, colCharcoal, { groundY: 0.0, aoStrength: 0.22 });

    // Sculpted stone paver market plaza relief grid (Y = 0.18 m)
    addReliefGrid(mb, -10.88, 10.88, -6.88, 6.88, 76, 48, (x, z, ix, iz) => {
      const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.003 : 0.003;
      const inAisle = Math.abs(z) < 2.05;
      const isPaintLine = !inAisle && (Math.abs((x + 9.9) % 5.4) < 0.14 || Math.abs(Math.abs(z) - 2.55) < 0.10);
      let c = ((ix + iz) % 3 === 0) ? colStoneDark : colStone;
      if (isPaintLine) c = colOchre;
      else if (inAisle && ((ix + iz) % 2 === 0)) c = shadeColor(colMantaCream, 0.92);
      return { y: 0.18 + joint, rgba: shadeColor(c, 0.95 + 0.07 * ((ix * 3 + iz) % 3) * 0.4) };
    });

    // Beveled perimeter curbstones + 2 East-end Parque Agua Azul raised stone planter curb benches
    for (const sz of [-6.90, 6.90]) {
      mb.addBox(0, 0.12, sz, 21.96, 0.22, 0.20, colMantaCream, { groundY: 0.0 });
    }
    for (const sx of [-10.90, 10.90]) {
      mb.addBox(sx, 0.12, 0, 0.20, 0.22, 13.60, colMantaCream, { groundY: 0.0 });
    }
    for (const pz of [-5.1, 5.1]) {
      mb.addRing(8.8, 0.18, pz, 0.72, 1.16, 0.36, 12, colStone, { groundY: 0.18, aoStrength: 0.30 });
      mb.addTreeCluster(8.8, 0.22, pz, 1, 0.2, 3.10, colWoodRich, colJade, {
        seed: pz > 0 ? 901 : 902,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 9,
        groundY: 0.22,
      });
    }

    childNodes.push(scene.addNode({ name: "Paved_Market_Grid_Base", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Tubular_Steel_Booth_Frames_6x (6 snap-frame galvanized tubular steel market structures)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Tubular_Steel_Booth_Frames_6x");
    const mbSteel = grp.addPrimitive(matTubularSteel, "snap_frame_tubular_steel_scaffolding");
    const mbWeight = grp.addPrimitive(matVinylGear, "corner_leg_weights_and_couplings");

    const eaveY = 2.38;
    const ridgeY = 3.08;

    for (const b of booths) {
      const hx = b.w * 0.5;
      const hz = b.d * 0.5;

      // 6 vertical tubular legs (4 corners + 2 mid-span legs) + concrete/sandbag foot weights
      for (const lx of [b.cx - hx, b.cx, b.cx + hx]) {
        for (const lz of [b.cz - hz, b.cz + hz]) {
          mbSteel.addCylinder(lx, 0.18, lz, 0.022, 0.022, eaveY - 0.18, 6, colGalvSteel, {
            capTop: false,
            capBottom: false,
            groundY: 0.18,
          });
          mbWeight.addCylinder(lx, 0.18, lz, 0.11, 0.09, 0.18, 8, colCharcoal, { groundY: 0.18 });
          // Snap-pin coupling collar
          mbWeight.addCylinder(lx, 1.35, lz, 0.028, 0.028, 0.09, 6, colCharcoal, { groundY: 1.2 });
        }
        // Gable roof truss A-frame at left, center & right stations
        mbSteel.addTube(
          [[lx, eaveY, b.cz - hz], [lx, ridgeY, b.cz], [lx, eaveY, b.cz + hz]],
          0.020,
          6,
          colGalvSteel,
          { groundY: 2.0 }
        );
        mbSteel.addTube([[lx, eaveY + 0.04, b.cz - hz], [lx, eaveY + 0.04, b.cz + hz]], 0.015, 5, colGalvSteel, {
          groundY: 2.0,
        });
      }

      // Longitudinal eave purlins, ridge pole, rear crossbar & telescoping front visor outrigger poles
      for (const [py, pz] of [
        [eaveY, b.cz - hz],
        [eaveY, b.cz + hz],
        [ridgeY, b.cz],
        [1.45, b.cz - b.frontSign * hz],
      ]) {
        mbSteel.addTube([[b.cx - hx, py, pz], [b.cx + hx, py, pz]], 0.020, 6, colGalvSteel, { groundY: 1.4 });
      }
      // Front visor outriggers
      const zVisor = b.cz + b.frontSign * (hz + 0.56);
      mbSteel.addTube([[b.cx - hx, 2.16, zVisor], [b.cx + hx, 2.16, zVisor]], 0.017, 5, colGalvSteel, { groundY: 2.0 });
      for (const sx of [b.cx - hx, b.cx + hx]) {
        mbSteel.addTube([[sx, eaveY, b.cz + b.frontSign * hz], [sx, 2.16, zVisor]], 0.016, 5, colGalvSteel, { groundY: 2.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Tubular_Steel_Booth_Frames_6x", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Warm_Canvas_Tarp_Canopies (6 draped canvas & manta tarps + taut bungee tie-down cords)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Canvas_Tarp_Canopies");
    const mbTarp = grp.addPrimitive(matCanvasTarp, "draped_tianguis_canvas_tarps");
    const mbCord = grp.addPrimitive(matVinylGear, "tarp_tie_down_cords");

    for (const b of booths) {
      addDrapedBoothTarp(mbTarp, b.cx, b.cz, b.w, b.d, 2.40, 3.11, b.frontSign, b.colA, b.colB);

      // Corner taut tie-down guy cords securing the canvas corners to the steel legs
      for (const sx of [-1, 1]) {
        const xCorner = b.cx + sx * (b.w * 0.5 + 0.12);
        const zFront = b.cz + b.frontSign * (b.d * 0.5 + 0.58);
        mbCord.addTube(
          [[xCorner, 2.14, zFront], [b.cx + sx * b.w * 0.5, 1.45, b.cz + b.frontSign * b.d * 0.5]],
          0.008,
          4,
          colCharcoal,
          { groundY: 1.4 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Warm_Canvas_Tarp_Canopies", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Vinyl_And_Print_Display_Racks (LP flip-bins, vinyl discs, turntable & poster A-frames)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Vinyl_And_Print_Display_Racks");
    const mbWood = grp.addPrimitive(matWoodCraft, "vinyl_flip_bins_and_print_frames");
    const mbVinyl = grp.addPrimitive(matVinylGear, "vinyl_lp_records_and_turntable_deck");
    const mbArt = grp.addPrimitive(matCanvasTarp, "colorful_album_sleeves_and_gig_posters");

    const sleevePalette = [colTerracotta, colCrimson, colOchre, colJadeLight, colMantaCream];

    // Populate Booths 0 & 3 with Vinyl LP Crates + Portable Listening Turntable
    for (const bIdx of [0, 3]) {
      const b = booths[bIdx];
      const tableZ = b.cz + b.frontSign * 0.65;
      mbWood.addBox(b.cx, 0.18 + 0.39, tableZ, 3.80, 0.06, 0.86, colWoodLight, { groundY: 0.18 });
      for (const lx of [-1.7, 0.0, 1.7]) {
        for (const lz of [-0.36, 0.36]) {
          mbVinyl.addCylinder(b.cx + lx, 0.18, tableZ + lz, 0.02, 0.02, 0.76, 5, colCharcoal, { groundY: 0.18 });
        }
      }

      // 4 Wooden Flip-Bin LP Record Crates packed with tilted 12-inch vinyl sleeves & protruding LP discs
      for (let c = 0; c < 4; c++) {
        const cx = b.cx - 1.35 + c * 0.72;
        mbWood.addBox(cx, 1.08, tableZ, 0.56, 0.30, 0.62, colWoodRich, { groundY: 0.9, aoStrength: 0.30 });
        for (let r = 0; r < 9; r++) {
          const rz = tableZ - 0.22 + r * 0.055;
          const sCol = sleevePalette[(c * 3 + r) % sleevePalette.length];
          mbArt.addBox(cx, 1.25, rz, 0.48, 0.46, 0.014, sCol, { groundY: 1.0 });
        }
        // Protruding half-pulled black 12-inch vinyl record disc with warm center label!
        mbVinyl.addCylinder(cx + 0.04, 1.38, tableZ + 0.05, 0.21, 0.21, 0.012, 16, colVinylBlack, { groundY: 1.2 });
        mbArt.addCylinder(cx + 0.04, 1.382, tableZ + 0.05, 0.07, 0.07, 0.014, 10, colCrimson, { groundY: 1.2 });
      }

      // Portable DJ/Listening Turntable + Headphones at right end of vinyl counter
      const tx = b.cx + 1.42;
      mbVinyl.addBox(tx, 1.00, tableZ, 0.54, 0.10, 0.44, colCharcoal, { groundY: 0.9 });
      mbVinyl.addCylinder(tx - 0.05, 1.05, tableZ, 0.17, 0.17, 0.025, 18, colVinylBlack, { groundY: 1.0 });
      mbArt.addCylinder(tx - 0.05, 1.055, tableZ, 0.055, 0.055, 0.028, 10, colOchre, { groundY: 1.0 });
      mbVinyl.addTube([[tx + 0.18, 1.08, tableZ - 0.14], [tx + 0.12, 1.08, tableZ + 0.06], [tx + 0.04, 1.07, tableZ + 0.08]], 0.008, 4, colGalvSteel, {
        groundY: 1.0,
      });
    }

    // Populate Booth 1 with 3 A-Frame Silkscreen Gig-Poster & Art-Print Display Racks + Zine Spinner
    {
      const b = booths[1];
      for (let a = -1; a <= 1; a++) {
        const rx = b.cx + a * 1.28;
        const rz = b.cz + 0.55;
        // A-frame wooden easel legs & print display boards
        mbWood.addBox(rx, 0.18 + 0.78, rz - 0.24, 0.92, 1.48, 0.04, colWoodRich, { groundY: 0.18 });
        mbWood.addBox(rx, 0.18 + 0.78, rz + 0.24, 0.92, 1.48, 0.04, colWoodRich, { groundY: 0.18 });
        for (let py = 0; py < 2; py++) {
          for (let px = -1; px <= 1; px += 2) {
            const pCol = sleevePalette[(a + 2 + py + (px > 0 ? 1 : 0)) % sleevePalette.length];
            mbArt.addBox(rx + px * 0.22, 0.68 + py * 0.64, rz + 0.27, 0.36, 0.50, 0.015, pCol, { groundY: 0.4 });
          }
        }
      }
      // Rotating wire-tower Fanzine & Postcard Carousel at aisle edge
      const zx = b.cx + 1.85;
      const zz = b.cz + 1.42;
      mbVinyl.addCylinder(zx, 0.18, zz, 0.26, 0.04, 1.62, 8, colCharcoal, { groundY: 0.18 });
      for (let tier = 0; tier < 4; tier++) {
        mbArt.addCylinder(zx, 0.62 + tier * 0.28, zz, 0.22, 0.22, 0.20, 6, sleevePalette[tier], { groundY: 0.5 });
      }
    }

    childNodes.push(scene.addNode({ name: "Vinyl_And_Print_Display_Racks", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Handicraft_And_Textile_Tables (Draped artisan tables, ceramic bowls & hanging textiles)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Handicraft_And_Textile_Tables");
    const mbCloth = grp.addPrimitive(matCanvasTarp, "draped_tablecloths_and_hanging_serapes");
    const mbCraft = grp.addPrimitive(matWoodCraft, "stepped_risers_and_lathed_pottery");
    const mbRack = grp.addPrimitive(matTubularSteel, "garment_and_jewelry_display_bars");

    // Populate Booths 2, 4, and 5 with artisan handicraft tables, lathed Tlaquepaque ceramics & hanging serapes
    for (const bIdx of [2, 4, 5]) {
      const b = booths[bIdx];
      const tz = b.cz + b.frontSign * 0.62;

      // Draped woven market tablecloth over front counter
      mbCloth.addBox(b.cx, 0.18 + 0.38, tz, 3.86, 0.76, 0.92, bIdx === 2 ? colCrimson : colJade, {
        groundY: 0.18,
        aoStrength: 0.34,
      });
      mbCloth.addBox(b.cx, 0.95, tz, 3.90, 0.03, 0.96, colOchre, { groundY: 0.8 });

      // Stepped wooden jewelry/craft risers + 12 lathed artisan ceramic bowls, vases & gourds per booth
      mbCraft.addBox(b.cx - 0.85, 1.05, tz - b.frontSign * 0.14, 1.65, 0.18, 0.42, colWoodRich, { groundY: 0.9 });
      for (let p = 0; p < 12; p++) {
        const px = b.cx - 1.68 + p * 0.30;
        const py = p < 6 ? 1.14 : 0.96;
        const pz = p < 6 ? tz - b.frontSign * 0.14 : tz + b.frontSign * 0.14;
        const potCol = p % 3 === 0 ? colTerracotta : (p % 3 === 1 ? colOchre : colCrimson);
        mbCraft.addLathe(
          px, py, pz,
          [
            [0.07, 0.00],
            [0.13, 0.09],
            [0.14, 0.15],
            [0.10, 0.20],
            [0.06, 0.24],
            [0.09, 0.28],
            [0.00, 0.26],
          ],
          16,
          potCol,
          { groundY: py }
        );
      }

      // Rear hanging woven Serape / Embroidered Textile display rail with 7 draped fabrics
      const rz = b.cz - b.frontSign * 0.92;
      mbRack.addTube([[b.cx - 1.85, 2.08, rz], [b.cx + 1.85, 2.08, rz]], 0.018, 8, colGalvSteel, { groundY: 1.8 });
      const texColors = [colTerracotta, colOchre, colCrimson, colJadeLight, colMantaCream];
      for (let g = 0; g < 7; g++) {
        const gx = b.cx - 1.56 + g * 0.52;
        const gCol = texColors[(bIdx + g) % texColors.length];
        mbCloth.addBox(gx, 1.56, rz, 0.42, 0.96, 0.04, gCol, { yaw: 0.12 * ((g % 2) * 2 - 1), groundY: 1.0 });
        mbCloth.addBox(gx, 1.24, rz + 0.025, 0.42, 0.14, 0.015, colOchre, { yaw: 0.12 * ((g % 2) * 2 - 1), groundY: 1.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Handicraft_And_Textile_Tables", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Acoustic_Busker_Gear_Corner (Sculpted guitar, combo amp, mic stand, cajon & open tip case)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Acoustic_Busker_Gear_Corner");
    const mbRug = grp.addPrimitive(matCanvasTarp, "busker_woven_performance_rug_and_case_lining");
    const mbWood = grp.addPrimitive(matWoodCraft, "sculpted_acoustic_guitar_and_cajon_drum");
    const mbGear = grp.addPrimitive(matVinylGear, "combo_amp_mic_stand_and_coiled_cables");
    const mbChrome = grp.addPrimitive(matTubularSteel, "mic_boom_tuning_pegs_and_tip_coins");

    const bx = 8.45;
    const bz = 0.0;

    // Woven Zapotec/Tonalteca performance rug on the East plaza corner
    addReliefGrid(mbRug, bx - 1.65, bx + 1.65, bz - 1.95, bz + 1.95, 18, 22, (x, z, ix, iz) => {
      const band = Math.abs(iz - 11) % 3;
      const c = band === 0 ? colCrimson : (band === 1 ? colOchre : colMantaCream);
      return { y: 0.192, rgba: shadeColor(c, 0.94 + 0.08 * ((ix + iz) % 2)) };
    });

    // 1. Sculpted Figure-8 Acoustic Guitar resting upright on A-Frame Stand at (bx - 0.55, bz - 0.65)
    {
      const gx = bx - 0.55;
      const gz = bz - 0.65;
      // Tubular A-frame guitar stand
      mbGear.addTube([[gx - 0.22, 0.19, gz + 0.18], [gx, 0.62, gz - 0.08], [gx + 0.22, 0.19, gz + 0.18]], 0.014, 6, colCharcoal, {
        groundY: 0.19,
      });
      // Figure-8 acoustic spruce/mahogany body (lower bout + waist + upper bout)
      mbWood.addCylinder(gx, 0.30, gz, 0.21, 0.21, 0.11, 20, colWoodLight, { yaw: 0, groundY: 0.25 });
      // Upright guitar body built along Y using stacked sculpted cylinders/ellipsoids!
      mbWood.addSphere(gx, 0.44, gz + 0.04, 0.21, 0.19, 0.06, 10, 16, colWoodLight, { groundY: 0.25 });
      mbWood.addSphere(gx, 0.66, gz + 0.02, 0.16, 0.15, 0.055, 10, 16, colWoodLight, { groundY: 0.25 });
      // Soundhole & rosette ring
      mbGear.addCylinder(gx, 0.60, gz + 0.075, 0.055, 0.055, 0.015, 14, colVinylBlack, { groundY: 0.5 });
      mbWood.addBox(gx, 0.42, gz + 0.095, 0.11, 0.03, 0.02, colWoodRich, { groundY: 0.4 });
      // Mahogany neck + fretboard + slotted headstock + 6 chrome tuning pegs
      mbWood.addBox(gx, 1.00, gz + 0.01, 0.052, 0.46, 0.026, colWoodRich, { groundY: 0.8 });
      mbWood.addBox(gx, 1.29, gz - 0.005, 0.075, 0.15, 0.022, colWoodRich, { groundY: 1.1 });
      for (const py of [1.24, 1.29, 1.34]) {
        mbChrome.addTube([[gx - 0.065, py, gz], [gx + 0.065, py, gz]], 0.006, 5, colGalvSteel, { groundY: 1.1 });
      }
    }

    // 2. Vintage Tweed/Tolex Busker Portable Combo Amplifier + Control Knobs at (bx - 0.72, bz + 0.78)
    {
      const ax = bx - 0.72;
      const az = bz + 0.78;
      mbGear.addBox(ax, 0.19 + 0.25, az, 0.34, 0.50, 0.56, colCharcoal, { yaw: -0.35, groundY: 0.19, aoStrength: 0.30 });
      mbRug.addBox(ax + 0.15, 0.19 + 0.23, az + 0.05, 0.04, 0.38, 0.46, colTerracotta, { yaw: -0.35, groundY: 0.19 });
      for (let k = -2; k <= 2; k++) {
        mbChrome.addCylinder(ax + 0.06 * Math.sin(0.35) * k, 0.70, az + k * 0.08, 0.016, 0.016, 0.02, 8, colOchre, {
          groundY: 0.6,
        });
      }
    }

    // 3. Cajon Peruano Wooden Percussion Drum Seat at (bx - 0.15, bz + 0.05)
    mbWood.addBox(bx - 0.15, 0.19 + 0.24, bz + 0.05, 0.32, 0.48, 0.32, colWoodRich, { groundY: 0.19, aoStrength: 0.32 });
    mbWood.addBox(bx - 0.315, 0.19 + 0.24, bz + 0.05, 0.015, 0.46, 0.30, colWoodLight, { groundY: 0.19 });

    // 4. Tripod Boom Vocal Microphone Stand + Dynamic Mic + Coiled XLR Cable on Rug
    {
      const mx = bx - 0.68;
      const mz = bz + 0.05;
      for (let leg = 0; leg < 3; leg++) {
        const a = (TAU * leg) / 3;
        mbGear.addTube([[mx, 0.34, mz], [mx + 0.28 * Math.cos(a), 0.195, mz + 0.28 * Math.sin(a)]], 0.012, 5, colCharcoal, {
          groundY: 0.19,
        });
      }
      mbChrome.addCylinder(mx, 0.32, mz, 0.013, 0.011, 1.12, 8, colGalvSteel, { groundY: 0.3 });
      mbChrome.addTube([[mx - 0.18, 1.34, mz], [mx + 0.34, 1.56, mz]], 0.010, 6, colGalvSteel, { groundY: 1.3 });
      mbChrome.addSphere(mx + 0.36, 1.57, mz, 0.028, 0.028, 0.028, 6, 8, colGalvSteel, { groundY: 1.5 });
      // Snaking XLR audio cable between mic stand and combo amp
      const cablePts = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        cablePts.push([
          mx + 0.18 * Math.sin(TAU * t),
          0.20,
          mz + 0.72 * t,
        ]);
      }
      mbGear.addTube(cablePts, 0.008, 5, colVinylBlack, { groundY: 0.19 });
    }

    // 5. Open Velvet-Lined Hardshell Guitar Case at Aisle Edge collecting Golden Tip Coins!
    {
      const cx = bx - 1.15;
      const cz = bz - 0.10;
      mbGear.addBox(cx, 0.22, cz, 0.44, 0.07, 1.02, colVinylBlack, { yaw: 0.18, groundY: 0.19 });
      mbRug.addBox(cx, 0.26, cz, 0.38, 0.02, 0.94, colCrimson, { yaw: 0.18, groundY: 0.19 });
      // Propped-open case lid
      mbGear.addBox(cx + 0.21, 0.40, cz, 0.04, 0.38, 1.02, colVinylBlack, { yaw: 0.18, groundY: 0.22 });
      for (let coin = 0; coin < 8; coin++) {
        mbChrome.addCylinder(cx - 0.06 + (coin % 3) * 0.07, 0.27, cz - 0.26 + coin * 0.08, 0.025, 0.025, 0.008, 10, colOchre, {
          groundY: 0.26,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Acoustic_Busker_Gear_Corner", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Folding_Stools_And_Crates (8 X-frame canvas stools, wooden crates, cooler & diablito)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Folding_Stools_And_Crates");
    const mbSteel = grp.addPrimitive(matTubularSteel, "folding_stool_legs_and_diablito_frame");
    const mbSeat = grp.addPrimitive(matCanvasTarp, "stool_canvas_seats_and_cooler_body");
    const mbCrate = grp.addPrimitive(matWoodCraft, "slatted_wooden_transport_crates");

    // 6 X-Frame Folding Vendor Stools behind each booth + 2 listener stools near Busker Corner
    const stoolCoords = [
      ...booths.map((b) => [b.cx + 0.65, b.cz - b.frontSign * 0.42, b.colA]),
      [7.15, -1.35, colJade],
      [7.15, 1.35, colTerracotta],
    ];
    for (const [sx, sz, sCol] of stoolCoords) {
      mbSteel.addTube([[sx - 0.18, 0.19, sz - 0.16], [sx + 0.18, 0.62, sz - 0.16]], 0.012, 5, colGalvSteel, { groundY: 0.18 });
      mbSteel.addTube([[sx + 0.18, 0.19, sz - 0.16], [sx - 0.18, 0.62, sz - 0.16]], 0.012, 5, colGalvSteel, { groundY: 0.18 });
      mbSteel.addTube([[sx - 0.18, 0.19, sz + 0.16], [sx + 0.18, 0.62, sz + 0.16]], 0.012, 5, colGalvSteel, { groundY: 0.18 });
      mbSteel.addTube([[sx + 0.18, 0.19, sz + 0.16], [sx - 0.18, 0.62, sz + 0.16]], 0.012, 5, colGalvSteel, { groundY: 0.18 });
      mbSeat.addBox(sx, 0.63, sz, 0.38, 0.03, 0.34, sCol, { groundY: 0.5 });
    }

    // Stacked Slatted Wooden Transport Crates & Orange Termo Water Jugs beside the booths
    for (const b of booths) {
      const kx = b.cx - 1.95;
      const kz = b.cz - b.frontSign * 0.95;
      for (let stack = 0; stack < 2; stack++) {
        const ky = 0.18 + stack * 0.36;
        for (const sl of [0.06, 0.18, 0.30]) {
          mbCrate.addBox(kx, ky + sl, kz, 0.52, 0.07, 0.38, stack === 0 ? colWoodRich : colWoodLight, {
            yaw: stack * 0.14,
            groundY: 0.18,
          });
        }
      }
    }
    // Classic orange vendor insulated water cooler jug (termo)
    mbSeat.addCylinder(-4.55, 0.18, -4.45, 0.19, 0.20, 0.48, 16, colTerracotta, { groundY: 0.18 });
    mbSeat.addCylinder(-4.55, 0.66, -4.45, 0.21, 0.20, 0.07, 16, colMantaCream, { groundY: 0.6 });

    // Classic Mexican Steel Hand-Truck Dolly ("Diablito de Carga") parked at (-9.9, -4.2)
    const dx = -9.90;
    const dz = -4.20;
    for (const wzOff of [-0.22, 0.22]) {
      mbSeat.addCylinder(dx - 0.12, 0.31, dz + wzOff, 0.13, 0.13, 0.05, 16, colCharcoal, { yaw: 0, groundY: 0.18 });
      mbSteel.addTube([[dx, 0.22, dz + wzOff], [dx - 0.18, 1.32, dz + wzOff]], 0.016, 6, colCrimson, { groundY: 0.18 });
    }
    mbSteel.addBox(dx + 0.16, 0.20, dz, 0.34, 0.02, 0.44, colCrimson, { groundY: 0.18 });
    mbSteel.addTube([[dx - 0.18, 1.32, dz - 0.22], [dx - 0.28, 1.38, dz], [dx - 0.18, 1.32, dz + 0.22]], 0.016, 6, colCrimson, {
      groundY: 1.2,
    });

    childNodes.push(scene.addNode({ name: "Folding_Stools_And_Crates", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Festoon_Warm_Bulb_Garlands (4 perimeter festoon poles <= 3.72 m & catenary bulb garlands)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Festoon_Warm_Bulb_Garlands");
    const mbWire = grp.addPrimitive(matVinylGear, "festoon_poles_and_catenary_cords");
    const mbBulb = grp.addPrimitive(matFestoonGlow, "warm_amber_edison_festoon_bulbs");

    // 4 Corner Steel Market Festoon Poles rising cleanly to Y = 3.70 m (strictly <= 3.80 m!)
    const poles = [
      [-10.2, -2.2],
      [10.2, -2.2],
      [-10.2, 2.2],
      [10.2, 2.2],
    ];
    for (const [px, pz] of poles) {
      mbWire.addCylinder(px, 0.18, pz, 0.065, 0.045, 3.52, 10, colCharcoal, { groundY: 0.18 });
    }

    const addGarland = (xA, yA, zA, xB, yB, zB, sagDepth, count) => {
      const pts = [];
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const x = xA + (xB - xA) * t;
        const z = zA + (zB - zA) * t;
        const y = yA + (yB - yA) * t - sagDepth * Math.sin(Math.PI * t);
        pts.push([x, y, z]);
        if (i > 0 && i < count) {
          mbWire.addCylinder(x, y - 0.04, z, 0.016, 0.018, 0.04, 8, colCharcoal, { groundY: 2.0 });
          mbBulb.addSphere(x, y - 0.085, z, 0.042, 0.056, 0.042, 8, 12, colAmberBulb, {
            groundY: 2.0,
            aoStrength: 0.02,
          });
        }
      }
      mbWire.addTube(pts, 0.010, 5, colCharcoal, { groundY: 2.5 });
    };

    // Overhead longitudinal & zig-zag festival bulb garlands along the central market aisle & busker stage
    addGarland(-10.2, 3.64, -2.2, 10.2, 3.64, -2.2, 0.42, 18);
    addGarland(-10.2, 3.64, 2.2, 10.2, 3.64, 2.2, 0.42, 18);
    addGarland(-10.2, 3.64, -2.2, -3.4, 3.60, 2.2, 0.34, 10);
    addGarland(-3.4, 3.60, 2.2, 3.4, 3.60, -2.2, 0.34, 10);
    addGarland(3.4, 3.60, -2.2, 10.2, 3.64, 2.2, 0.34, 10);
    addGarland(10.2, 3.64, -2.2, 10.2, 3.64, 2.2, 0.26, 8);

    // Interior warm vendor bulb strings hung under each of the 6 booth ridge poles
    for (const b of booths) {
      addGarland(b.cx - b.w * 0.46, 2.86, b.cz, b.cx + b.w * 0.46, 2.86, b.cz, 0.14, 6);
    }

    childNodes.push(scene.addNode({ name: "Festoon_Warm_Bulb_Garlands", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (TianguisCultural_Root)
  // =========================================================================
  scene.addNode({
    name: "TianguisCultural_Root",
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
    builderScript: "build_P17.mjs",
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
  console.log("Built P17:", JSON.stringify(stats));
}

buildP17();
