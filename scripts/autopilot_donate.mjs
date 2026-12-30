#!/usr/bin/env node
/**
 * Foolproof Zero-Credential Autopilot Planner, Pre-Flight Auditor & Drop-Box Submitter
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 *
 * Built for external AI swarms (Antigravity /swarm, Codex, Claude, Gemini) and
 * non-programmers pasting 1 prompt — zero npm install, zero GitHub login, zero PATs!
 *
 * Usage:
 *   node scripts/autopilot_donate.mjs --plan --batch 8 --wave 3 --author my-swarm
 *   node scripts/autopilot_donate.mjs --plan --batch 6 --category corridor --author my-swarm --json
 *   node scripts/autopilot_donate.mjs --verify-and-submit --author my-swarm
 *   node scripts/autopilot_donate.mjs --verify-and-submit --dry-run --author my-swarm
 *   node scripts/autopilot_donate.mjs --verify-and-submit --shard C01 --author my-swarm
 *
 * Options:
 *   --plan                 Fetch live queue (3 retries + local fallback) and pick a
 *                          collision-free randomized batch skipping inReview & local dirs.
 *   --verify-and-submit    Validate deliveries/* and shard/* branches, pre-scan private
 *                          data & banned builder primitives with clear auto-fix hints,
 *                          mine SHA-256 PoW, and upload in parallel with 8-attempt backoff.
 *   --batch <N>            Shards to claim in --plan mode (default: 25, range 1..1000).
 *   --concurrency <N>      Parallel upload workers in --verify-and-submit (default: 4, range 1..8).
 *   --wave <1..24|all>     Filter wave in --plan mode (default: all available).
 *   --category <CAT|all>   Filter category (block, corridor, landmark, interior, vehicle, props, weapon, pedestrian, dog, texture, material).
 *   --shard <ID>           Target one specific shard ID in --verify-and-submit mode.
 *   --author <ALIAS>       Public MIT contributor alias (default: anon-swarm-worker).
 *   --endpoint <URL>       Drop-box base URL (default: https://dogsarecoolerthanhumans.com/gta/api/donations).
 *   --seed <STR>           Optional shuffle seed (default: fresh cryptographic session salt).
 *   --dry-run              Run all validations, privacy scans & PoW without HTTP POST.
 *   --force                Submit even if shard is already marked inReview on the live queue.
 *   --json                 Emit machine-readable JSON in --plan mode.
 *   --help                 Show usage guide.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  SHARD_ID_RE,
  isCoolBlueHex,
  validateDeliveryDir,
} from "./validate_shard.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const DEFAULT_ENDPOINT = "https://dogsarecoolerthanhumans.com/gta/api/donations";
const POW_PREFIX = "0000";
const MAX_JSON_BODY_BYTES = Math.floor(9.5 * 1024 * 1024);
const MAX_BUILDER_BYTES = 256 * 1024;
const SAFE_ALIAS_RE = /[^A-Za-z0-9._ -]+/g;

const ALLOWED_EMAIL_DOMAINS = [
  "users.noreply.github.com",
  "gdl-3d-city-workers.invalid",
  "example.com",
  "example.org",
];
const ALLOWED_EXACT_EMAILS = new Set([
  "noreply@github.com",
  "actions@github.com",
  "github-actions@github.com",
]);

// Constructed dynamically so privacy self-scanners do not false-positive on rule definitions
const PRIVATE_RULES = [
  ["windows_user_path", new RegExp("[A-Za-z]:\\\\" + "Users\\\\[^\\\\\\s\"'`]+", "i"), "Remove absolute Windows home paths from code, manifests, or GLB metadata."],
  ["unix_home_path", new RegExp("(?:^|[\\s\"'`(=])/(?:Us" + "ers|ho" + "me)/[A-Za-z0-9._-]+/"), "Remove absolute Unix home paths from code, manifests, or GLB metadata."],
  ["rfc1918_192_ip", new RegExp("\\b192\\.16" + "8\\.\\d{1,3}\\.\\d{1,3}\\b"), "Remove private LAN IP addresses before submission."],
  ["rfc1918_10_ip", new RegExp("\\b10\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\b"), "Remove private 10.x network IP addresses before submission."],
  ["rfc1918_172_ip", new RegExp("\\b172\\.(?:1[6-9]|2\\d|3[01])\\.\\d{1,3}\\.\\d{1,3}\\b"), "Remove private 172.x network IP addresses before submission."],
  ["cgnat_vpn_ip", new RegExp("\\b100\\.(?:6[4-9]|[7-9]\\d|1[01]\\d|12[0-7])\\.\\d{1,3}\\.\\d{1,3}\\b"), "Remove VPN/CGNAT IP addresses before submission."],
  ["tailnet_domain", new RegExp("\\b[a-z0-9-]+\\.ts\\." + "net\\b", "i"), "Remove private VPN hostnames before submission."],
  ["github_token", new RegExp("\\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\\b"), "Remove credentials/tokens immediately; zero credentials are needed."],
  ["github_pat", new RegExp("\\bgithub_p" + "at_[A-Za-z0-9_]{20,}\\b"), "Remove credentials/tokens immediately; zero credentials are needed."],
  ["google_api_key", new RegExp("\\bAI" + "za[0-9A-Za-z_-]{20,}\\b"), "Remove API keys before submission."],
  ["openai_key", new RegExp("\\bsk-[A-Za-z0-9]{20,}\\b"), "Remove API keys before submission."],
  ["private_key_pem", new RegExp("BEGIN (?:RSA |OPENSSH |EC )?" + "PRIVATE " + "KEY"), "Remove private key material immediately."],
  ["script_tag", /<\s*script\b|javascript\s*:|\bonerror\s*=|\bonload\s*=/i, "Remove HTML script tags or inline event handlers."],
];

const EMAIL_RE = /\b([A-Za-z0-9._%+-]+)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;

const BANNED_BUILDER_PATTERNS = [
  ["child_process", /\bchild_process\b/, "Remove child_process imports; build scripts must be pure geometry generators using gltf_builder.mjs."],
  ["node_net", /\bnode:net\b|\brequire\s*\(\s*['"]net['"]/, "Remove network socket imports from build_*.mjs."],
  ["node_http", /\bnode:https?\b|\brequire\s*\(\s*['"]https?['"]/, "Remove HTTP client/server imports from build_*.mjs."],
  ["node_tls", /\bnode:tls\b|\bnode:dgram\b|\bnode:dns\b/, "Remove low-level networking imports from build_*.mjs."],
  ["worker_threads", /\bworker_threads\b/, "Remove worker_threads from build_*.mjs; generate geometry synchronously in one script."],
  ["process_env", /\bprocess\.env\b/, "Remove process.env reads from build_*.mjs; keep builders 100% deterministic and environment-free."],
  ["os_homedir", /\bos\.homedir\b/, "Remove os.homedir calls from build_*.mjs; write strictly to import.meta.url relative paths."],
  ["dynamic_eval", /\beval\s*\(|\bnew\s+Function\s*\(/, "Remove dynamic eval/Function calls from build_*.mjs."],
  ["network_fetch", /\bfetch\s*\(/, "Remove fetch() calls from build_*.mjs; external asset downloads are forbidden."],
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeAlias(raw) {
  const cleaned = String(raw || "anon-swarm-worker").replace(SAFE_ALIAS_RE, "").trim().slice(0, 64);
  return cleaned || "anon-swarm-worker";
}

function parseArgs(argv) {
  const opts = {
    plan: false,
    verifyAndSubmit: false,
    batch: 25,
    concurrency: 4,
    wave: "all",
    category: "all",
    shard: null,
    author: sanitizeAlias(process.env.GDL_WORKER_ALIAS || "anon-swarm-worker"),
    endpoint: (process.env.GDL_DONATION_ENDPOINT || DEFAULT_ENDPOINT).replace(/\/+$/, ""),
    seed: null,
    dryRun: false,
    force: false,
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--plan") opts.plan = true;
    else if (a === "--verify-and-submit" || a === "--submit") opts.verifyAndSubmit = true;
    else if (a === "--batch" && argv[i + 1]) opts.batch = Math.max(1, Math.min(1000, parseInt(argv[++i], 10) || 25));
    else if (a === "--concurrency" && argv[i + 1]) opts.concurrency = Math.max(1, Math.min(8, parseInt(argv[++i], 10) || 4));
    else if (a === "--wave" && argv[i + 1]) opts.wave = String(argv[++i]).trim().toLowerCase();
    else if (a === "--category" && argv[i + 1]) opts.category = String(argv[++i]).trim().toLowerCase();
    else if (a === "--shard" && argv[i + 1]) opts.shard = String(argv[++i]).trim().toUpperCase();
    else if (a === "--author" && argv[i + 1]) opts.author = sanitizeAlias(argv[++i]);
    else if (a === "--endpoint" && argv[i + 1]) opts.endpoint = String(argv[++i]).trim().replace(/\/+$/, "");
    else if (a === "--seed" && argv[i + 1]) opts.seed = String(argv[++i]);
    else if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--force") opts.force = true;
    else if (a === "--json") opts.json = true;
    else if (a === "--help" || a === "-h") opts.help = true;
  }
  return opts;
}

function printHelp() {
  console.log(`Guadalajara 3D Autopilot Donation Runner (12,000-Shard MIT Factory — Zero-Install, Zero-Credentials)

Commands:
  1) Claim a collision-free Priority-0 marathon batch (10 / 25 / 50 / 100 / 250 / 500 / 1000):
     node scripts/autopilot_donate.mjs --plan --batch 25 --author <alias>

  2) Validate, privacy-audit, mine PoW, and submit all local deliveries/ & shard/* branches in parallel:
     node scripts/autopilot_donate.mjs --verify-and-submit --concurrency 4 --author <alias>

Options:
  --batch <N>            Shards to select in --plan (default 25, range 1..1000)
  --concurrency <N>      Bounded parallel upload workers in --verify-and-submit (default 4, range 1..8)
  --wave <1..24|all>     Filter wave in --plan (default all available; Priority-0 B0001..B2500 claimed first!)
  --category <CAT|all>   Filter category (block, vehicle, weapon, pedestrian, dog, props, corridor, landmark, interior, texture, material)
  --shard <ID>           Submit/verify one specific shard ID (e.g. B0901, V423, P405, W181, N251, D151)
  --author <ALIAS>       Public MIT contributor alias (default anon-swarm-worker)
  --endpoint <URL>       Drop-box base URL (default ${DEFAULT_ENDPOINT})
  --dry-run              Run all local checks & PoW without uploading
  --force                Upload even if shard is currently marked inReview
  --json                 Output pure JSON in --plan mode

Engine & Code Bounties (GitHub Fork/PR only — 200 tasks E0001..E0200):
  Inspect ENGINE_BOUNTIES.json and open a PR under bounties/<E####_slug>/!
`);
}

function httpRequestJson(urlStr, method = "GET", bodyObj = null, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    let u;
    try {
      u = new URL(urlStr);
    } catch (err) {
      reject(new Error(`Invalid URL "${urlStr}": ${err.message}`));
      return;
    }
    const mod = u.protocol === "http:" ? http : https;
    const payload = bodyObj ? Buffer.from(JSON.stringify(bodyObj), "utf8") : null;
    const headers = {
      Accept: "application/json",
      "User-Agent": "gdl-3d-city-workers-autopilot/2.0",
    };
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
    req.on("timeout", () => req.destroy(new Error(`Request timeout after ${timeoutMs}ms`)));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function loadLocalQueue() {
  const qPath = path.join(REPO_ROOT, "WORK_QUEUE.json");
  const raw = JSON.parse(fs.readFileSync(qPath, "utf8"));
  const shards = Array.isArray(raw.shards) ? raw.shards : [];
  const waveCounts = {};
  const available = [];
  let completed = 0;
  for (const s of shards) {
    const wk = String(s.wave || 2);
    waveCounts[wk] = (waveCounts[wk] || 0) + 1;
    if (s.status === "completed") completed++;
    else if (s.status === "available") available.push({ ...s, inReview: false });
  }
  return {
    source: "local_fallback",
    total: shards.length,
    completed,
    availableCount: available.length,
    inReviewCount: 0,
    inReviewIds: [],
    waves: waveCounts,
    available,
    allShards: shards,
  };
}

function loadLocalQueueMap() {
  const q = loadLocalQueue();
  const map = new Map();
  for (const s of q.allShards) {
    if (s?.id) map.set(String(s.id).toUpperCase(), s);
  }
  return map;
}

async function fetchLiveQueueWithFallback(endpoint, retries = 3) {
  const url = `${endpoint}/queue`;
  let lastErr = null;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await httpRequestJson(url, "GET", null, 20000);
      if (res.status === 200 && res.json?.ok && Array.isArray(res.json.available)) {
        return {
          source: "live_https",
          url,
          total: res.json.total ?? res.json.available.length,
          completed: res.json.completed ?? 0,
          completedIds: Array.isArray(res.json.completedIds) ? res.json.completedIds : [],
          availableCount: res.json.availableCount ?? res.json.available.length,
          inReviewCount: res.json.inReviewCount ?? 0,
          inReviewIds: Array.isArray(res.json.inReviewIds) ? res.json.inReviewIds : [],
          waves: res.json.waves || {},
          available: res.json.available,
        };
      }
      lastErr = new Error(`HTTP ${res.status}: ${JSON.stringify(res.json).slice(0, 200)}`);
    } catch (err) {
      lastErr = err;
    }
    if (attempt < retries) {
      await sleep(1000 * Math.pow(2, attempt - 1));
    }
  }
  const fallback = loadLocalQueue();
  fallback.fallbackReason = lastErr ? lastErr.message : "unknown_network_error";
  return fallback;
}

function detectLocalDeliveredIds(queueMap) {
  const found = new Set();
  const delivRoot = path.join(REPO_ROOT, "deliveries");
  if (fs.existsSync(delivRoot)) {
    for (const entry of fs.readdirSync(delivRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const mPath = path.join(delivRoot, entry.name, "manifest.json");
      if (!fs.existsSync(mPath)) continue;
      try {
        const mf = JSON.parse(fs.readFileSync(mPath, "utf8"));
        if (mf?.id) found.add(String(mf.id).toUpperCase());
      } catch {
        // Fallback: match folder prefix e.g. C01_...
        const prefix = entry.name.split("_")[0]?.toUpperCase();
        if (prefix && SHARD_ID_RE.test(prefix)) found.add(prefix);
      }
    }
  }
  // Also check local refs/heads/shard/* branches without touching working tree
  try {
    const r = spawnSync("git", ["for-each-ref", "--format=%(refname:short)", "refs/heads/shard/"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      windowsHide: true,
    });
    if (r.status === 0 && r.stdout.trim()) {
      for (const br of r.stdout.trim().split(/\r?\n/)) {
        const m = br.match(/^shard\/([LVPCIAWNDTBM][0-9]{2,4})(?:[-_/]|$)/i);
        if (m) found.add(m[1].toUpperCase());
      }
    }
  } catch {
    // git optional
  }
  // Mark any completed queue entries as delivered too
  for (const [id, q] of queueMap.entries()) {
    if (q.status === "completed") found.add(id);
  }
  return found;
}

function sessionSaltedShuffle(items, salt) {
  const out = items.slice();
  // Cryptographic Fisher-Yates using SHA-256 keyed by session salt
  for (let i = out.length - 1; i > 0; i--) {
    const digest = crypto.createHash("sha256").update(`${salt}:${i}:${out[i]?.id || i}`).digest();
    const j = digest.readUInt32BE(0) % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function priorityTieredShuffle(items, salt) {
  const buckets = new Map();
  for (const item of items) {
    const p = Number.isFinite(Number(item.priority)) ? Number(item.priority) : 2;
    if (!buckets.has(p)) buckets.set(p, []);
    buckets.get(p).push(item);
  }
  const out = [];
  for (const p of [...buckets.keys()].sort((a, b) => a - b)) {
    out.push(...sessionSaltedShuffle(buckets.get(p), `${salt}:p${p}`));
  }
  return out;
}

async function runPlan(opts) {
  const localQ = loadLocalQueue();
  const queueMap = new Map();
  for (const s of localQ.allShards) {
    if (s?.id) queueMap.set(String(s.id).toUpperCase(), s);
  }
  const live = await fetchLiveQueueWithFallback(opts.endpoint, 3);
  const localDelivered = detectLocalDeliveredIds(queueMap);
  const inReviewSet = new Set((live.inReviewIds || []).map((id) => String(id).toUpperCase()));
  const liveCompletedSet = new Set((live.completedIds || []).map((id) => String(id).toUpperCase()));

  const mergedById = new Map();
  for (const s of localQ.available || []) {
    const sid = String(s.id || "").toUpperCase();
    if (!sid || liveCompletedSet.has(sid)) continue;
    mergedById.set(sid, { ...s, inReview: inReviewSet.has(sid) });
  }
  for (const s of live.available || []) {
    const sid = String(s.id || "").toUpperCase();
    if (!sid || liveCompletedSet.has(sid)) continue;
    const localMeta = queueMap.get(sid) || {};
    mergedById.set(sid, { ...localMeta, ...s, inReview: Boolean(s.inReview) || inReviewSet.has(sid) });
  }

  let pool = [...mergedById.values()].filter((s) => {
    if (!s?.id) return false;
    if (opts.wave !== "all" && String(s.wave || 2) !== opts.wave) return false;
    if (opts.category !== "all" && String(s.category || "").toLowerCase() !== opts.category) return false;
    return true;
  });

  const cleanPool = pool.filter((s) => {
    const sid = String(s.id).toUpperCase();
    const isInReview = Boolean(s.inReview) || inReviewSet.has(sid);
    return !isInReview && !localDelivered.has(sid) && !liveCompletedSet.has(sid);
  });

  const fallbackInReviewPool = pool.filter((s) => {
    const sid = String(s.id).toUpperCase();
    const isInReview = Boolean(s.inReview) || inReviewSet.has(sid);
    return isInReview && !localDelivered.has(sid) && !liveCompletedSet.has(sid);
  });

  const sessionSalt =
    opts.seed ||
    `${opts.author}:${Date.now()}:${process.pid}:${crypto.randomBytes(8).toString("hex")}`;

  const shuffledClean = priorityTieredShuffle(cleanPool, sessionSalt);
  const shuffledFallback = priorityTieredShuffle(fallbackInReviewPool, `${sessionSalt}:fallback`);

  const selected = shuffledClean.slice(0, opts.batch);
  if (selected.length < opts.batch && shuffledFallback.length > 0) {
    selected.push(...shuffledFallback.slice(0, opts.batch - selected.length));
  }

  const planObj = {
    ok: true,
    mode: "plan",
    queueSource: live.source,
    fallbackReason: live.fallbackReason || null,
    endpoint: opts.endpoint,
    author: opts.author,
    sessionSalt: crypto.createHash("sha256").update(sessionSalt).digest("hex").slice(0, 16),
    queueSummary: {
      total: live.total,
      completed: live.completed,
      availableCount: live.availableCount,
      inReviewCount: live.inReviewCount,
      waves: live.waves,
      localDeliveredSkipped: localDelivered.size,
      eligibleCleanPool: cleanPool.length,
    },
    filters: {
      batch: opts.batch,
      wave: opts.wave,
      category: opts.category,
    },
    claimedCount: selected.length,
    claimed: selected.map((s) => ({
      id: s.id,
      wave: s.wave || 2,
      category: s.category,
      title: s.title,
      inReview: Boolean(s.inReview) || inReviewSet.has(String(s.id).toUpperCase()),
      lat: s.lat,
      lon: s.lon,
      catedralOffsetM: s.catedralOffsetM,
      yawDeg: s.yawDeg ?? 0.0,
      streetFrontAzimuthDeg: s.streetFrontAzimuthDeg ?? null,
      priority: s.priority ?? 2,
      targetTris: s.targetTris,
      maxFileKb: s.maxFileKb,
      dimensionsM: s.dimensionsM,
      uiAccentHex: s.uiAccentHex,
      paletteHexes: s.paletteHexes,
      architecturalBrief: s.architecturalBrief,
      requiredParts: s.requiredParts,
      deliveryDir: s.deliveryDir,
      glbFile: s.glbFile,
      builderScript: `build_${s.id}.mjs`,
    })),
    nextStepCommand: `node scripts/autopilot_donate.mjs --verify-and-submit --concurrency ${opts.concurrency} --author ${opts.author}`,
  };

  if (opts.json) {
    console.log(JSON.stringify(planObj, null, 2));
    return 0;
  }

  if (live.source === "local_fallback") {
    console.warn(`[WARN] Live queue unreachable (${live.fallbackReason}); fell back cleanly to local WORK_QUEUE.json.`);
  }
  console.log(
    `[PLAN] source=${live.source} | total=${live.total} completed=${live.completed} available=${live.availableCount} inReview=${live.inReviewCount} | waves=${JSON.stringify(live.waves)}`
  );
  console.log(
    `[CLAIM] author=${opts.author} | salt=${planObj.sessionSalt} | cleanPool=${cleanPool.length} | selected=${selected.length}/${opts.batch} (wave=${opts.wave}, category=${opts.category})`
  );
  if (selected.length === 0) {
    console.log("[INFO] No unclaimed shards match the current filters. Try --wave all or --category all.");
    return 0;
  }
  for (let i = 0; i < planObj.claimed.length; i++) {
    const s = planObj.claimed[i];
    const dims = s.dimensionsM ? `${s.dimensionsM.widthX}x${s.dimensionsM.heightY}x${s.dimensionsM.depthZ}m` : "n/a";
    console.log(
      `\n  ${i + 1}. ${s.id} [wave=${s.wave} ${s.category}${s.inReview ? " IN-REVIEW-FALLBACK" : ""}] ${s.title}`
    );
    console.log(`     Dir:    ${s.deliveryDir}  |  GLB: ${s.glbFile}  |  Script: ${s.builderScript}`);
    console.log(`     Budget: ${s.targetTris?.min}-${s.targetTris?.max} tris  |  <= ${s.maxFileKb} KB  |  Size: ${dims}  |  Accent: ${s.uiAccentHex}`);
    console.log(`     Coords: lat=${s.lat}, lon=${s.lon}, catedralOffsetM=${JSON.stringify(s.catedralOffsetM)}, yawDeg=${s.yawDeg}`);
    console.log(`     Parts (${(s.requiredParts || []).length}): ${(s.requiredParts || []).join(", ")}`);
    console.log(`     Brief:  ${s.architecturalBrief}`);
  }
  console.log(`\n[NEXT] After building & validating your shards, submit anonymously with:\n  ${planObj.nextStepCommand}`);
  return 0;
}

function sha256Hex(bufOrStr) {
  return crypto.createHash("sha256").update(bufOrStr).digest("hex");
}

function extractGlbJsonText(glbBuf) {
  if (!glbBuf || glbBuf.byteLength < 20) return "";
  if (glbBuf.readUInt32LE(0) !== 0x46546c67 || glbBuf.readUInt32LE(4) !== 2) return "";
  const jLen = glbBuf.readUInt32LE(12);
  const jType = glbBuf.readUInt32LE(16);
  if (jType !== 0x4e4f534a || 20 + jLen > glbBuf.byteLength) return "";
  return glbBuf.subarray(20, 20 + jLen).toString("utf8");
}

function scanPrivacy(text, label, issues) {
  if (!text) return;
  for (const [name, re, hint] of PRIVATE_RULES) {
    if (re.test(text)) {
      issues.push({ code: `privacy:${name}`, msg: `${label}: forbidden private/security pattern [${name}]`, hint });
    }
  }
  EMAIL_RE.lastIndex = 0;
  let m;
  while ((m = EMAIL_RE.exec(text)) !== null) {
    const full = m[0].toLowerCase();
    const dom = m[2].toLowerCase();
    if (ALLOWED_EXACT_EMAILS.has(full)) continue;
    if (!ALLOWED_EMAIL_DOMAINS.some((d) => dom === d || dom.endsWith("." + d))) {
      issues.push({
        code: "privacy:email",
        msg: `${label}: personal/non-noreply email blocked`,
        hint: "Replace personal email addresses with an anonymous handle or GitHub noreply address.",
      });
      break;
    }
  }
}

function scanBuilderPrimitives(builderText, label, issues) {
  if (!builderText) return;
  const bytes = Buffer.byteLength(builderText, "utf8");
  if (bytes > MAX_BUILDER_BYTES) {
    issues.push({
      code: "builder:size",
      msg: `${label}: builderMjs size ${(bytes / 1024).toFixed(1)} KB exceeds 256 KB cap`,
      hint: "Use loops/helpers from scripts/gltf_builder.mjs instead of hardcoding large vertex arrays in build_*.mjs.",
    });
  }
  for (const [name, re, hint] of BANNED_BUILDER_PATTERNS) {
    if (re.test(builderText)) {
      issues.push({ code: `builder:${name}`, msg: `${label}: banned primitive [${name}]`, hint });
    }
  }
}

function hintForValidationError(errMsg) {
  const low = errMsg.toLowerCase();
  if (low.includes("ground alignment") || low.includes("miny")) {
    return "Shift your geometry vertically so its lowest vertex rests cleanly at Y = 0.0 (within [-0.15, +0.15] m).";
  }
  if (low.includes("zero-blue oled")) {
    return "Set uiAccentHex to one of the warm Zero-Blue OLED colors: #FF6B00, #D8914E, #FFB74D, or #2D6A4F.";
  }
  if (low.includes("below shard minimum")) {
    return "Increase sculptural detail (columns, arches, cornice moldings, tile roofs, trees via gltf_builder.mjs) to exceed targetTris.min.";
  }
  if (low.includes("exceeds shard ceiling")) {
    return "Reduce cylinder/sphere segment counts (e.g. segs=12 instead of 32) to stay inside targetTris.max.";
  }
  if (low.includes("maxfilekb")) {
    return "Stay under maxFileKb (<= 6144 KB) by tightening segment counts or reusing indexed primitives.";
  }
  if (low.includes("missing required named gltf node")) {
    return "Add a scene.addNode({ name: '<ExactPartName>', ... }) matching every entry in WORK_QUEUE.json requiredParts.";
  }
  if (low.includes("degenerate")) {
    return "Eliminate zero-area triangles (avoid duplicate vertices in addFlatQuad or zero-radius cylinders).";
  }
  if (low.includes("color_0") || low.includes("flat clay")) {
    return "Pass linear RGBA colors via hexToLinear('#D8B892') to every MeshBuilder primitive so COLOR_0 vertex colors are baked.";
  }
  if (low.includes("license must be")) {
    return 'Set "license": "MIT" in manifest.json.';
  }
  return "Review scripts/validate_shard.mjs output and compare against deliveries/L08_rotonda_jaliscienses_ilustres.";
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

function gitStdout(args) {
  const r = spawnSync("git", args, {
    cwd: REPO_ROOT,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  });
  if (r.status !== 0) return null;
  return r.stdout;
}

function gitBuffer(args) {
  const r = spawnSync("git", args, {
    cwd: REPO_ROOT,
    maxBuffer: 64 * 1024 * 1024,
    windowsHide: true,
  });
  if (r.status !== 0) return null;
  return r.stdout;
}

function discoverCandidates(queueMap, targetShardId) {
  const candidates = [];

  // 1. Local deliveries/* folders
  const delivRoot = path.join(REPO_ROOT, "deliveries");
  if (fs.existsSync(delivRoot)) {
    for (const entry of fs.readdirSync(delivRoot, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory()) continue;
      const absDir = path.join(delivRoot, entry.name);
      const mfPath = path.join(absDir, "manifest.json");
      if (!fs.existsSync(mfPath)) continue;
      let manifest = null;
      try {
        manifest = JSON.parse(fs.readFileSync(mfPath, "utf8"));
      } catch {
        candidates.push({ source: `deliveries/${entry.name}`, kind: "dir", absDir, relDir: `deliveries/${entry.name}`, shardId: entry.name.split("_")[0].toUpperCase(), parseError: "Invalid manifest.json JSON" });
        continue;
      }
      const sid = String(manifest?.id || "").toUpperCase();
      const qEntry = queueMap.get(sid);
      if (targetShardId && sid !== targetShardId) continue;
      if (!targetShardId && qEntry && qEntry.status === "completed") continue;
      candidates.push({
        source: `deliveries/${entry.name}`,
        kind: "dir",
        absDir,
        relDir: `deliveries/${entry.name}`,
        shardId: sid,
        manifest,
      });
    }
  }

  // 2. Local refs/heads/shard/* git branches
  const branchList = gitStdout(["for-each-ref", "--format=%(refname:short)", "refs/heads/shard/"]);
  if (branchList && branchList.trim()) {
    for (const br of branchList.trim().split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
      const filesOut = gitStdout(["ls-tree", "-r", "--name-only", br, "deliveries/"]);
      if (!filesOut) continue;
      const manifests = filesOut.split(/\r?\n/).map((s) => s.trim()).filter((s) => s.endsWith("/manifest.json"));
      for (const mfRel of manifests) {
        const dirRel = path.posix.dirname(mfRel);
        const mfRaw = gitStdout(["show", `${br}:${mfRel}`]);
        if (!mfRaw) continue;
        let manifest;
        try {
          manifest = JSON.parse(mfRaw);
        } catch {
          continue;
        }
        const sid = String(manifest?.id || "").toUpperCase();
        const qEntry = queueMap.get(sid);
        if (targetShardId && sid !== targetShardId) continue;
        if (!targetShardId && qEntry && qEntry.status === "completed") continue;
        candidates.push({
          source: `branch:${br}/${dirRel}`,
          kind: "branch",
          branch: br,
          relDir: dirRel,
          mfRel,
          shardId: sid,
          manifest,
        });
      }
    }
  }

  return candidates;
}

function materializeCandidate(cand) {
  if (cand.kind === "dir") {
    const manifest = cand.manifest;
    const glbPath = path.join(cand.absDir, String(manifest?.glbFile || ""));
    const glbBuf = fs.existsSync(glbPath) ? fs.readFileSync(glbPath) : null;
    const entries = fs.readdirSync(cand.absDir);
    const builderName = manifest?.builderScript || entries.find((f) => f.startsWith("build_") && f.endsWith(".mjs"));
    const builderText = builderName && fs.existsSync(path.join(cand.absDir, builderName))
      ? fs.readFileSync(path.join(cand.absDir, builderName), "utf8")
      : "";
    return { absDir: cand.absDir, cleanupDir: null, manifest, glbBuf, builderText, builderName: builderName || `build_${cand.shardId}.mjs` };
  }

  // Materialize git branch shard into an isolated temp directory for full validateDeliveryDir verification
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "gdl-shard-verify-"));
  const mfRaw = gitStdout(["show", `${cand.branch}:${cand.mfRel}`]) || "{}";
  fs.writeFileSync(path.join(tmpDir, "manifest.json"), mfRaw, "utf8");
  const manifest = cand.manifest;
  const glbBuf = manifest?.glbFile ? gitBuffer(["show", `${cand.branch}:${cand.relDir}/${manifest.glbFile}`]) : null;
  if (glbBuf && manifest?.glbFile) {
    fs.writeFileSync(path.join(tmpDir, manifest.glbFile), glbBuf);
  }
  const builderName = manifest?.builderScript || `build_${cand.shardId}.mjs`;
  const builderText = gitStdout(["show", `${cand.branch}:${cand.relDir}/${builderName}`]) || "";
  if (builderText) {
    fs.writeFileSync(path.join(tmpDir, builderName), builderText, "utf8");
  }
  return { absDir: tmpDir, cleanupDir: tmpDir, manifest, glbBuf, builderText, builderName };
}

async function uploadWithBackoff(endpoint, payload, maxAttempts = 8) {
  const retryableStatuses = new Set([408, 429, 502, 503, 504, 507]);
  let lastRes = null;
  let lastErr = null;
  const sid = String(payload.shardId || "").toUpperCase();

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await httpRequestJson(`${endpoint}/submit`, "POST", payload, 60000);
      if (res.status >= 200 && res.status < 300 && res.json?.ok) {
        return { ok: true, status: res.status, json: res.json, attempts: attempt };
      }
      lastRes = res;
      // Do not retry permanent validation/client errors (only retry 408/429/502/503/504/507)
      if (res.status >= 400 && !retryableStatuses.has(res.status)) {
        return { ok: false, status: res.status, json: res.json, attempts: attempt };
      }
    } catch (err) {
      lastErr = err;
    }

    if (attempt < maxAttempts) {
      const baseMs = Math.min(30000, Math.round(1500 * Math.pow(1.8, attempt - 1)));
      const jitterMs = Math.floor(Math.random() * 650);
      const delayMs = baseMs + jitterMs;
      const errLabel = lastErr ? lastErr.message : `HTTP ${lastRes?.status || 0}`;
      console.warn(
        `  [${sid}] [RETRY ${attempt}/${maxAttempts - 1}] Transient error (${errLabel}), waiting ${(delayMs / 1000).toFixed(1)}s & re-checking live queue...`
      );
      await sleep(delayMs);

      // Re-check live queue before retrying: if shard already landed or quarantine drained, react cleanly!
      try {
        const qRes = await httpRequestJson(`${endpoint}/queue`, "GET", null, 15000);
        if (qRes.status === 200 && qRes.json?.ok) {
          const completedSet = new Set((qRes.json.completedIds || []).map((id) => String(id).toUpperCase()));
          const inRevSet = new Set((qRes.json.inReviewIds || []).map((id) => String(id).toUpperCase()));
          if (completedSet.has(sid) || inRevSet.has(sid)) {
            return {
              ok: true,
              status: 200,
              json: { ok: true, alreadyLanded: true, quarantineId: "verified_on_queue_recheck", hotIngested: true },
              attempts: attempt,
            };
          }
        }
      } catch {
        // Ignore transient queue probe errors and continue upload retry
      }
    }
  }
  return {
    ok: false,
    status: lastRes?.status || 0,
    json: lastRes?.json || { error: lastErr ? lastErr.message : "upload_failed" },
    attempts: maxAttempts,
  };
}

async function runVerifyAndSubmit(opts) {
  const queueMap = loadLocalQueueMap();
  const candidates = discoverCandidates(queueMap, opts.shard);

  if (candidates.length === 0) {
    console.log(
      opts.shard
        ? `[INFO] No local delivery folder or shard/* branch found for ${opts.shard}.`
        : "[INFO] No new deliveries found in deliveries/ or shard/* branches. Run --plan first to pick shards!"
    );
    return 0;
  }

  let inReviewSet = new Set();
  if (!opts.force && !opts.dryRun) {
    const live = await fetchLiveQueueWithFallback(opts.endpoint, 3);
    inReviewSet = new Set((live.inReviewIds || []).map((id) => String(id).toUpperCase()));
  }

  const concurrency = Math.max(1, Math.min(8, Number(opts.concurrency) || 4));
  console.log(
    `[RUN] Processing ${candidates.length} candidate(s) | concurrency=${concurrency} | dryRun=${opts.dryRun} | endpoint=${opts.endpoint}`
  );

  const seenHashes = new Set();
  let accepted = 0;
  let skipped = 0;
  let failed = 0;
  let cursor = 0;

  async function processCandidate(cand) {
    const tag = cand.shardId || cand.source;
    console.log(`\n[CHECK] [${tag}] ${cand.source}`);
    if (cand.parseError) {
      console.error(`  [${tag}] [FAIL] ${cand.parseError}`);
      console.error(`  [${tag}] [AUTO-FIX HINT] Fix JSON syntax errors in manifest.json and re-run.`);
      failed++;
      return;
    }

    if (!opts.force && !opts.dryRun && inReviewSet.has(cand.shardId)) {
      console.log(`  [${tag}] [SKIP] Already inReview on live drop-box (pass --force to re-submit).`);
      skipped++;
      return;
    }

    const mat = materializeCandidate(cand);
    try {
      const issues = [];
      const val = validateDeliveryDir(mat.absDir, queueMap);
      if (!val.ok) {
        for (const e of val.errors) {
          issues.push({ code: "validate", msg: e, hint: hintForValidationError(e) });
        }
      }

      if (!mat.glbBuf || mat.glbBuf.byteLength < 28) {
        issues.push({
          code: "glb:missing",
          msg: `Missing or truncated GLB binary (${mat.manifest?.glbFile || "unknown"})`,
          hint: "Run your build_<ID>.mjs script to regenerate the .glb file before submitting.",
        });
      }

      // Zero-Blue OLED check on manifest
      const accent = String(mat.manifest?.uiAccentHex || "");
      if (!/^#[0-9a-fA-F]{6}$/.test(accent) || isCoolBlueHex(accent)) {
        issues.push({
          code: "oled:accent",
          msg: `Invalid or cool-blue uiAccentHex "${accent}"`,
          hint: "Set uiAccentHex to #FF6B00, #D8914E, #FFB74D, or #2D6A4F.",
        });
      }

      // Zero-Private-Data & banned primitive pre-scan (matches server drop-box 10-layer gate)
      scanPrivacy(JSON.stringify(mat.manifest || {}), "manifest.json", issues);
      scanPrivacy(extractGlbJsonText(mat.glbBuf), mat.manifest?.glbFile || "model.glb", issues);
      scanPrivacy(mat.builderText, mat.builderName, issues);
      scanPrivacy(opts.author, "authorAlias", issues);
      scanBuilderPrimitives(mat.builderText, mat.builderName, issues);

      if (issues.length > 0) {
        console.error(`  [${tag}] [FAIL] Blocked locally before upload (${issues.length} issue(s)):`);
        const printedHints = new Set();
        for (const it of issues.slice(0, 12)) {
          console.error(`    - ${it.msg}`);
          if (it.hint && !printedHints.has(it.hint)) {
            printedHints.add(it.hint);
            console.error(`      [AUTO-FIX HINT] ${it.hint}`);
          }
        }
        failed++;
        return;
      }

      const glbSha = sha256Hex(mat.glbBuf);
      const dedupKey = `${cand.shardId}:${glbSha}`;
      if (seenHashes.has(dedupKey)) {
        console.log(`  [${tag}] [SKIP] Duplicate identical ${cand.shardId} (${glbSha.slice(0, 12)}) already processed.`);
        skipped++;
        return;
      }
      seenHashes.add(dedupKey);

      const pow = minePow(cand.shardId, glbSha);
      const payload = {
        schema: "gdl-donation-v1",
        shardId: cand.shardId,
        deliveryDir: cand.relDir.replace(/\\/g, "/"),
        glbFile: mat.manifest.glbFile,
        glbSha256: glbSha,
        glbBase64: mat.glbBuf.toString("base64"),
        manifest: mat.manifest,
        builderMjs: mat.builderText || "",
        authorAlias: opts.author,
        powNonce: pow.nonce,
        licenseConfirmed: "MIT",
      };

      const payloadBytes = Buffer.byteLength(JSON.stringify(payload), "utf8");
      if (payloadBytes > MAX_JSON_BODY_BYTES) {
        console.error(
          `  [${tag}] [FAIL] Serialized JSON payload is ${(payloadBytes / (1024 * 1024)).toFixed(2)} MB (max 9.50 MB).`
        );
        console.error(
          `  [${tag}] [AUTO-FIX HINT] Keep the .glb under 6144 KB so base64 JSON stays strictly under 9.5 MB.`
        );
        failed++;
        return;
      }

      const st = val.stats;
      console.log(
        `  [${tag}] [PASS] Pre-flight clean | ${st.triangles} tris | ${st.nodes} nodes | ${st.kb} KB | payload ${(payloadBytes / (1024 * 1024)).toFixed(2)} MB | PoW=${pow.nonce}`
      );

      if (opts.dryRun) {
        console.log(`  [${tag}] [DRY-RUN] Ready to submit to ${opts.endpoint}/submit`);
        accepted++;
        return;
      }

      console.log(`  [${tag}] [UPLOAD] POST ${opts.endpoint}/submit ...`);
      const up = await uploadWithBackoff(opts.endpoint, payload, 8);
      if (up.ok) {
        console.log(
          `  [${tag}] [OK] Accepted! quarantine=${up.json.quarantineId || "ok"} hotIngested=${up.json.hotIngested} (attempts=${up.attempts})`
        );
        accepted++;
      } else {
        console.error(`  [${tag}] [FAIL] HTTP ${up.status}: ${JSON.stringify(up.json)}`);
        if (Array.isArray(up.json?.details)) {
          for (const d of up.json.details) {
            console.error(`    - server: ${d}`);
            console.error(`      [AUTO-FIX HINT] ${hintForValidationError(String(d))}`);
          }
        }
        failed++;
      }
    } finally {
      if (mat.cleanupDir) {
        try {
          fs.rmSync(mat.cleanupDir, { recursive: true, force: true });
        } catch {
          // ignore temp cleanup error
        }
      }
    }
  }

  const workerCount = Math.min(concurrency, candidates.length);
  const workers = [];
  for (let w = 0; w < workerCount; w++) {
    workers.push((async () => {
      while (cursor < candidates.length) {
        const myIdx = cursor++;
        if (myIdx >= candidates.length) break;
        await processCandidate(candidates[myIdx]);
      }
    })());
  }
  await Promise.all(workers);

  console.log(`\n[SUMMARY] accepted=${accepted} skipped=${skipped} failed=${failed} (concurrency=${workerCount})`);
  return failed === 0 ? 0 : 1;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || (!opts.plan && !opts.verifyAndSubmit)) {
    printHelp();
    process.exit(opts.help ? 0 : 0);
  }
  let rc = 0;
  if (opts.plan) {
    rc = await runPlan(opts);
  }
  if (opts.verifyAndSubmit && rc === 0) {
    rc = await runVerifyAndSubmit(opts);
  }
  process.exit(rc);
}

main().catch((err) => {
  console.error(`[ERROR] ${err.message}`);
  console.error("[AUTO-FIX HINT] Verify Node.js 18+ is installed and run from the repository root directory.");
  process.exit(1);
});
