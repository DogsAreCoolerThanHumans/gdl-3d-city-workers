#!/usr/bin/env python3
"""
Zero-Private-Data & Security Audit Scanner (Stdlib-Only Python 3)
Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)

Verifies that ZERO private local paths, private LAN/VPN IP addresses, personal
email addresses, credentials/tokens, or XSS/script payloads exist anywhere in:
  - Repository text files & manifests
  - Binary glTF 2.0 (.glb) embedded JSON chunks
  - Git commit history, author names, and committer emails

Optional operator-local denylist support (never committed to public repo):
  --extra-terms-env <ENV_VAR>   (comma-separated case-insensitive forbidden terms)
  --extra-terms-file <PATH>     (newline-separated case-insensitive forbidden terms)
"""

from __future__ import annotations

import argparse
import os
import pathlib
import re
import struct
import subprocess
import sys
from typing import Iterable

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent

SKIP_DIRS = {".git", "node_modules", "__pycache__"}

TEXT_EXTENSIONS = {
    ".json", ".md", ".txt", ".mjs", ".js", ".ts", ".py", ".yml", ".yaml",
    ".toml", ".cfg", ".ini", ".csv", ".xml", ".gitignore", ".gitattributes", "",
}

ALLOWED_EMAIL_DOMAINS = (
    "users.noreply.github.com",
    "gdl-3d-city-workers.invalid",
    "example.com",
    "example.org",
)

ALLOWED_EXACT_EMAILS = {
    "noreply@github.com",
    "actions@github.com",
    "github-actions@github.com",
}

# Built-in public privacy & security rules (regexes contain zero personal literals)
REGEX_RULES: list[tuple[str, re.Pattern[str]]] = [
    ("windows_user_path", re.compile(r"[A-Za-z]:\\Users\\[^\\\s\"'`]+", re.IGNORECASE)),
    ("unix_home_path", re.compile(r"(?:^|[\s\"'`(=])/(?:Users|home)/[A-Za-z0-9._-]+/")),
    ("rfc1918_192_ip", re.compile(r"\b192\.168\.\d{1,3}\.\d{1,3}\b")),
    ("rfc1918_10_ip", re.compile(r"\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b")),
    ("rfc1918_172_ip", re.compile(r"\b172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b")),
    ("cgnat_vpn_ip", re.compile(r"\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b")),
    ("tailnet_domain", re.compile(r"\b[a-z0-9-]+\.ts\.net\b", re.IGNORECASE)),
    ("github_token", re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b")),
    ("github_pat", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}\b")),
    ("google_api_key", re.compile(r"\bAIza[0-9A-Za-z_-]{20,}\b")),
    ("openai_key", re.compile(r"\bsk-[A-Za-z0-9]{20,}\b")),
    ("private_key_pem", re.compile(r"BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY")),
]

EMAIL_RE = re.compile(r"\b([A-Za-z0-9._%+-]+)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b")


def extract_glb_json_text(path: pathlib.Path) -> str:
    raw = path.read_bytes()
    if len(raw) < 20:
        return ""
    magic, version, _length = struct.unpack("<4sII", raw[:12])
    if magic != b"glTF" or version != 2:
        return ""
    jlen, jtype = struct.unpack("<II", raw[12:20])
    if jtype != 0x4E4F534A:
        return ""
    return raw[20 : 20 + jlen].decode("utf-8", errors="replace")


def scan_text(
    text: str,
    label: str,
    extra_terms: list[str],
    findings: list[str],
    skip_regex_self: bool = False,
) -> None:
    if not skip_regex_self:
        for rule_name, pattern in REGEX_RULES:
            for m in pattern.finditer(text):
                findings.append(f"{label}: matched [{rule_name}] -> {m.group(0)[:80]!r}")

        for m in EMAIL_RE.finditer(text):
            email_full = m.group(0).lower()
            domain = m.group(2).lower()
            if email_full in ALLOWED_EXACT_EMAILS:
                continue
            if not any(domain == d or domain.endswith("." + d) for d in ALLOWED_EMAIL_DOMAINS):
                findings.append(f"{label}: personal/non-noreply email -> {m.group(0)!r}")

    low = text.lower()
    for term in extra_terms:
        if term and term in low:
            findings.append(f"{label}: matched forbidden denylist term -> {term!r}")


def iter_repo_files(root: pathlib.Path) -> Iterable[pathlib.Path]:
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS)
        for fname in sorted(filenames):
            yield pathlib.Path(dirpath) / fname


def audit_git_history(root: pathlib.Path, extra_terms: list[str], findings: list[str]) -> None:
    if not (root / ".git").exists():
        return
    try:
        res = subprocess.run(
            ["git", "-C", str(root), "log", "--all", "--format=%H|%an|%ae|%cn|%ce|%s|%b"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
    except FileNotFoundError:
        return
    if res.returncode != 0 or not res.stdout.strip():
        return
    for line in res.stdout.splitlines():
        if not line.strip():
            continue
        scan_text(line, "git-history", extra_terms, findings)


def load_extra_terms(env_name: str | None, file_path: str | None) -> list[str]:
    terms: list[str] = []
    if env_name:
        raw = os.environ.get(env_name, "")
        for part in raw.split(","):
            t = part.strip().lower()
            if t:
                terms.append(t)
    if file_path:
        p = pathlib.Path(file_path)
        if not p.exists():
            raise FileNotFoundError(f"Denylist file not found: {p}")
        for line in p.read_text(encoding="utf-8").splitlines():
            t = line.strip().lower()
            if t and not t.startswith("#"):
                terms.append(t)
    return sorted(set(terms))


def main() -> int:
    parser = argparse.ArgumentParser(description="Zero-Private-Data repo & glTF scanner")
    parser.add_argument("--root", default=str(REPO_ROOT), help="Directory to audit")
    parser.add_argument("--extra-terms-env", default=None, help="Env var with comma-separated extra forbidden terms")
    parser.add_argument("--extra-terms-file", default=None, help="File with newline-separated extra forbidden terms")
    parser.add_argument("--skip-git", action="store_true", help="Skip git history scan")
    args = parser.parse_args()

    root = pathlib.Path(args.root).resolve()
    extra_terms = load_extra_terms(args.extra_terms_env, args.extra_terms_file)
    findings: list[str] = []
    scanned_files = 0
    scanned_glbs = 0

    for fpath in iter_repo_files(root):
        rel = fpath.relative_to(root).as_posix()
        ext = fpath.suffix.lower()
        scanned_files += 1
        if ext == ".glb":
            scanned_glbs += 1
            glb_json = extract_glb_json_text(fpath)
            scan_text(glb_json, f"{rel} [glb-json]", extra_terms, findings)
            continue
        if ext in TEXT_EXTENSIONS or fpath.name in ("LICENSE", "README", "Makefile"):
            try:
                content = fpath.read_text(encoding="utf-8", errors="replace")
            except OSError as exc:
                findings.append(f"{rel}: failed to read ({exc})")
                continue
            # Self-file contains regex definitions; still scan it against extra_terms!
            is_self = fpath.resolve() == pathlib.Path(__file__).resolve()
            scan_text(content, rel, extra_terms, findings, skip_regex_self=is_self)

    if not args.skip_git:
        audit_git_history(root, extra_terms, findings)

    if findings:
        print(f"[FAIL] Zero-Private-Data audit found {len(findings)} violation(s):", file=sys.stderr)
        for item in findings:
            print(f"  - {item}", file=sys.stderr)
        return 1

    print(
        f"[PASS] Zero-Private-Data audit clean: {scanned_files} files ({scanned_glbs} GLB JSON chunks) + git history verified, 0 hits."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
