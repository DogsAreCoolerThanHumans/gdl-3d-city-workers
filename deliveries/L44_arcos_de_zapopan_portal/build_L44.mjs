#!/usr/bin/env node
/**
 * Wave-3 Landmark Shard Builder: L44 — Arcos de Zapopan Portal Monumental
 * Andador 20 de Noviembre, Centro Historico de Zapopan
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueData = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueData.shards || []).find((s) => s.id === "L44");
if (!entry) {
  throw new Error("Shard L44 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared 3D beveled stone promenade paver grid (8 vertices, 10 tris per slab).
 */
function addPromenadeGrid(mb, x0, x1, z0, z1, yBase, nx, nz, colA, colB, bevelH = 0.015) {
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const gap = 0.016;
  const bev = 0.025;

  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const cx = x0 + (ix + 0.5) * dx;
      const cz = z0 + (iz + 0.5) * dz;
      const hx0 = Math.max(0.05, dx * 0.5 - gap);
      const hz0 = Math.max(0.05, dz * 0.5 - gap);
      const hx1 = Math.max(0.03, hx0 - bev);
      const hz1 = Math.max(0.03, hz0 - bev);

      const hash = Math.sin(ix * 29.11 + iz * 53.47) * 43758.5453;
      const jitter = 0.94 + 0.12 * (hash - Math.floor(hash));
      const topCol = shadeColor((ix + iz) % 2 === 0 ? colA : colB, jitter);
      const sideCol = shadeColor(topCol, 0.78);

      const s = mb.vertexCount;
      mb.addVertex(cx - hx0, yBase, cz + hz0, -0.35, 0.86, 0.35, 0, 1, sideCol);
      mb.addVertex(cx + hx0, yBase, cz + hz0, 0.35, 0.86, 0.35, 1, 1, sideCol);
      mb.addVertex(cx + hx0, yBase, cz - hz0, 0.35, 0.86, -0.35, 1, 0, sideCol);
      mb.addVertex(cx - hx0, yBase, cz - hz0, -0.35, 0.86, -0.35, 0, 0, sideCol);

      mb.addVertex(cx - hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.08, 0.92, topCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.92, 0.92, topCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.92, 0.08, topCol);
      mb.addVertex(cx - hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.08, 0.08, topCol);

      mb.addQuad(s + 0, s + 1, s + 5, s + 4);
      mb.addQuad(s + 1, s + 2, s + 6, s + 5);
      mb.addQuad(s + 2, s + 3, s + 7, s + 6);
      mb.addQuad(s + 3, s + 0, s + 4, s + 7);
      mb.addQuad(s + 4, s + 5, s + 6, s + 7);
    }
  }
}

function buildL44() {
  const scene = new GltfSceneBuilder("L44_Arcos_De_Zapopan_Portal");

  // Authentic Zapopan Honey-Cantera & Bronze PBR Materials (100% Zero-Blue)
  const matCanteraHoney = scene.addMaterial("Cantera_Miel_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Relieve", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.85,
  });
  const matCanteraIvory = scene.addMaterial("Cantera_Crema_Capiteles", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
  });
  const matBronzePlaque = scene.addMaterial("Bronce_Patina_Escudo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.32,
  });
  const matWroughtIron = scene.addMaterial("Hierro_Forjado_Andador", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.68,
    roughnessFactor: 0.44,
  });
  const matAmberUplight = scene.addMaterial("Luminaria_Ambar_Monumental", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (#DFC29B, #C9A173, #E8D4B7, #8F6340, #3A342E, #FFB74D)
  const colCanteraHoney = hexToLinear("#DFC29B");
  const colCanteraOchre = hexToLinear("#C9A173");
  const colCanteraIvory = hexToLinear("#E8D4B7");
  const colAntiqueBronze = hexToLinear("#8F6340");
  const colWroughtIron = hexToLinear("#3A342E");
  const colAmberGlow = hexToLinear("#FFB74D");

  const PLAZA_Y = 0.24;
  const PIER_BASE_Y = 1.92; // Top of stepped pier pedestals
  const ENT_BOT_Y = 13.10; // Base of main crowning entablature
  const ROOF_DECK_Y = 15.20; // Top of main entablature cornice

  // 4 Monumental Pier X-centers: outer piers at ±10.65, inner central-arch piers at ±4.65
  // Clear central arch span: -3.35 .. +3.35 (6.70 m); side pedestrian portals: ±6.25 .. ±9.35 (3.10 m)
  const PIER_SPECS = [
    { cx: -10.75, w: 2.80 },
    { cx: -4.65, w: 2.60 },
    { cx: 4.65, w: 2.60 },
    { cx: 10.75, w: 2.80 },
  ];
  const ARCH_DEPTH = 4.60; // Main masonry thickness Z in [-2.30, +2.30]

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Stepped_Cantera_Plinth (28 x 10.5 m promenade apron at Y=0.000 & pier bases)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stepped_Cantera_Plinth");
    const mbBase = grp.addPrimitive(matCanteraCarved, "andador_plaza_apron_and_steps");
    const mbPaver = grp.addPrimitive(matCanteraHoney, "beveled_andador_pavers");
    const mbIron = grp.addPrimitive(matWroughtIron, "plaza_bollards_and_chains");

    // Grounded 28.0 x 10.5 m Andador 20 de Noviembre plaza slab (minY = 0.0000 m)
    mbBase.addBox(0, 0.12, 0, 27.6, 0.24, 10.1, colCanteraOchre, { groundY: 0.0, aoStrength: 0.25 });
    mbBase.addCorniceProfile(0, 0.0, 0, 27.6, 0.20, null, colCanteraHoney, {
      wrapRect: [27.6, 10.1],
      height: 0.24,
      groundY: 0.0,
      aoStrength: 0.22,
    });

    // Sculpted 3D Beveled Cantera Promenade Pavers across full 27.2 x 9.7 m pedestrian deck (26 x 10 = 260 slabs)
    addPromenadeGrid(mbPaver, -13.5, 13.5, -4.8, 4.8, PLAZA_Y, 26, 10, colCanteraHoney, colCanteraOchre, 0.015);

    // 4 Monumental Stepped Pier Pedestals (Y = 0.24 .. 1.92 m) with classical base & dado cap moldings
    for (const p of PIER_SPECS) {
      // Lower plinth step
      mbBase.addBox(p.cx, PLAZA_Y + 0.22, 0, p.w + 0.96, 0.44, ARCH_DEPTH + 1.15, colCanteraOchre, {
        skipBottom: true,
        groundY: PLAZA_Y,
        aoStrength: 0.34,
      });
      // Dado shaft block
      mbPaver.addBox(p.cx, PLAZA_Y + 0.98, 0, p.w + 0.54, 1.10, ARCH_DEPTH + 0.74, colCanteraHoney, {
        skipBottom: true,
        groundY: PLAZA_Y,
        aoStrength: 0.28,
      });
      // Molded dado crown cornice at Y = 1.66 .. 1.92 m
      mbPaver.addCorniceProfile(p.cx, PLAZA_Y + 1.42, 0, p.w + 0.54, 0.22, null, colCanteraIvory, {
        wrapRect: [p.w + 0.54, ARCH_DEPTH + 0.74],
        height: 0.26,
        groundY: PLAZA_Y,
        aoStrength: 0.22,
      });
    }

    // 12 Carved Cantera-and-Iron Pedestrian Bollards & Draped Wrought-Iron Chains flanking approaches
    const bollardRows = [
      [
        [-13.2, 4.45],
        [-11.2, 4.45],
        [-9.2, 4.45],
      ],
      [
        [9.2, 4.45],
        [11.2, 4.45],
        [13.2, 4.45],
      ],
      [
        [-13.2, -4.45],
        [-11.2, -4.45],
        [-9.2, -4.45],
      ],
      [
        [9.2, -4.45],
        [11.2, -4.45],
        [13.2, -4.45],
      ],
    ];
    for (const row of bollardRows) {
      for (let i = 0; i < row.length; i++) {
        const [bx, bz] = row[i];
        mbBase.addLathe(
          bx,
          PLAZA_Y,
          bz,
          [
            [0.20, 0.0],
            [0.20, 0.16],
            [0.14, 0.26],
            [0.13, 0.74],
            [0.17, 0.82],
            [0.0, 0.94],
          ],
          12,
          colCanteraIvory,
          { groundY: PLAZA_Y, aoStrength: 0.26 }
        );
        if (i < row.length - 1) {
          const [nx, nz] = row[i + 1];
          mbIron.addTube(
            [
              [bx, PLAZA_Y + 0.74, bz],
              [(bx + nx) * 0.5, PLAZA_Y + 0.54, (bz + nz) * 0.5],
              [nx, PLAZA_Y + 0.74, nz],
            ],
            0.022,
            6,
            colWroughtIron,
            { groundY: PLAZA_Y }
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Stepped_Cantera_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Central_Triumphal_Vault_Arch (Soaring 12.8 m central vault & coffered soffit)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Triumphal_Vault_Arch");
    const mbArch = grp.addPrimitive(matCanteraHoney, "central_triumphal_arch_masonry");
    const mbCoffer = grp.addPrimitive(matCanteraCarved, "vault_intrados_rosette_coffers");
    const mbIvory = grp.addPrimitive(matCanteraIvory, "impost_cornices_and_keystones");

    // Inner piers & soaring semicircular triumphal arch spanning X in [-4.85, +4.85], Y = 1.92 .. 13.10 m
    // Clear opening width = 6.70 m (rxIn = 3.35 m), arch thickness = 0.85 m (rxOut = 4.20 m)
    mbArch.addArch(0, PIER_BASE_Y, 0, 8.40, 10.75, ARCH_DEPTH, 0.85, 28, colCanteraHoney, {
      spandrel: true,
      keystone: false,
      groundY: PIER_BASE_Y,
      aoStrength: 0.26,
    });

    // Flanking inner-pier solid masonry backing blocks up to entablature Y = 13.10 m
    for (const side of [-1, 1]) {
      mbArch.addBox(side * 4.75, (PIER_BASE_Y + ENT_BOT_Y) * 0.5, 0, 2.20, ENT_BOT_Y - PIER_BASE_Y, ARCH_DEPTH, colCanteraHoney, {
        skipBottom: true,
        groundY: PIER_BASE_Y,
        aoStrength: 0.28,
      });
      // Classical molded impost cornice wrapping inner piers at arch springline Y = 8.45 m
      mbIvory.addCorniceProfile(side * 4.65, 8.35, 0, 2.65, 0.22, null, colCanteraIvory, {
        wrapRect: [2.65, ARCH_DEPTH + 0.16],
        height: 0.30,
        groundY: 6.0,
        aoStrength: 0.20,
      });
    }

    // Proud Triple-Stepped Baroque Scroll Keystones on North (+Z) and South (-Z) Faces
    for (const zSign of [-1, 1]) {
      const kz = zSign * (ARCH_DEPTH * 0.5 + 0.14);
      mbIvory.addBox(0, 12.35, kz, 0.92, 1.38, 0.34, colCanteraIvory, { groundY: 10.0, aoStrength: 0.16 });
      mbCoffer.addBox(0, 12.42, kz + zSign * 0.15, 0.62, 1.06, 0.16, colCanteraOchre, { groundY: 10.0 });
    }

    // Deeply Sculpted Coffered Barrel-Vault Intrados Soffit (9 radial x 4 longitudinal = 36 curved rosette coffers!)
    const rSoffit = 3.32;
    const springY = PIER_BASE_Y + 6.55; // ~8.47 m
    for (let ia = 0; ia < 9; ia++) {
      const a = ((ia + 0.5) * Math.PI) / 9;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const cx = -rSoffit * ca;
      const cy = springY + rSoffit * sa;

      for (let iz = 0; iz < 4; iz++) {
        const cz = -1.65 + iz * 1.10;
        // Recessed stone coffer frame & central floral boss inside vault soffit
        mbCoffer.addBox(cx, cy, cz, 0.14, 0.78, 0.86, shadeColor(colCanteraOchre, 0.82), {
          yaw: 0.0,
          groundY: 8.0,
          aoStrength: 0.32,
        });
        mbIvory.addSphere(cx + 0.05 * ca, cy - 0.05 * sa, cz, 0.12, 0.12, 0.12, 6, 8, colCanteraIvory, {
          groundY: 8.0,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Central_Triumphal_Vault_Arch", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Pedestrian_Side_Portals (East & West side arches, outer piers & quoins)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pedestrian_Side_Portals");
    const mbWall = grp.addPrimitive(matCanteraHoney, "side_portal_arches_and_piers");
    const mbQuoin = grp.addPrimitive(matCanteraCarved, "rusticated_quoins_and_niches");
    const mbTrim = grp.addPrimitive(matCanteraIvory, "side_imposts_and_frames");

    for (const side of [-1, 1]) {
      const portalCx = side * 7.70; // Spans cleanly between inner pier (±5.85) and outer pier (±9.55) -> 3.70 m bay

      // Semicircular Pedestrian Side Arch (Y = 1.92 .. 7.35 m, clear width ~2.70 m)
      mbWall.addArch(portalCx, PIER_BASE_Y, 0, 3.80, 5.25, ARCH_DEPTH - 0.12, 0.55, 20, colCanteraHoney, {
        spandrel: true,
        keystone: true,
        groundY: PIER_BASE_Y,
        aoStrength: 0.28,
      });

      // Upper Masonry Wall above Side Portal up to Entablature (Y = 7.30 .. 13.10 m)
      mbWall.addBox(portalCx, 10.20, 0, 3.90, 5.80, ARCH_DEPTH - 0.12, colCanteraHoney, {
        groundY: 7.0,
        aoStrength: 0.24,
      });

      // Molded Attic/Dedication Niche Frames recessed into both +Z and -Z faces above side portals (Y = 8.40 .. 11.40 m)
      for (const zSign of [-1, 1]) {
        const nz = zSign * (ARCH_DEPTH * 0.5 - 0.02);
        mbTrim.addBox(portalCx, 9.90, nz, 2.56, 2.76, 0.22, colCanteraIvory, { groundY: 8.0 });
        mbQuoin.addBox(portalCx, 9.90, nz + zSign * 0.06, 2.16, 2.36, 0.14, shadeColor(colCanteraOchre, 0.86), {
          groundY: 8.0,
        });
      }

      // Outer Monumental Corner Pier Shaft (X = side * 10.75, Y = 1.92 .. 13.10 m)
      mbWall.addBox(
        side * 10.75,
        (PIER_BASE_Y + ENT_BOT_Y) * 0.5,
        0,
        2.80,
        ENT_BOT_Y - PIER_BASE_Y,
        ARCH_DEPTH,
        colCanteraHoney,
        { skipBottom: true, groundY: PIER_BASE_Y, aoStrength: 0.28 }
      );
      // Side Portal Impost Cornice Wrapping Outer Piers at Y = 5.35 m
      mbTrim.addCorniceProfile(side * 10.75, 5.25, 0, 2.86, 0.18, null, colCanteraIvory, {
        wrapRect: [2.86, ARCH_DEPTH + 0.12],
        height: 0.24,
        groundY: 4.0,
      });

      // 16 Alternating Beveled Rusticated Cantera Corner Quoins up Outer Pier Edges (X = side * 12.15)
      for (let q = 0; q < 16; q++) {
        const qy = PIER_BASE_Y + 0.35 + q * 0.69;
        const qw = q % 2 === 0 ? 0.72 : 0.46;
        for (const zSign of [-1, 1]) {
          mbQuoin.addBox(
            side * (12.15 - qw * 0.42),
            qy,
            zSign * (ARCH_DEPTH * 0.5 - 0.24),
            qw,
            0.58,
            0.62,
            colCanteraOchre,
            { groundY: PIER_BASE_Y, aoStrength: 0.24 }
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Pedestrian_Side_Portals", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Paired_Corinthian_Pilasters (16 fluted three-quarter columns & acanthus capitals)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Paired_Corinthian_Pilasters");
    const mbShaft = grp.addPrimitive(matCanteraHoney, "fluted_corinthian_column_shafts");
    const mbCap = grp.addPrimitive(matCanteraIvory, "carved_corinthian_capitals_and_bases");

    // 4 Pairs of Engaged Fluted Corinthian Columns on Front (+Z) & 4 Pairs on Rear (-Z) = 16 monumental columns!
    const colXList = [-11.45, -10.05, -5.25, -3.95, 3.95, 5.25, 10.05, 11.45];

    for (const zSign of [-1, 1]) {
      const cz = zSign * (ARCH_DEPTH * 0.5 + 0.24);

      for (const cx of colXList) {
        // Square Plinth Block + Attic Double-Torus & Scotia Base (Y = 1.92 .. 2.74 m)
        mbCap.addBox(cx, PIER_BASE_Y + 0.14, cz, 0.94, 0.28, 0.94, colCanteraIvory, {
          skipBottom: true,
          groundY: PIER_BASE_Y,
          aoStrength: 0.30,
        });
        mbCap.addLathe(
          cx,
          PIER_BASE_Y + 0.28,
          cz,
          [
            [0.45, 0.0],
            [0.47, 0.10],
            [0.39, 0.22],
            [0.36, 0.32],
            [0.42, 0.42],
            [0.36, 0.52],
          ],
          20,
          colCanteraIvory,
          { groundY: PIER_BASE_Y, aoStrength: 0.28 }
        );

        // 16-Flute Tapered Classical Shaft with Entasis & Cavity AO (Y = 2.72 .. 11.88 m)
        mbShaft.addCylinder(cx, PIER_BASE_Y + 0.80, cz, 0.36, 0.31, 9.16, 32, colCanteraHoney, {
          flutes: 16,
          fluteDepth: 0.085,
          rings: 4,
          entasis: 0.018,
          capBottom: false,
          capTop: false,
          groundY: PIER_BASE_Y,
          aoStrength: 0.26,
        });

        // Sculpted Corinthian Bell Capital + 8 Curled Acanthus Leaf Volutes + Molded Abacus (Y = 11.88 .. 13.10 m)
        const capY = PIER_BASE_Y + 9.96;
        mbCap.addLathe(
          cx,
          capY,
          cz,
          [
            [0.31, 0.0],
            [0.36, 0.08],
            [0.32, 0.16],
            [0.39, 0.52],
            [0.48, 0.92],
            [0.54, 1.06],
          ],
          20,
          colCanteraIvory,
          { groundY: 10.0, aoStrength: 0.18 }
        );
        // 8 Curled Acanthus Volute Scrolls crowning the Corinthian bell
        for (let v = 0; v < 8; v++) {
          const a = (TAU * v) / 8 + Math.PI / 8;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          mbCap.addTube(
            [
              [cx + 0.34 * ca, capY + 0.28, cz + 0.34 * sa],
              [cx + 0.45 * ca, capY + 0.64, cz + 0.45 * sa],
              [cx + 0.52 * ca, capY + 0.96, cz + 0.52 * sa],
            ],
            0.052,
            5,
            colCanteraIvory,
            { groundY: 10.0 }
          );
        }
        mbCap.addBox(cx, ENT_BOT_Y - 0.09, cz, 0.98, 0.18, 0.98, colCanteraIvory, {
          groundY: 10.0,
          aoStrength: 0.16,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Paired_Corinthian_Pilasters", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Carved_Spandrel_Reliefs (Floral spandrel scrolls & Zapopan heritage medallions)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Carved_Spandrel_Reliefs");
    const mbRelief = grp.addPrimitive(matCanteraIvory, "carved_floral_spandrel_scrolls");
    const mbBronze = grp.addPrimitive(matBronzePlaque, "zapopan_heritage_medallions");

    for (const zSign of [-1, 1]) {
      const fz = zSign * (ARCH_DEPTH * 0.5 + 0.04);

      // Left & Right Central Arch Spandrel Acanthus Scrolls & 8-Petal Carved Stone Rosettes (X = ±2.65, Y = 11.55 m)
      for (const side of [-1, 1]) {
        const sx = side * 2.75;
        const sy = 11.65;

        // Carved rosette boss + 8 radial petals
        mbBronze.addSphere(sx, sy, fz, 0.16, 0.16, 0.09, 7, 10, colAntiqueBronze, { groundY: 10.0 });
        for (let p = 0; p < 8; p++) {
          const a = (TAU * p) / 8;
          mbRelief.addSphere(
            sx + 0.24 * Math.cos(a),
            sy + 0.24 * Math.sin(a),
            fz,
            0.10,
            0.10,
            0.07,
            6,
            8,
            colCanteraIvory,
            { groundY: 10.0 }
          );
        }

        // Sweeping S-scroll acanthus tendrils filling the triangular spandrel field
        mbRelief.addTube(
          [
            [side * 1.35, 12.55, fz],
            [side * 2.15, 12.20, fz],
            [sx, sy, fz],
            [side * 3.25, 10.75, fz],
            [side * 3.35, 9.85, fz],
          ],
          0.068,
          7,
          colCanteraIvory,
          { groundY: 10.0 }
        );
      }

      // Bas-Relief Maize & Sunburst Heritage Medallions inside Side-Portal Upper Niches (X = ±7.70, Y = 9.90 m)
      for (const side of [-1, 1]) {
        const nx = side * 7.70;
        const ny = 9.90;
        const nz = zSign * (ARCH_DEPTH * 0.5 + 0.10);

        // Bronze heritage plaque + carved stone sunburst wreath
        mbBronze.addBox(nx, ny, nz, 1.56, 1.76, 0.06, colAntiqueBronze, { groundY: 8.0 });
        mbRelief.addRing(nx, ny, nz, 0.02, 0.03, 0.02, 8, colCanteraIvory); // Anchor
        for (let r = 0; r < 12; r++) {
          const a = (TAU * r) / 12;
          mbRelief.addSphere(
            nx + 0.56 * Math.cos(a),
            ny + 0.62 * Math.sin(a),
            nz + zSign * 0.04,
            0.09,
            0.09,
            0.06,
            6,
            8,
            colCanteraIvory,
            { groundY: 8.0 }
          );
        }
        mbRelief.addSphere(nx, ny, nz + zSign * 0.05, 0.32, 0.36, 0.09, 8, 12, colCanteraHoney, { groundY: 8.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Carved_Spandrel_Reliefs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Crowning_Entablature_And_Crest (Modillion entablature & Zapopan Coat-of-Arms)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Crowning_Entablature_And_Crest");
    const mbEnt = grp.addPrimitive(matCanteraHoney, "crowning_entablature_and_attic");
    const mbCrest = grp.addPrimitive(matCanteraIvory, "modillions_volutes_and_crest");
    const mbShield = grp.addPrimitive(matBronzePlaque, "zapopan_jalisco_heraldic_shield");

    // Triple-Zone Classical Entablature spanning full 24.8 x 5.2 m portal width (Y = 13.10 .. 15.20 m)
    // Architrave + Sculpted Frieze
    mbEnt.addBox(0, 13.45, 0, 24.6, 0.70, ARCH_DEPTH + 0.56, colCanteraHoney, {
      groundY: 12.0,
      aoStrength: 0.22,
    });
    mbEnt.addBox(0, 14.18, 0, 24.4, 0.76, ARCH_DEPTH + 0.44, colCanteraOchre, {
      groundY: 12.0,
      aoStrength: 0.20,
    });
    // Deep Projecting Classical Corona Cornice wrapping full 24.8 x 5.2 m perimeter (Y = 14.56 .. 15.20 m)
    mbCrest.addCorniceProfile(0, 14.56, 0, 24.6, 0.52, null, colCanteraIvory, {
      wrapRect: [24.6, ARCH_DEPTH + 0.56],
      height: 0.64,
      groundY: 13.0,
      aoStrength: 0.16,
    });

    // 48 Carved Modillion Cornice Brackets & Frieze Rosettes around Front & Rear Entablature
    for (const zSign of [-1, 1]) {
      for (let m = -11; m <= 11; m++) {
        const mx = m * 1.06;
        mbCrest.addBox(mx, 14.52, zSign * (ARCH_DEPTH * 0.5 + 0.46), 0.24, 0.22, 0.38, colCanteraIvory, {
          groundY: 13.0,
        });
        if (Math.abs(m) % 2 === 1) {
          mbShield.addSphere(mx, 14.18, zSign * (ARCH_DEPTH * 0.5 + 0.26), 0.14, 0.14, 0.08, 6, 8, colAntiqueBronze, {
            groundY: 13.0,
          });
        }
      }
    }

    // Stepped Central Attic Plinth & Soaring Baroque Crest Pediment (X in [-5.6, +5.6], Y = 15.20 .. 20.94 m!)
    mbEnt.addBox(0, 16.05, 0, 11.4, 1.70, 3.20, colCanteraHoney, {
      skipBottom: true,
      groundY: ROOF_DECK_Y,
      aoStrength: 0.20,
    });
    mbCrest.addCorniceProfile(0, 16.66, 0, 11.4, 0.28, null, colCanteraIvory, {
      wrapRect: [11.4, 3.20],
      height: 0.32,
      groundY: ROOF_DECK_Y,
    });

    // Central Arched Heraldic Crest Stele (Y = 16.98 .. 19.95 m) + Twin Scrolled Baroque Volute Buttresses
    mbEnt.addBox(0, 18.25, 0, 4.40, 2.54, 1.85, colCanteraHoney, {
      skipBottom: true,
      groundY: 16.5,
    });
    mbCrest.addArch(0, 17.85, 0, 4.60, 2.15, 1.98, 0.52, 18, colCanteraIvory, {
      spandrel: false,
      keystone: true,
      groundY: 17.0,
    });

    for (const side of [-1, 1]) {
      const volPts = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const vx = side * (2.15 + 2.95 * t);
        const vy = 19.35 - 2.25 * t + 0.26 * Math.sin(t * TAU);
        volPts.push([vx, vy, 0]);
      }
      mbCrest.addTube(volPts, 0.24, 8, colCanteraIvory, { groundY: 16.5, aoStrength: 0.14 });
    }

    // Sculpted High-Relief Zapopan / Jalisco Coat-of-Arms Shield on Front (+Z) & Rear (-Z) Crest Faces
    for (const zSign of [-1, 1]) {
      const sz = zSign * 0.98;
      // Carved stone cartouche wreath + bronze heraldic shield + crown
      mbCrest.addSphere(0, 18.35, sz, 1.05, 1.24, 0.18, 10, 14, colCanteraIvory, { groundY: 17.0 });
      mbShield.addSphere(0, 18.32, sz + zSign * 0.10, 0.74, 0.92, 0.16, 10, 14, colAntiqueBronze, { groundY: 17.0 });
      // Heraldic tree & twin rearing lions relief inside shield
      mbCrest.addSphere(0, 18.48, sz + zSign * 0.22, 0.28, 0.34, 0.09, 7, 10, colCanteraIvory, { groundY: 17.0 });
      for (const lSign of [-1, 1]) {
        mbCrest.addTube(
          [
            [lSign * 0.36, 17.95, sz + zSign * 0.22],
            [lSign * 0.28, 18.28, sz + zSign * 0.24],
            [lSign * 0.16, 18.52, sz + zSign * 0.22],
          ],
          0.075,
          6,
          colAmberGlow,
          { groundY: 17.0 }
        );
      }
    }

    // Crowning Baroque Finial Pedestal, Orb & Cross Spire reaching Y = 20.94 m (exact heightY 21 m!)
    mbCrest.addLathe(
      0,
      19.95,
      0,
      [
        [0.42, 0.0],
        [0.26, 0.22],
        [0.34, 0.44],
        [0.14, 0.66],
        [0.08, 0.96],
        [0.0, 0.99],
      ],
      16,
      colCanteraIvory,
      { groundY: 19.0, aoStrength: 0.10 }
    );
    mbCrest.addBox(0, 20.68, 0, 0.54, 0.11, 0.11, colCanteraIvory, { groundY: 19.0 });

    childNodes.push(scene.addNode({ name: "Crowning_Entablature_And_Crest", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Roof_Balustrade_And_Urns (Turned rooftop balusters & 8 baroque flame urns)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Roof_Balustrade_And_Urns");
    const mbBal = grp.addPrimitive(matCanteraHoney, "roof_balustrade_rails_and_balusters");
    const mbUrn = grp.addPrimitive(matCanteraIvory, "carved_baroque_rooftop_urns");

    // Helper for a classical turned stone balustrade run between (x0, z0) and (x1, z1) at base y0
    const addBalustradeRun = (x0, z0, x1, z1, y0, nBalusters) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const yaw = -Math.atan2(z1 - z0, x1 - x0);
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;

      mbBal.addBox(mx, y0 + 0.10, mz, len, 0.20, 0.36, colCanteraOchre, { yaw, groundY: y0 });
      mbBal.addBox(mx, y0 + 1.18, mz, len + 0.08, 0.16, 0.42, colCanteraIvory, { yaw, groundY: y0 });

      for (let i = 0; i < nBalusters; i++) {
        const u = (i + 0.5) / nBalusters;
        const bx = x0 + (x1 - x0) * u;
        const bz = z0 + (z1 - z0) * u;
        mbBal.addLathe(
          bx,
          y0 + 0.20,
          bz,
          [
            [0.11, 0.0],
            [0.07, 0.14],
            [0.14, 0.38],
            [0.08, 0.66],
            [0.12, 0.84],
            [0.11, 0.90],
          ],
          10,
          colCanteraHoney,
          { groundY: y0, aoStrength: 0.18 }
        );
      }
    };

    // East & West Rooftop Perimeter Balustrades flanking the Central Attic (Y = 15.20 .. 16.46 m)
    for (const side of [-1, 1]) {
      const xIn = side * 5.85;
      const xOut = side * 12.10;
      const zFront = ARCH_DEPTH * 0.5 + 0.12;
      addBalustradeRun(xIn, zFront, xOut, zFront, ROOF_DECK_Y, 10);
      addBalustradeRun(xIn, -zFront, xOut, -zFront, ROOF_DECK_Y, 10);
      addBalustradeRun(xOut, -zFront, xOut, zFront, ROOF_DECK_Y, 8);
    }

    // 8 Monumental Carved Baroque Flame-Urn Finials crowning Pier & Attic Pedestals!
    const urnPlacements = [
      [-12.10, ROOF_DECK_Y, 2.42, 1.0],
      [-12.10, ROOF_DECK_Y, -2.42, 1.0],
      [12.10, ROOF_DECK_Y, 2.42, 1.0],
      [12.10, ROOF_DECK_Y, -2.42, 1.0],
      [-9.20, ROOF_DECK_Y, 2.42, 0.9],
      [9.20, ROOF_DECK_Y, 2.42, 0.9],
      [-5.25, 16.98, 0.0, 1.15], // Upper Attic West Flame Urn
      [5.25, 16.98, 0.0, 1.15], // Upper Attic East Flame Urn
    ];

    for (const [ux, uy, uz, sc] of urnPlacements) {
      mbBal.addBox(ux, uy + 0.65 * sc, uz, 0.68 * sc, 1.30 * sc, 0.68 * sc, colCanteraOchre, {
        skipBottom: true,
        groundY: uy,
      });
      mbUrn.addLathe(
        ux,
        uy + 1.30 * sc,
        uz,
        [
          [0.26 * sc, 0.0],
          [0.16 * sc, 0.18 * sc],
          [0.38 * sc, 0.52 * sc],
          [0.42 * sc, 0.78 * sc],
          [0.24 * sc, 1.04 * sc],
          [0.30 * sc, 1.16 * sc],
          [0.16 * sc, 1.36 * sc],
          [0.08 * sc, 1.56 * sc],
          [0.0, 1.66 * sc],
        ],
        20,
        colCanteraIvory,
        { groundY: uy, aoStrength: 0.14 }
      );
    }

    childNodes.push(scene.addNode({ name: "Roof_Balustrade_And_Urns", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Architectural_Uplights (In-ground column uplights, cornice wash & faroles)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Architectural_Uplights");
    const mbFixture = grp.addPrimitive(matWroughtIron, "uplight_housings_and_farol_posts");
    const mbGlow = grp.addPrimitive(matAmberUplight, "warm_amber_architectural_lenses");

    // 16 In-Ground Bronze Gimbal Column Uplights at the foot of every Corinthian Column
    const colXList = [-11.45, -10.05, -5.25, -3.95, 3.95, 5.25, 10.05, 11.45];
    for (const zSign of [-1, 1]) {
      const lz = zSign * (ARCH_DEPTH * 0.5 + 0.92);
      for (const lx of colXList) {
        mbFixture.addRing(lx, PLAZA_Y + 0.01, lz, 0.11, 0.17, 0.03, 12, colWroughtIron, { groundY: PLAZA_Y });
        mbGlow.addCylinder(lx, PLAZA_Y + 0.015, lz, 0.11, 0.11, 0.03, 12, colAmberGlow, {
          groundY: PLAZA_Y,
          aoStrength: 0.01,
        });
      }
    }

    // 6 Vault-Springing Architectural Floodlights washing the Central & Side Arch Coffered Soffits
    for (const [fx, fy] of [
      [-3.18, 8.20],
      [3.18, 8.20],
      [-6.45, 5.15],
      [-8.95, 5.15],
      [6.45, 5.15],
      [8.95, 5.15],
    ]) {
      mbFixture.addBox(fx, fy, 0, 0.22, 0.16, 0.52, colWroughtIron, { groundY: 5.0 });
      mbGlow.addBox(fx, fy + 0.09, 0, 0.16, 0.04, 0.44, colAmberGlow, { groundY: 5.0, aoStrength: 0.01 });
    }

    // Continuous Warm Amber Linear Grazing Bars illuminating the Entablature Balustrade & Zapopan Crest
    for (const zSign of [-1, 1]) {
      mbFixture.addBox(0, ROOF_DECK_Y + 0.04, zSign * 2.15, 22.8, 0.06, 0.12, colWroughtIron, {
        groundY: ROOF_DECK_Y,
      });
      mbGlow.addBox(0, ROOF_DECK_Y + 0.08, zSign * 2.15, 22.4, 0.04, 0.08, colAmberGlow, {
        groundY: ROOF_DECK_Y,
        aoStrength: 0.01,
      });
      // Crest spotlight bar
      mbGlow.addBox(0, 17.04, zSign * 1.32, 3.60, 0.05, 0.08, colAmberGlow, {
        groundY: 16.5,
        aoStrength: 0.01,
      });
    }

    // 4 Colonial Wrought-Iron Pedestrian Faroles on the Andador Plaza Corners
    for (const [px, pz] of [
      [-12.8, 3.6],
      [12.8, 3.6],
      [-12.8, -3.6],
      [12.8, -3.6],
    ]) {
      mbFixture.addLathe(
        px,
        PLAZA_Y,
        pz,
        [
          [0.22, 0.0],
          [0.22, 0.16],
          [0.14, 0.34],
          [0.11, 1.10],
          [0.06, 3.65],
          [0.14, 3.76],
        ],
        10,
        colWroughtIron,
        { groundY: PLAZA_Y, aoStrength: 0.28 }
      );
      mbGlow.addCylinder(px, PLAZA_Y + 3.76, pz, 0.12, 0.18, 0.42, 6, colAmberGlow, {
        groundY: PLAZA_Y + 3.5,
        aoStrength: 0.02,
      });
      mbFixture.addLathe(
        px,
        PLAZA_Y + 4.18,
        pz,
        [
          [0.24, 0.0],
          [0.10, 0.14],
          [0.0, 0.30],
        ],
        6,
        colWroughtIron,
        { groundY: PLAZA_Y + 3.5 }
      );
    }

    childNodes.push(scene.addNode({ name: "Warm_Architectural_Uplights", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 9. Root Node (ArcosZapopan_Root)
  // -------------------------------------------------------------------------
  scene.addNode({
    name: "ArcosZapopan_Root",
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
    builderScript: "build_L44.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: clampOffset(entry.catedralOffsetM),
    yawDeg: entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L44:", JSON.stringify(stats));
}

function clampOffset(arr) {
  if (!Array.isArray(arr)) return [0, 0, 0];
  return arr.map((v) => clamp(Number(v) || 0, -1e6, 1e6));
}

buildL44();
