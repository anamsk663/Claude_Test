/**
 * Compares each <img> alt text in index.html with Pixabay's tags in
 * images/credits.json, and flags alt words that the tags don't back up.
 * It's a heuristic, so look at any flagged image yourself before changing the alt.
 *
 * Usage:  npm run check-alts
 */

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const creditsPath = path.join(ROOT, "images", "credits.json");

if (!existsSync(creditsPath)) {
  console.error("✖ images/credits.json not found. Run  npm run fetch-images  first.");
  process.exitCode = 1;
} else {
  const html = readFileSync(path.join(ROOT, "index.html"), "utf8");
  const credits = JSON.parse(readFileSync(creditsPath, "utf8"));

  // Words that describe the subject: skip filler and mood words that tags never cover
  const STOP = new Set(("a an the in on of with and by next to beside into its it is " +
    "softly warmly carefully fresh soft warm small several dimly lit cozy evening " +
    "space scented candle candles").split(" "));

  // Tag words that also count as evidence for an alt word
  const SYNONYMS = {
    glowing: ["light", "flame", "candlelight", "glow", "burning"],
    lighting: ["light", "flame", "candlelight", "glow"],
    room: ["interior", "home", "living"],
    living: ["interior", "home", "room"],
    pouring: ["wax", "making", "handmade", "diy"],
    melted: ["wax", "melt", "paraffin"],
    hands: ["hand"],
    workshop: ["handmade", "making", "craft", "diy"],
    jar: ["glass", "jar"],
    seashells: ["shell", "seashell", "beach", "sea"],
    petals: ["petal", "rose", "flower"],
  };

  // An alt word is backed by a tag if they share a stem ("wooden" ~ "wood",
  // "jars" ~ "jar") or the tag is a listed synonym
  const supports = (word, tagWords) =>
    tagWords.some((t) => {
      const short = word.length < t.length ? word : t;
      const long = word.length < t.length ? t : word;
      return (short.length >= 3 && long.startsWith(short)) || (SYNONYMS[word] || []).includes(t);
    });

  // Map each image src to its alt text
  const alts = {};
  for (const m of html.matchAll(/<img\b[^>]*?\bsrc="([^"]+)"[^>]*?\balt="([^"]*)"/gs)) alts[m[1]] = m[2];

  let flagged = 0;
  for (const c of credits) {
    const alt = alts[c.file];
    if (alt === undefined) continue;
    const tagWords = String(c.tags).toLowerCase().split(/[\s,]+/).filter(Boolean);
    const words = alt.toLowerCase().replace(/[^a-z\s-]/g, " ").split(/[\s-]+/).filter((w) => w && !STOP.has(w));
    const missing = words.filter((w) => !supports(w, tagWords));

    // Pixabay usually gives only ~3 tags, so unmatched details are normal.
    // Only "no subject word matches at all" means the alt is likely wrong.
    // An alt that promises a candle needs a candle tag (e.g. a plain lavender-field photo is wrong)
    const noCandle = /candle/i.test(alt) && !tagWords.some((t) => t.startsWith("candle"));
    if (noCandle) missing.unshift("candle (no candle tag at all)");

    const status = noCandle || missing.length === words.length ? "wrong" : missing.length === 0 ? "ok" : "partial";
    if (status === "wrong") flagged++;

    const icon = { ok: "✔", partial: "~", wrong: "⚠ LIKELY WRONG" }[status];
    console.log(`\n${icon}  ${c.file}`);
    console.log(`  alt:  ${alt}`);
    console.log(`  tags: ${c.tags}`);
    if (status !== "ok") console.log(`  not in tags: ${missing.join(", ")}  (look at: ${c.page_url})`);
  }
  console.log(`\n${flagged} of ${credits.length} alt texts look wrong (⚠). "~" means some details aren't in the tags, so glance at the photo.`);
}
