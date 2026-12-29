#!/usr/bin/env node
/**
 * Wave-3 Props Kitbash Shard Builder: P20 — Pack Mobiliario Urbano MiBici y Estaciones
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (18 x 3.2 x 12 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - Sidewalk_Tactile_Platform: 18 x 12 m grounded urban sidewalk & protected emerald Ciclovia
 *     platform (Y = 0.000 m), sculpted paver relief, raised amber podotactile guidance strips,
 *     ADA curb ramp, and painted bike-lane chevron inlays.
 *   - MiBici_16Dock_Solar_Station: Expanded 16-dock Guadalajara MiBici station with galvanized
 *     spine, 16 A-frame smart locking docks with status LEDs, map kiosk, and angled solar mast.
 *   - Sculpted_Orange_City_Bikes_10x: 10 detailed sculpted orange MiBici step-through city
 *     bicycles with spoked 26-inch wheels, full fenders, chain guards, cruiser handlebars,
 *     ergonomic saddles, and front commuter wire baskets.
 *   - Timber_And_Steel_Parklet: Modular sidewalk parklet with slatted parota-timber deck,
 *     wrap-around lounge benches, laptop bar rail, steel planters, and overhead shade pergola.
 *   - Dual_Stream_Recycling_Bins: 3 dual/triple-stream Puntos Limpios recycling stations plus
 *     2 dual-height urban drinking fountains with ground-level dog water bowls.
 *   - Ciclovia_Curb_And_Flex_Bollards: 12 trapezoidal concrete bike-lane separators, 12 orange
 *     flexible delineator bollards with amber reflective collars, and 4 inverted-U bike racks.
 *   - Concrete_Planter_Benches: 4 monolithic sand-concrete planter benches with slatted timber
 *     seats, warm under-bench LED coves, and sculpted multi-blade Jalisco agave rosettes.
 *   - Solar_Smart_Charging_Totem: 2 contemporary solar smart-charging & Zero-Blue amber transit
 *     information totems rising cleanly to Y = 3.16 m.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "P20");
if (!entry) {
  throw new Error("Shard P20 not found in WORK_QUEUE.json");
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
 * Sculpted Guadalajara MiBici 3-speed step-through city bicycle docked along +Z from front wheel at (bx, y0, zFrontAxle).
 */
function addMiBiciBicycle(mbOrange, mbDark, mbChrome, mbGlow, bx, y0, zFront, colOrange, colDark, colSilver, colGreen, colAmber) {
  const wheelR = 0.33;
  const zRear = zFront + 1.08;
  const axleY = y0 + wheelR + 0.02;

  // 1. Front & Rear 26-inch Wheels (rubber tire torus + alloy rim + hub + 14 spokes + orange fenders)
  for (const [wz, isFront] of [[zFront, true], [zRear, false]]) {
    const tirePts = [];
    const rimPts = [];
    const segs = 24;
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      tirePts.push([bx, axleY + wheelR * Math.sin(a), wz + wheelR * Math.cos(a)]);
      rimPts.push([bx, axleY + (wheelR - 0.032) * Math.sin(a), wz + (wheelR - 0.032) * Math.cos(a)]);
    }
    mbDark.addTube(tirePts, 0.024, 8, colDark, { groundY: y0 });
    mbChrome.addTube(rimPts, 0.012, 5, colSilver, { groundY: y0 });

    // Hub axle
    mbChrome.addTube([[bx - 0.055, axleY, wz], [bx + 0.055, axleY, wz]], 0.022, 6, colSilver, { groundY: y0 });

    // 14 radial stainless steel spokes
    for (let s = 0; s < 14; s++) {
      const a = (TAU * s) / 14;
      const sideOff = (s % 2 === 0 ? 1 : -1) * 0.028;
      mbChrome.addTube(
        [
          [bx + sideOff, axleY, wz],
          [bx, axleY + (wheelR - 0.034) * Math.sin(a), wz + (wheelR - 0.034) * Math.cos(a)],
        ],
        0.004,
        4,
        colSilver,
        { groundY: y0 }
      );
    }

    // Orange curved city mudguard fender
    const fendPts = [];
    const a0 = isFront ? Math.PI * 0.18 : -Math.PI * 0.05;
    const a1 = isFront ? Math.PI * 0.88 : Math.PI * 0.92;
    for (let f = 0; f <= 11; f++) {
      const a = a0 + ((a1 - a0) * f) / 11;
      fendPts.push([bx, axleY + (wheelR + 0.032) * Math.sin(a), wz + (wheelR + 0.032) * Math.cos(a)]);
    }
    mbOrange.addTube(fendPts, 0.024, 6, colOrange, { groundY: y0 });
  }

  // 2. Signature MiBici Low-Step Hydroformed Orange Frame + Fork + Rear Stays
  const bbZ = zFront + 0.62;
  const bbY = axleY - 0.04;
  const headBot = [bx, axleY + 0.34, zFront + 0.10];
  const headTop = [bx, axleY + 0.54, zFront + 0.15];
  const seatTop = [bx, axleY + 0.46, zFront + 0.76];

  // Front fork blades
  for (const fx of [-0.042, 0.042]) {
    mbOrange.addTube([[bx + fx, axleY, zFront], [bx + fx * 0.6, axleY + 0.28, zFront + 0.08], headBot], 0.016, 5, colOrange, {
      groundY: y0,
    });
  }
  // Head tube & seat tube
  mbOrange.addTube([headBot, headTop], 0.024, 6, colOrange, { groundY: y0 });
  mbOrange.addTube([[bx, bbY, bbZ], seatTop], 0.022, 6, colOrange, { groundY: y0 });

  // Curved step-through hydroformed twin-spar main down tube
  mbOrange.addTube(
    [
      [bx, axleY + 0.44, zFront + 0.13],
      [bx, axleY + 0.16, zFront + 0.32],
      [bx, bbY + 0.03, zFront + 0.50],
      [bx, bbY, bbZ],
    ],
    0.026,
    6,
    colOrange,
    { groundY: y0 }
  );
  // Chainstays & seatstays
  for (const sx of [-0.045, 0.045]) {
    mbOrange.addTube([[bx + sx * 0.5, bbY, bbZ], [bx + sx, axleY, zRear]], 0.013, 4, colOrange, { groundY: y0 });
    mbOrange.addTube([[bx + sx * 0.4, seatTop[1] - 0.04, seatTop[2]], [bx + sx, axleY, zRear]], 0.012, 4, colOrange, {
      groundY: y0,
    });
  }

  // Enclosed green/orange MiBici drivetrain chain guard + cranks & pedals
  mbOrange.addBox(bx + 0.052, bbY + 0.01, (bbZ + zRear) * 0.5, 0.028, 0.13, 0.46, colGreen, { groundY: y0 });
  mbDark.addBox(bx - 0.085, bbY + 0.05, bbZ - 0.08, 0.09, 0.022, 0.06, colDark, { groundY: y0 });
  mbDark.addBox(bx + 0.095, bbY - 0.05, bbZ + 0.08, 0.09, 0.022, 0.06, colDark, { groundY: y0 });

  // 3. Alloy Seatpost + Ergonomic Contoured Black Saddle + Rear Carrier Rack & Reflector
  mbChrome.addTube([seatTop, [bx, seatTop[1] + 0.16, seatTop[2] + 0.03]], 0.015, 5, colSilver, { groundY: y0 });
  mbDark.addSphere(bx, seatTop[1] + 0.18, seatTop[2] + 0.04, 0.085, 0.036, 0.14, 6, 8, colDark, { groundY: y0 });
  mbGlow.addBox(bx, axleY + 0.36, zRear + 0.35, 0.06, 0.04, 0.02, colAmber, { groundY: y0, aoStrength: 0.04 });

  // 4. Swept-Back Cruiser Handlebars + Grips + Front Wire Commuter Basket & Dynamo Headlamp
  mbChrome.addTube([headTop, [bx, headTop[1] + 0.16, headTop[2] + 0.04]], 0.016, 5, colSilver, { groundY: y0 });
  const barPts = [
    [bx - 0.28, headTop[1] + 0.20, headTop[2] + 0.18],
    [bx - 0.18, headTop[1] + 0.21, headTop[2] + 0.07],
    [bx, headTop[1] + 0.16, headTop[2] + 0.04],
    [bx + 0.18, headTop[1] + 0.21, headTop[2] + 0.07],
    [bx + 0.28, headTop[1] + 0.20, headTop[2] + 0.18],
  ];
  mbChrome.addTube(barPts, 0.013, 5, colSilver, { groundY: y0 });
  for (const side of [-1, 1]) {
    mbDark.addTube(
      [
        [bx + side * 0.22, headTop[1] + 0.205, headTop[2] + 0.11],
        [bx + side * 0.30, headTop[1] + 0.195, headTop[2] + 0.21],
      ],
      0.019,
      5,
      colDark,
      { groundY: y0 }
    );
  }

  // Front commuter basket + orange MiBici badge plate + LED headlight
  const bskZ = zFront - 0.02;
  const bskY = headTop[1] + 0.02;
  mbDark.addBox(bx, bskY, bskZ, 0.34, 0.22, 0.26, colDark, { groundY: y0, aoStrength: 0.26 });
  mbOrange.addBox(bx, bskY + 0.01, bskZ - 0.135, 0.26, 0.14, 0.016, colOrange, { groundY: y0 });
  mbGlow.addCylinder(bx, headBot[1] + 0.04, zFront + 0.02, 0.028, 0.028, 0.04, 6, colAmber, { groundY: y0, aoStrength: 0.04 });
}

/**
 * Sculpted Jalisco Agave / Ornamental Grass rosette in concrete bench planters.
 */
function addAgaveRosette(mb, cx, y0, cz, radius, height, foliageCol) {
  const rings = [
    { count: 10, pitch: 0.32, len: 1.0, w: 0.075 },
    { count: 8, pitch: 0.65, len: 0.88, w: 0.065 },
    { count: 6, pitch: 1.05, len: 0.72, w: 0.052 },
  ];
  for (let r = 0; r < rings.length; r++) {
    const rg = rings[r];
    for (let i = 0; i < rg.count; i++) {
      const a = (TAU * i) / rg.count + r * 0.45;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const blade = [];
      for (let s = 0; s <= 5; s++) {
        const t = s / 5;
        const reach = radius * rg.len * t * Math.cos(rg.pitch * 0.55);
        const by = y0 + height * rg.len * Math.sin(rg.pitch + 0.25) * Math.pow(t, 0.82) - 0.05 * t * t;
        blade.push([cx + ca * reach, by, cz + sa * reach]);
      }
      mb.addTube(blade, rg.w * (1 - r * 0.12), 5, shadeColor(foliageCol, 0.90 + 0.08 * r), {
        groundY: y0,
      });
    }
  }
}

function buildP20() {
  const scene = new GltfSceneBuilder("P20_Pack_Mobiliario_Urbano_MiBici");

  // Warm Zero-Blue Active-Mobility PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Arquitectonico_Banqueta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matMiBiciOrange = scene.addMaterial("Esmalte_Naranja_MiBici_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.32,
  });
  const matDarkSteel = scene.addMaterial("Acero_Grafito_Mobiliario", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.40,
  });
  const matStainless = scene.addMaterial("Acero_Inoxidable_Cromo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.24,
  });
  const matParotaTimber = scene.addMaterial("Madera_Parota_Parklet", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.64,
  });
  const matAgaveGreen = scene.addMaterial("Verde_Ciclovia_Y_Agave", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matWarmLed = scene.addMaterial("Pantalla_Y_Led_Ambar_ZeroBlue", {
    baseColorFactor: [1, 0.88, 0.58, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.58, 0.14],
  });

  // Palette from WORK_QUEUE.json: ["#FF6B00", "#2E2C2A", "#2D6A4F", "#D8C4A8", "#D8914E", "#FFB74D"]
  const colMiBiciOrange = hexToLinear("#FF6B00");
  const colGraphite = hexToLinear("#2E2C2A");
  const colSolarCellWarm = hexToLinear("#38312B"); // Strict Zero-Blue warm graphite photovoltaic cell
  const colEmerald = hexToLinear("#2D6A4F");
  const colEmeraldLight = hexToLinear("#3D8060");
  const colConcrete = hexToLinear("#D8C4A8");
  const colConcreteLight = hexToLinear("#E6D6BE");
  const colConcreteDark = hexToLinear("#9C8A74");
  const colTimber = hexToLinear("#D8914E");
  const colTimberDeep = hexToLinear("#A86B32");
  const colTactileAmber = hexToLinear("#FFB74D");
  const colSilver = hexToLinear("#D6CEC2");

  const childNodes = [];

  // =========================================================================
  // 1. Sidewalk_Tactile_Platform (18 x 12 m grounded sidewalk + tactile guide + Ciclovia)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Tactile_Platform");
    const mb = grp.addPrimitive(matConcrete, "sidewalk_pavers_curbs_and_tactile_strips");
    const mbLane = grp.addPrimitive(matAgaveGreen, "protected_ciclovia_green_lane");

    // Full 18.0 x 12.0 m structural ground slab strictly seated at Y = 0.000 m (X in [-9,+9], Z in [-6,+6])
    mb.addBox(0, 0.035, 0, 18.0, 0.07, 12.0, colGraphite, { groundY: 0.0, aoStrength: 0.20 });

    // Raised Pedestrian Sidewalk Zone (X in [-8.95, +8.95], Z in [-5.95, +2.45], Y = 0.07 -> 0.18 m)
    mb.addBox(0, 0.125, -1.75, 17.92, 0.11, 8.42, colConcreteDark, { groundY: 0.0, skipBottom: true });
    addReliefGrid(mb, -8.90, 8.90, -5.90, 2.40, 48, 24, (x, z, ix, iz) => {
      const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.003 : 0.003;
      const isTactilePath = Math.abs(z - 1.65) < 0.26 || (Math.abs(x + 2.8) < 0.26 && z > -2.5 && z < 1.7);
      const base = isTactilePath ? colTactileAmber : (((ix + iz) % 4 === 0) ? colConcrete : colConcreteLight);
      return { y: 0.182 + (isTactilePath ? 0.012 : 0.0) + joint, rgba: shadeColor(base, 0.95 + 0.07 * ((ix + iz) % 2)) };
    });

    // Raised podotactile blister domes along the Z = +1.65 m accessibility guidance strip
    for (let k = -32; k <= 32; k++) {
      const bx = k * 0.26;
      for (const dz of [-0.09, 0.09]) {
        mb.addCylinder(bx, 0.194, 1.65 + dz, 0.036, 0.028, 0.014, 6, colTactileAmber, {
          capBottom: false,
          groundY: 0.18,
        });
      }
    }

    // Beveled sidewalk curb along Z = +2.46 m
    for (let c = 0; c < 18; c++) {
      const cx = -8.5 + c * 1.0;
      mb.addBox(cx, 0.13, 2.46, 0.96, 0.12, 0.20, c % 2 === 0 ? colConcreteLight : colConcrete, { groundY: 0.07 });
    }

    // Protected Guadalajara Emerald Ciclovia Surface (Z in [+2.58, +5.92], X in [-8.95, +8.95])
    addReliefGrid(mbLane, -8.92, 8.92, 2.60, 5.90, 36, 10, (x, z, ix, iz) => {
      const inBikeTrack = z > 3.05 && z < 5.45;
      const isEdgeLine = Math.abs(z - 3.05) < 0.14 || Math.abs(z - 5.45) < 0.14;
      const c = isEdgeLine ? colConcreteLight : (inBikeTrack ? colEmerald : colGraphite);
      return { y: 0.076, rgba: shadeColor(c, 0.96 + 0.05 * ((ix + iz) % 2)) };
    });
    // Directional Ciclovia chevron stencils along Z = +4.25 m
    for (const cx of [-5.5, 0.0, 5.5]) {
      mb.addBox(cx - 0.18, 0.080, 4.05, 0.55, 0.008, 0.11, colConcreteLight, { yaw: 0.55, groundY: 0.07 });
      mb.addBox(cx - 0.18, 0.080, 4.45, 0.55, 0.008, 0.11, colConcreteLight, { yaw: -0.55, groundY: 0.07 });
    }

    childNodes.push(scene.addNode({ name: "Sidewalk_Tactile_Platform", mesh: grp.index }));
  }

  // Dock coordinates shared 1:1 with Sculpted_Orange_City_Bikes_10x
  const dockXList = [];
  for (let d = 0; d < 16; d++) {
    dockXList.push(-8.15 + d * 0.64);
  }
  const stationZ = -4.55;

  // =========================================================================
  // 2. MiBici_16Dock_Solar_Station (16 smart locking docks + map kiosk & solar mast)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("MiBici_16Dock_Solar_Station");
    const mbSteel = grp.addPrimitive(matDarkSteel, "station_base_spine_docks_and_solar_frame");
    const mbBrand = grp.addPrimitive(matAgaveGreen, "mibici_emerald_kiosk_and_dock_trim");
    const mbOrange = grp.addPrimitive(matMiBiciOrange, "mibici_kiosk_orange_header");
    const mbLed = grp.addPrimitive(matWarmLed, "dock_status_leds_and_kiosk_screen");

    // Continuous modular galvanized/graphite steel base spine plate spanning all 16 docks + kiosk
    mbSteel.addBox(-3.0, 0.18 + 0.025, stationZ, 11.4, 0.05, 0.72, colGraphite, { groundY: 0.18, aoStrength: 0.30 });

    // 16 Sculpted MiBici A-Frame Smart Locking Docks
    const occupiedIndices = new Set([0, 1, 3, 4, 6, 8, 9, 11, 13, 15]);
    for (let d = 0; d < 16; d++) {
      const dx = dockXList[d];
      // Angled twin dock stanchion & locking Cassette head
      mbSteel.addBox(dx, 0.23 + 0.36, stationZ - 0.08, 0.15, 0.72, 0.24, colGraphite, { groundY: 0.20 });
      mbBrand.addBox(dx, 0.23 + 0.68, stationZ + 0.04, 0.17, 0.20, 0.30, colEmerald, { groundY: 0.20 });
      // Front wheel steel guide trough
      mbSteel.addTube(
        [[dx - 0.06, 0.24, stationZ + 0.10], [dx - 0.06, 0.24, stationZ + 0.56]],
        0.014,
        5,
        colSilver,
        { groundY: 0.20 }
      );
      mbSteel.addTube(
        [[dx + 0.06, 0.24, stationZ + 0.10], [dx + 0.06, 0.24, stationZ + 0.56]],
        0.014,
        5,
        colSilver,
        { groundY: 0.20 }
      );
      // Warm status LED bar (amber when occupied, emerald when available)
      mbLed.addBox(
        dx,
        0.92,
        stationZ + 0.16,
        0.09,
        0.025,
        0.04,
        occupiedIndices.has(d) ? colTactileAmber : colEmeraldLight,
        { groundY: 0.8, aoStrength: 0.02 }
      );
    }

    // Central MiBici Payment Terminal, Neighborhood Map Totem & Solar Mast at X = +2.25, Z = -4.55
    const kx = 2.25;
    mbBrand.addBox(kx, 0.23 + 1.12, stationZ, 0.74, 2.24, 0.24, colEmerald, { groundY: 0.20, aoStrength: 0.30 });
    mbOrange.addBox(kx, 0.23 + 2.34, stationZ, 0.76, 0.24, 0.26, colMiBiciOrange, { groundY: 2.0 });
    // Warm OLED Touchscreen & Neighborhood Cycling Map backlit panel (strict Zero-Blue!)
    mbLed.addBox(kx, 1.55, stationZ + 0.13, 0.42, 0.34, 0.02, colTactileAmber, { groundY: 1.2, aoStrength: 0.04 });
    mbSteel.addBox(kx, 1.05, stationZ + 0.16, 0.46, 0.14, 0.16, colGraphite, { groundY: 0.9 });
    // Rear map display frame
    mbLed.addBox(kx, 1.60, stationZ - 0.13, 0.58, 0.88, 0.02, shadeColor(colConcreteLight, 0.92), { groundY: 1.0 });

    // Cylindrical solar mast + tilted Zero-Blue photovoltaic panel at Y = 2.98 m (max Y <= 3.16 m)
    mbSteel.addCylinder(kx + 0.52, 0.23, stationZ, 0.065, 0.055, 2.72, 10, colGraphite, { groundY: 0.20 });
    mbSteel.addBox(kx + 0.52, 2.98, stationZ, 0.98, 0.05, 0.72, colSilver, { groundY: 2.8 });
    mbSteel.addBox(kx + 0.52, 3.01, stationZ, 0.92, 0.02, 0.66, colSolarCellWarm, { groundY: 2.8 });

    childNodes.push(scene.addNode({ name: "MiBici_16Dock_Solar_Station", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Sculpted_Orange_City_Bikes_10x (10 detailed sculpted Guadalajara MiBici city bicycles)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Orange_City_Bikes_10x");
    const mbOrange = grp.addPrimitive(matMiBiciOrange, "mibici_orange_frames_and_fenders");
    const mbDark = grp.addPrimitive(matDarkSteel, "tires_saddles_grips_and_baskets");
    const mbChrome = grp.addPrimitive(matStainless, "spoked_rims_handlebars_and_seatposts");
    const mbGlow = grp.addPrimitive(matWarmLed, "bike_headlamps_and_reflectors");

    const dockedSlots = [0, 1, 3, 4, 6, 8, 9, 11, 13, 15];
    for (const slot of dockedSlots) {
      addMiBiciBicycle(
        mbOrange,
        mbDark,
        mbChrome,
        mbGlow,
        dockXList[slot],
        0.20,
        stationZ + 0.34,
        colMiBiciOrange,
        colGraphite,
        colSilver,
        colEmerald,
        colTactileAmber
      );
    }

    childNodes.push(scene.addNode({ name: "Sculpted_Orange_City_Bikes_10x", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Timber_And_Steel_Parklet (Modular parota-timber & steel parklet at X in [3.6..8.4], Z in [-5.3..-1.2])
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Timber_And_Steel_Parklet");
    const mbSteel = grp.addPrimitive(matDarkSteel, "parklet_steel_frame_and_planter_walls");
    const mbWood = grp.addPrimitive(matParotaTimber, "parklet_slatted_parota_deck_benches_and_pergola");
    const mbPlant = grp.addPrimitive(matAgaveGreen, "parklet_perimeter_greenery");
    const mbLed = grp.addPrimitive(matWarmLed, "parklet_overhead_warm_led_bars");

    const px = 6.00;
    const pz = -3.25;
    const pw = 4.60;
    const pd = 3.90;

    // Powder-coated steel structural perimeter chassis + slatted parota timber floor deck
    mbSteel.addBox(px, 0.24, pz, pw, 0.12, pd, colGraphite, { groundY: 0.18, aoStrength: 0.32 });
    for (let s = 0; s < 16; s++) {
      const sz = pz - pd * 0.47 + s * (pd * 0.94 / 15);
      mbWood.addBox(px, 0.315, sz, pw - 0.18, 0.035, 0.18, s % 2 === 0 ? colTimber : shadeColor(colTimber, 0.92), {
        groundY: 0.18,
      });
    }

    // Perimeter steel safety screens, integrated steel planter troughs & agave greenery
    mbSteel.addBox(px, 0.30 + 0.46, pz - pd * 0.46, pw, 0.92, 0.32, colGraphite, { groundY: 0.30 });
    mbSteel.addBox(px + pw * 0.46, 0.30 + 0.46, pz, 0.32, 0.92, pd - 0.64, colGraphite, { groundY: 0.30 });
    for (let a = 0; a < 4; a++) {
      addAgaveRosette(mbPlant, px - 1.5 + a * 1.0, 1.18, pz - pd * 0.46, 0.38, 0.42, colEmeraldLight);
    }

    // Wrap-around ergonomic slatted Parota lounge benches + laptop bar counter along +Z front
    mbWood.addBox(px - 0.25, 0.72, pz - pd * 0.26, 3.40, 0.08, 0.56, colTimber, { groundY: 0.30 });
    mbWood.addBox(px - 0.25, 1.06, pz - pd * 0.36, 3.40, 0.48, 0.08, colTimberDeep, { groundY: 0.30 });
    mbSteel.addBox(px - 0.35, 0.30 + 0.52, pz + pd * 0.45, 3.50, 1.04, 0.08, colGraphite, { groundY: 0.30 });
    mbWood.addBox(px - 0.35, 1.36, pz + pd * 0.42, 3.62, 0.07, 0.38, colTimber, { groundY: 0.30 });
    // 3 Café bar stools facing the street counter
    for (const sx of [px - 1.45, px - 0.35, px + 0.75]) {
      mbSteel.addCylinder(sx, 0.32, pz + pd * 0.24, 0.16, 0.05, 0.72, 8, colGraphite, { groundY: 0.30 });
      mbWood.addCylinder(sx, 1.04, pz + pd * 0.24, 0.19, 0.19, 0.06, 10, colTimber, { groundY: 1.0 });
    }

    // 4 Corner Steel Pergola Columns + Overhead Parota Sun-Louvers (Y = 0.30 -> 2.86 m)
    for (const dx of [-pw * 0.46, pw * 0.46]) {
      for (const dz of [-pd * 0.46, pd * 0.46]) {
        mbSteel.addBox(px + dx, 0.30 + 1.24, pz + dz, 0.12, 2.48, 0.12, colGraphite, { groundY: 0.30 });
      }
    }
    mbSteel.addBox(px, 2.76, pz - pd * 0.46, pw + 0.12, 0.12, 0.12, colGraphite, { groundY: 2.5 });
    mbSteel.addBox(px, 2.76, pz + pd * 0.46, pw + 0.12, 0.12, 0.12, colGraphite, { groundY: 2.5 });
    for (let lv = 0; lv < 11; lv++) {
      const lx = px - pw * 0.44 + lv * (pw * 0.88 / 10);
      mbWood.addBox(lx, 2.84, pz, 0.09, 0.12, pd + 0.10, colTimber, { groundY: 2.6 });
    }
    mbLed.addBox(px, 2.70, pz, pw - 0.6, 0.03, 0.06, colTactileAmber, { groundY: 2.6, aoStrength: 0.04 });

    childNodes.push(scene.addNode({ name: "Timber_And_Steel_Parklet", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Dual_Stream_Recycling_Bins (3 Puntos Limpios recycling banks + 2 dog-friendly fountains)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Dual_Stream_Recycling_Bins");
    const mbBin = grp.addPrimitive(matDarkSteel, "recycling_bin_frames_and_rain_hoods");
    const mbWood = grp.addPrimitive(matParotaTimber, "slatted_bin_cladding");
    const mbAccent = grp.addPrimitive(matMiBiciOrange, "recyclable_orange_stream_rings");
    const mbGreen = grp.addPrimitive(matAgaveGreen, "organic_emerald_stream_rings");
    const mbFount = grp.addPrimitive(matStainless, "dual_height_drinking_fountains_and_dog_bowls");

    const binStations = [
      { x: -7.6, z: -1.35 },
      { x: -0.6, z: -1.35 },
      { x: 7.7, z: 0.85 },
    ];
    for (const bs of binStations) {
      // Shared base plinth & curved rain canopy spanning the dual-stream barrels
      mbBin.addBox(bs.x, 0.21, bs.z, 1.32, 0.06, 0.56, colGraphite, { groundY: 0.18 });
      for (const [dx, isOrange] of [[-0.34, false], [0.34, true]]) {
        const bx = bs.x + dx;
        mbBin.addCylinder(bx, 0.24, bs.z, 0.22, 0.23, 0.82, 12, colGraphite, { groundY: 0.20 });
        // Vertical timber slats cladding the barrel
        for (let sl = 0; sl < 8; sl++) {
          const a = (TAU * sl) / 8;
          mbWood.addBox(
            bx + 0.232 * Math.cos(a),
            0.62,
            bs.z + 0.232 * Math.sin(a),
            0.05,
            0.64,
            0.02,
            colTimber,
            { yaw: -a, groundY: 0.24 }
          );
        }
        // Color-coded stream sorting collar (Emerald = Organico, MiBici Orange = Reciclables)
        const ringMb = isOrange ? mbAccent : mbGreen;
        const ringCol = isOrange ? colMiBiciOrange : colEmeraldLight;
        ringMb.addRing(bx, 0.98, bs.z, 0.17, 0.245, 0.09, 12, ringCol, { groundY: 0.9 });
        // Curved rain hood post & cap
        mbBin.addBox(bx, 1.18, bs.z - 0.21, 0.10, 0.34, 0.05, colGraphite, { groundY: 1.0 });
        mbBin.addCylinder(bx, 1.30, bs.z, 0.26, 0.20, 0.06, 12, colGraphite, { groundY: 1.2 });
      }
    }

    // 2 Dual-Height Dog-Friendly Urban Drinking Water Fountains at X = -3.8 and X = +2.4, Z = -1.35
    for (const fx of [-3.80, 2.40]) {
      const fz = -1.35;
      mbBin.addCylinder(fx, 0.18, fz, 0.18, 0.16, 0.88, 12, colGraphite, { groundY: 0.18 });
      // Upper ADA human drinking basin + chrome bubbler spout
      mbFount.addLathe(
        fx, 0.98, fz + 0.16,
        [[0.06, 0], [0.22, 0.08], [0.20, 0.14], [0.16, 0.06], [0.0, 0.05]],
        12,
        colSilver,
        { groundY: 0.9 }
      );
      mbFount.addTube([[fx, 1.06, fz + 0.12], [fx, 1.15, fz + 0.16], [fx, 1.13, fz + 0.20]], 0.014, 5, colSilver, {
        groundY: 1.0,
      });
      // Ground-level cantilevered dog-friendly water bowl!
      mbFount.addLathe(
        fx, 0.22, fz - 0.24,
        [[0.18, 0], [0.20, 0.10], [0.16, 0.11], [0.14, 0.04], [0.0, 0.04]],
        12,
        colSilver,
        { groundY: 0.18 }
      );
    }

    childNodes.push(scene.addNode({ name: "Dual_Stream_Recycling_Bins", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Ciclovia_Curb_And_Flex_Bollards (12 curbs + 12 orange flex bollards + 4 U-bike racks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Ciclovia_Curb_And_Flex_Bollards");
    const mbCurb = grp.addPrimitive(matConcrete, "trapezoidal_ciclovia_curb_separators");
    const mbOrange = grp.addPrimitive(matMiBiciOrange, "flexible_orange_delineator_bollards");
    const mbRefl = grp.addPrimitive(matWarmLed, "bollard_amber_reflective_bands");
    const mbRack = grp.addPrimitive(matStainless, "inverted_u_bicycle_parking_racks");

    // Arrayed along outer protected Ciclovia edge at Z = +5.62 m
    for (let i = 0; i < 12; i++) {
      const cx = -8.05 + i * 1.46;
      mbCurb.addBox(cx - 0.34, 0.135, 5.62, 0.72, 0.12, 0.22, i % 2 === 0 ? colTactileAmber : colGraphite, {
        groundY: 0.07,
        aoStrength: 0.24,
      });

      const bx = cx + 0.36;
      mbCurb.addCylinder(bx, 0.076, 5.62, 0.11, 0.10, 0.04, 10, colGraphite, { groundY: 0.07 });
      mbOrange.addCylinder(bx, 0.116, 5.62, 0.052, 0.048, 0.78, 10, colMiBiciOrange, {
        rings: 2,
        groundY: 0.08,
      });
      mbRefl.addCylinder(bx, 0.64, 5.62, 0.055, 0.054, 0.08, 10, colTactileAmber, { groundY: 0.5, aoStrength: 0.04 });
      mbRefl.addCylinder(bx, 0.77, 5.62, 0.054, 0.053, 0.07, 10, colTactileAmber, { groundY: 0.5, aoStrength: 0.04 });
    }

    // 4 Inverted-U Stainless Steel Visitor Bicycle Parking Racks on sidewalk at X in [-8.2..-6.4], Z = +0.55
    for (let r = 0; r < 4; r++) {
      const rx = -8.10 + r * 0.55;
      const uPts = [];
      for (let s = 0; s <= 10; s++) {
        const a = (Math.PI * s) / 10;
        uPts.push([rx, 0.72 + 0.26 * Math.sin(a), 0.55 + 0.28 * Math.cos(a)]);
      }
      uPts.unshift([rx, 0.18, 0.83]);
      uPts.push([rx, 0.18, 0.27]);
      mbRack.addTube(uPts, 0.026, 7, colSilver, { groundY: 0.18 });
    }

    childNodes.push(scene.addNode({ name: "Ciclovia_Curb_And_Flex_Bollards", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Concrete_Planter_Benches (4 monolithic planter benches + slatted seats & agave rosettes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Concrete_Planter_Benches");
    const mbConc = grp.addPrimitive(matConcrete, "monolithic_sand_concrete_planters");
    const mbSeat = grp.addPrimitive(matParotaTimber, "cantilevered_parota_bench_slats");
    const mbAgave = grp.addPrimitive(matAgaveGreen, "sculpted_jalisco_agave_rosettes");
    const mbCove = grp.addPrimitive(matWarmLed, "under_bench_warm_amber_led_coves");

    const benchSpots = [-4.65, -0.55, 3.55];
    for (const bx of benchSpots) {
      const bz = 0.65;
      // Twin flanking monolithic concrete cube planters + central cantilevered parota bench bridge
      for (const side of [-1.42, 1.42]) {
        mbConc.addBox(bx + side, 0.18 + 0.34, bz, 0.86, 0.68, 0.86, colConcrete, { groundY: 0.18, aoStrength: 0.32 });
        mbConc.addRing(bx + side, 0.86, bz, 0.30, 0.42, 0.05, 8, colConcreteLight, { groundY: 0.8 });
        addAgaveRosette(mbAgave, bx + side, 0.84, bz, 0.48, 0.56, colEmerald);
      }
      // Structural concrete support spine + 6 parota timber bench slats + warm under-seat LED strip
      mbConc.addBox(bx, 0.18 + 0.21, bz, 2.02, 0.42, 0.44, colConcreteDark, { groundY: 0.18, aoStrength: 0.36 });
      for (let sl = -2; sl <= 2; sl++) {
        mbSeat.addBox(bx, 0.64, bz + sl * 0.13, 2.06, 0.055, 0.095, colTimber, { groundY: 0.5 });
      }
      mbCove.addBox(bx, 0.58, bz + 0.24, 1.92, 0.025, 0.03, colTactileAmber, { groundY: 0.5, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Concrete_Planter_Benches", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Solar_Smart_Charging_Totem (2 solar smart-charging & transit wayfinding totems <= 3.16 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Solar_Smart_Charging_Totem");
    const mbBody = grp.addPrimitive(matDarkSteel, "totem_graphite_monolith_and_solar_wing");
    const mbWood = grp.addPrimitive(matParotaTimber, "totem_wireless_charging_shelf_and_trim");
    const mbScreen = grp.addPrimitive(matWarmLed, "totem_zero_blue_oled_transit_display");
    const mbBrand = grp.addPrimitive(matMiBiciOrange, "totem_mobility_accent_header");

    for (const [tx, tz] of [[-6.85, 0.65], [6.35, 0.85]]) {
      // Anchored base flange & tall slim graphite-steel monolith (Y = 0.18 -> 2.94 m)
      mbBody.addBox(tx, 0.21, tz, 0.82, 0.06, 0.54, colGraphite, { groundY: 0.18 });
      mbBody.addBox(tx, 0.18 + 1.38, tz, 0.64, 2.76, 0.22, colGraphite, { groundY: 0.18, aoStrength: 0.30 });
      mbBrand.addBox(tx, 2.78, tz, 0.66, 0.22, 0.24, colMiBiciOrange, { groundY: 2.5 });

      // Zero-Blue Warm Amber OLED Real-Time Transit / Air-Quality Display + USB/Qi Charging Shelf
      mbScreen.addBox(tx, 1.88, tz + 0.12, 0.48, 0.82, 0.02, colTactileAmber, { groundY: 1.5, aoStrength: 0.04 });
      mbScreen.addBox(tx, 1.88, tz - 0.12, 0.48, 0.82, 0.02, shadeColor(colTactileAmber, 0.85), { groundY: 1.5, aoStrength: 0.04 });
      mbWood.addBox(tx, 1.06, tz + 0.22, 0.58, 0.06, 0.24, colTimber, { groundY: 1.0 });

      // Angled top photovoltaic solar canopy wing rising cleanly to Y = 3.14 m (strictly <= 3.2 m!)
      mbBody.addCylinder(tx, 2.88, tz, 0.07, 0.06, 0.18, 8, colGraphite, { groundY: 2.8 });
      mbBody.addBox(tx, 3.08, tz, 1.12, 0.05, 0.78, colSilver, { groundY: 2.9 });
      mbBody.addBox(tx, 3.11, tz, 1.06, 0.02, 0.72, colSolarCellWarm, { groundY: 2.9 });
    }

    childNodes.push(scene.addNode({ name: "Solar_Smart_Charging_Totem", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (MobiliarioMiBici_Root)
  // =========================================================================
  scene.addNode({
    name: "MobiliarioMiBici_Root",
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
    builderScript: "build_P20.mjs",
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
  console.log("Built P20:", JSON.stringify(stats));
}

buildP20();
