#!/usr/bin/env node
/**
 * Zero-Credential Anonymous HTTPS Drop-Box Submitter (Stdlib Node.js 18+, Zero Dependencies)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 *
 * Lets external agents, remote containers, or friend/roommate swarms donate
 * validated MIT glTF 2.0 3D Guadalajara shards with:
 *   - ZERO GitHub login / account
 *   - ZERO Personal Access Token / SSH key
 *   - ZERO Tailscale / private LAN exposure
 *
 * Usage:
 *   node scripts/submit_donation.mjs --queue
 *   node scripts/submit_donation.mjs --shard L13
 *   node scripts/submit_donation.mjs --shard deliveries/L13_plaza_galerias_gran_atrio_hd
 *   node scripts/submit_donation.mjs --all
 *   node scripts/submit_donation.mjs --all-branches
 *   Options:
 *     --endpoint <https://dogsarecoolerthanhumans.com/gta/api/donations>
 *     --author <anonymous-alias>
 */

import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const DEFAULT_ENDPOINT = "https://dogsarecoolerthanhumans.com/gta/api/donations";
const POW_PREFIX = "0000";

function parseArgs(argv) {
  const opts = {
    endpoint: process.env.GDL_DONATION_ENDPOINT || DEFAULT_ENDPOINT,
    author: process.env.GDL_WORKER_ALIAS || "anon-swarm-worker",
    queue: false,
    all: false,
    allBranches: false,
    shard: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--queue") opts.queue = true;
    else if (a === "--all") opts.all = true;
    else if (a === "--all-branches") opts.allBranches = true;
    else if (a === "--shard" && argv[i + 1]) opts.shard = argv[++i];
    else if (a === "--endpoint" && argv[i + 1]) opts.endpoint = argv[++i];
    else if (a === "--author" && argv[i + 1]) opts.author = argv[++i];
  }
  opts.endpoint = opts.endpoint.replace(/\/+$/, "");
  return opts;
}

function httpRequestJson(urlStr, method = "GET", bodyObj = null, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const mod = u.protocol === "http:" ? http : https;
    const payload = bodyObj ? Buffer.from(JSON.stringify(bodyObj), "utf8") : null;
    const headers = { Accept: "application/json" };
    if (payload) {
      headers["Content-Type"] = "application/json; charset=utf-8";
      headers["Content-Length"] = String(payload.length);
    }
    const req = mod.request(
      {
        protocol: u.protocol,
        hostname: u.hostname,
        port: u.port || (u.protocol === "http:" ? 80 : 443),
        path: u.pathname + u.search,
        method,
        headers,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            json = { raw: text.slice(0, 500) };
          }
          resolve({ status: res.statusCode || 0, json });
        });
      }
    );
    req.on("timeout", () => {
      req.destroy(new Error(`Request timeout after ${timeoutMs}ms`));
    });
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function sha256Hex(bufOrStr) {
  return crypto.createHash("sha256").update(bufOrStr).digest("hex");
}

function minePow(shardId, glbSha256) {
  let nonce = 0;
  while (true) {
    const h = sha256Hex(`gdl-mit-v1:${shardId}:${glbSha256}:${nonce}`);
    if (h.startsWith(POW_PREFIX)) {
      return { nonce: String(nonce), hash: h };
    }
    nonce++;
  }
}

function runLocalValidator(dirPath) {
  const valPath = path.join(REPO_ROOT, "scripts", "validate_shard.mjs");
  const r = spawnSync(process.execPath, [valPath, dirPath], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  if (r.status !== 0) {
    throw new Error(`Local validate_shard.mjs failed:\n${r.stdout}\n${r.stderr}`);
  }
}

function loadQueueMap() {
  const qPath = path.join(REPO_ROOT, "WORK_QUEUE.json");
  const q = JSON.parse(fs.readFileSync(qPath, "utf8"));
  const map = new Map();
  for (const s of q.shards || []) {
    map.set(s.id, s);
  }
  return map;
}

function resolveDeliveryDir(shardArg, queueMap) {
  const entry = queueMap.get(shardArg);
  if (entry) return path.join(REPO_ROOT, entry.deliveryDir);
  const abs = path.resolve(shardArg);
  if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) return abs;
  throw new Error(`Shard not found in WORK_QUEUE.json or filesystem: ${shardArg}`);
}

function buildPayloadFromFiles(manifest, glbBuf, builderText, authorAlias, deliveryDirRel) {
  const glbSha = sha256Hex(glbBuf);
  const pow = minePow(manifest.id, glbSha);
  return {
    schema: "gdl-donation-v1",
    shardId: manifest.id,
    deliveryDir: deliveryDirRel.replace(/\\/g, "/"),
    glbFile: manifest.glbFile,
    glbSha256: glbSha,
    glbBase64: glbBuf.toString("base64"),
    manifest,
    builderMjs: builderText || "",
    authorAlias: String(authorAlias || "anon-swarm-worker").slice(0, 64),
    powNonce: pow.nonce,
    licenseConfirmed: "MIT",
  };
}

async function submitDir(absDir, opts) {
  runLocalValidator(absDir);
  const manifest = JSON.parse(fs.readFileSync(path.join(absDir, "manifest.json"), "utf8"));
  const glbBuf = fs.readFileSync(path.join(absDir, manifest.glbFile));
  let builderText = "";
  const entries = fs.readdirSync(absDir);
  const builderName = manifest.builderScript || entries.find((f) => f.startsWith("build_") && f.endsWith(".mjs"));
  if (builderName && fs.existsSync(path.join(absDir, builderName))) {
    builderText = fs.readFileSync(path.join(absDir, builderName), "utf8");
  }
  const relDir = path.relative(REPO_ROOT, absDir).replace(/\\/g, "/");
  const payload = buildPayloadFromFiles(manifest, glbBuf, builderText, opts.author, relDir);
  const sizeMb = (Buffer.byteLength(JSON.stringify(payload), "utf8") / (1024 * 1024)).toFixed(2);
  console.log(`[UPLOAD] ${manifest.id} (${manifest.glbFile}, ${sizeMb} MB payload, PoW=${payload.powNonce}) -> ${opts.endpoint}/submit`);
  const res = await httpRequestJson(`${opts.endpoint}/submit`, "POST", payload);
  if (res.status >= 200 && res.status < 300 && res.json?.ok) {
    console.log(`[OK] ${manifest.id} accepted! quarantine=${res.json.quarantineId || "ok"} status=${res.status} hotIngested=${res.json.hotIngested}`);
    return true;
  }
  console.error(`[FAIL] ${manifest.id} HTTP ${res.status}: ${JSON.stringify(res.json)}`);
  return false;
}

function gitStdout(args) {
  const r = spawnSync("git", args, { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr}`);
  return r.stdout;
}

function gitBuffer(args) {
  const r = spawnSync("git", args, { cwd: REPO_ROOT, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr.toString("utf8")}`);
  return r.stdout;
}

async function submitAllBranches(opts) {
  const refs = gitStdout(["for-each-ref", "--format=%(refname:short)", "refs/heads/shard/"])
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (refs.length === 0) {
    console.log("No local refs/heads/shard/* branches found.");
    return 0;
  }
  let okCount = 0;
  let failCount = 0;
  for (const br of refs) {
    const files = gitStdout(["ls-tree", "-r", "--name-only", br, "deliveries/"])
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.endsWith("/manifest.json"));
    for (const mf of files) {
      const dirRel = path.posix.dirname(mf);
      try {
        const manifest = JSON.parse(gitStdout(["show", `${br}:${mf}`]));
        const glbBuf = gitBuffer(["show", `${br}:${dirRel}/${manifest.glbFile}`]);
        let builderText = "";
        if (manifest.builderScript) {
          try {
            builderText = gitStdout(["show", `${br}:${dirRel}/${manifest.builderScript}`]);
          } catch {
            builderText = "";
          }
        }
        const payload = buildPayloadFromFiles(manifest, glbBuf, builderText, opts.author, dirRel);
        const res = await httpRequestJson(`${opts.endpoint}/submit`, "POST", payload);
        if (res.status >= 200 && res.status < 300 && res.json?.ok) {
          console.log(`[OK] branch=${br} shard=${manifest.id} accepted!`);
          okCount++;
        } else {
          console.error(`[FAIL] branch=${br} shard=${manifest.id} HTTP ${res.status}: ${JSON.stringify(res.json)}`);
          failCount++;
        }
      } catch (err) {
        console.error(`[FAIL] branch=${br} (${mf}): ${err.message}`);
        failCount++;
      }
    }
  }
  console.log(`Branch upload summary: ${okCount} accepted, ${failCount} failed.`);
  return failCount === 0 ? 0 : 1;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.queue) {
    const res = await httpRequestJson(`${opts.endpoint}/queue`, "GET");
    if (res.status !== 200 || !res.json?.ok) {
      console.error(`[FAIL] GET ${opts.endpoint}/queue HTTP ${res.status}: ${JSON.stringify(res.json)}`);
      process.exit(1);
    }
    const avail = res.json.available || [];
    console.log(`Queue total=${res.json.total} completed=${res.json.completed} available=${avail.length}`);
    for (const s of avail) {
      console.log(`  - ${s.id} [wave=${s.wave || 2}] ${s.title} -> ${s.deliveryDir} (tris ${s.targetTris?.min}-${s.targetTris?.max}, <=${s.maxFileKb} KB)`);
    }
    return;
  }

  if (opts.allBranches) {
    process.exit(await submitAllBranches(opts));
  }

  const queueMap = loadQueueMap();
  if (opts.shard) {
    const dir = resolveDeliveryDir(opts.shard, queueMap);
    const ok = await submitDir(dir, opts);
    process.exit(ok ? 0 : 1);
  }

  if (opts.all) {
    const delivRoot = path.join(REPO_ROOT, "deliveries");
    let okCount = 0;
    let failCount = 0;
    for (const entry of fs.readdirSync(delivRoot, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory()) continue;
      const full = path.join(delivRoot, entry.name);
      if (!fs.existsSync(path.join(full, "manifest.json"))) continue;
      const qEntry = [...queueMap.values()].find((q) => path.basename(q.deliveryDir) === entry.name);
      if (qEntry && qEntry.status === "completed") continue;
      try {
        if (await submitDir(full, opts)) okCount++;
        else failCount++;
      } catch (err) {
        console.error(`[FAIL] ${entry.name}: ${err.message}`);
        failCount++;
      }
    }
    console.log(`Batch upload summary: ${okCount} accepted, ${failCount} failed.`);
    process.exit(failCount === 0 ? 0 : 1);
  }

  console.log("Usage: node scripts/submit_donation.mjs [--queue | --shard <ID|dir> | --all | --all-branches] [--endpoint URL] [--author ALIAS]");
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
});
