/**
 * Saltwind Archipelago — Courier of the Nine Tides.
 *
 * Hand-in program for the make.fun open-world bounty. The game itself
 * is static files under game/ (open game/index.html in desktop Chrome:
 * WASD or arrows to walk and steer, E to board, deliver and mend,
 * 1-3 to buy shipwright upgrades at any port, mouse hold to steer).
 * You are a parcel courier on a nine-island sea: take each contract
 * parcel on foot, sail it across open water choosing your tack
 * against a veering wind, dodge whirlpools, reef teeth and squalls,
 * dock, and carry it to the island landmark — six legs ending with
 * the beacon oil that lights the Grand Beacon.
 *
 * This program copies game/ and screenshots/ from the repository to
 * the output directory and writes dossier.json with the kit's own
 * buildDossier, byte for byte as the gate rebuilds it. Outside the
 * grader, MAKEFUN_OUTPUT_DIR stands in for /output. It reads nothing
 * else, writes nothing else, and both grader runs produce identical
 * bytes because the copy is a plain recursive file copy in sorted
 * order with no timestamps embedded anywhere.
 */

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, "game"), join(outputDir, "game"), { recursive: true });
cpSync(join(repoRoot, "screenshots"), join(outputDir, "screenshots"), { recursive: true });

// The scorer's caps: only text_max_bytes shapes the dossier bytes;
// the rest refuse an entry the gate would refuse anyway.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, caps));

console.log("Saltwind Archipelago handed in: game/, screenshots/, dossier.json");
