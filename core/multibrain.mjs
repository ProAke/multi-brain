// core/multibrain.mjs — multi-brain registry: auto-discovers brains/* packs
// Drop a new folder brains/<id>/ with brain.config.mjs + vault/ and it is live.

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadBundle } from "./vault.mjs";

export async function loadAllBrains(brainsDir) {
  const brains = new Map();
  if (!fs.existsSync(brainsDir)) return brains;
  for (const entry of fs.readdirSync(brainsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const packDir = path.join(brainsDir, entry.name);
    const cfgPath = path.join(packDir, "brain.config.mjs");
    const vaultDir = path.join(packDir, "vault");
    if (!fs.existsSync(cfgPath) || !fs.existsSync(vaultDir)) continue;
    const { default: config } = await import(pathToFileURL(cfgPath).href);
    const bundle = loadBundle(vaultDir);
    brains.set(config.id ?? entry.name, { config: { id: config.id ?? entry.name, ...config }, bundle, packDir });
  }
  return brains;
}
