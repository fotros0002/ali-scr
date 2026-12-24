#!/usr/bin/env node
/**
 * Cross-platform discovery of a working Python interpreter.
 *
 * Windows does not always ship `python3` (it may be a Microsoft Store app-exec
 * alias that prints "Python was not found" and exits non-zero). This helper
 * tries the common candidates in order and returns the first one that actually
 * runs Python, so callers can tell "interpreter missing" apart from "interpreter
 * ran but the command failed".
 *
 * Returns { cmd, prefix } where prefix is an array of leading arguments
 * (e.g. ["-3"] for the Windows `py` launcher), or null when none works.
 */
import { spawnSync } from "node:child_process";

const CANDIDATES = [
  { cmd: "python3", prefix: [] },
  { cmd: "python", prefix: [] },
  { cmd: "py", prefix: ["-3"] },
];

export function findPython() {
  for (const candidate of CANDIDATES) {
    let result;
    try {
      result = spawnSync(candidate.cmd, [...candidate.prefix, "-c", "import sys; print(sys.version_info.major)"], {
        encoding: "utf8",
        timeout: 10000,
      });
    } catch {
      continue;
    }
    if (result.error) continue; // ENOENT / spawn failure
    if (result.status !== 0) continue;
    const out = (result.stdout || "").trim();
    if (!/^\d+$/.test(out)) continue;
    return candidate;
  }
  return null;
}

export function runPython(args, options = {}) {
  const py = findPython();
  if (!py) return { found: false, result: null };
  const result = spawnSync(py.cmd, [...py.prefix, ...args], { encoding: "utf8", ...options });
  return { found: true, py, result };
}
