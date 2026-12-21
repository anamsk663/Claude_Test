/**
 * Ember & Wick: one-time image fetcher (Pixabay)
 * ----------------------------------------------
 * Searches Pixabay for candle photos, downloads them, then crops and compresses
 * them to WebP in /images at the exact sizes used in index.html. It also writes
 * images/credits.json (username, Pixabay page URL, tags), which the footer reads.
 *
 * The API key is read ONLY from .env (PIXABAY_API_KEY). Pixabay requires the key
 * in the request URL, so every error message is scrubbed of it before printing.
 * The live website never contacts Pixabay: it only serves the local files.
 *
 * Usage:  npm install   then   npm run fetch-images
 * Requires Node.js 20.12+ (for process.loadEnvFile).
 */

import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "images");
const MAX_DOWNLOAD_BYTES = 40 * 1024 * 1024; // refuse anything bigger than 40 MB
const TIMEOUT_MS = 30_000;
const ALLOWED_IMAGE_HOSTS = new Set(["pixabay.com", "cdn.pixabay.com"]);

/*
 * What to fetch. width/height are the final pixel size and must match the
 * width/height attributes in index.html. `prefer` lists tag words that a good
 * match should have: hits with all of them win, then any hit tagged "candle".
 */
const IMAGES = [
  { file: "hero.webp",            q: "candles dark",       orientation: "horizontal", width: 1920, height: 1080, quality: 72, prefer: ["candle"] },
  { file: "vanilla-bean.webp",    q: "vanilla candle",     orientation: "horizontal", width: 800,  height: 600,  prefer: ["candle", "vanilla"] },
  { file: "lavender-dreams.webp", q: "lavender candle",    orientation: "horizontal", width: 800,  height: 600,  prefer: ["candle", "lavender"] },
  { file: "sandalwood.webp",      q: "candle wood",        orientation: "horizontal", width: 800,  height: 600,  prefer: ["candle", "wood"] },
  { file: "cinnamon-spice.webp",  q: "cinnamon candle",    orientation: "horizontal", width: 800,  height: 600,  prefer: ["candle", "cinnamon"] },
  { file: "ocean-breeze.webp",    q: "candle shells",      orientation: "horizontal", width: 800,  height: 600,  prefer: ["candle", "shell"] },
  { file: "rose-garden.webp",     q: "rose candle",        orientation: "horizontal", width: 800,  height: 600,  prefer: ["candle", "rose"] },
  { file: "workshop.webp",        q: "candle making wax",  orientation: "vertical",   width: 800,  height: 1000, prefer: ["wax"] },
  { file: "ambience.webp",        q: "cozy candles home",  orientation: "horizontal", width: 640,  height: 480,  prefer: ["candle"] },
];

/* ---------- Errors: friendly messages, never containing the key ---------- */
class FriendlyError extends Error {}
const fail = (message) => { throw new FriendlyError(message); };

let apiKeyForScrubbing = "";
const scrub = (text) =>
  apiKeyForScrubbing ? String(text).split(apiKeyForScrubbing).join("***") : String(text);

/* ---------- Load the API key from .env ---------- */
function loadApiKey() {
  const envPath = path.join(ROOT, ".env");
  if (!existsSync(envPath)) {
    fail("No .env file found. Copy .env.example to .env and add your PIXABAY_API_KEY.");
  }
  process.loadEnvFile(envPath);
  const key = (process.env.PIXABAY_API_KEY || "").trim();
  if (!key || key === "your_pixabay_api_key_here") {
    fail("PIXABAY_API_KEY is missing or still the placeholder value in .env.");
  }
  apiKeyForScrubbing = key;
  return key;
}

/* ---------- Search Pixabay ---------- */
async function searchPixabay(apiKey, { q, orientation, width, height }) {
  const url = new URL("https://pixabay.com/api/");
  url.search = new URLSearchParams({
    key: apiKey,
    q,
    image_type: "photo",
    safesearch: "true",
    orientation,
    min_width: String(width),
    min_height: String(height),
    per_page: "30",
  }).toString();

  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });

  // Pixabay answers a bad or missing key with HTTP 400 ("[ERROR 400] "key" is wrong or missing")
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    const body = scrub(await res.text()).slice(0, 200);
    if (/key/i.test(body)) fail("Pixabay rejected the API key. Check PIXABAY_API_KEY in .env.");
    fail(`Pixabay rejected the search "${q}" (HTTP ${res.status}): ${body}`);
  }
  if (res.status === 429) {
    const reset = res.headers.get("x-ratelimit-reset");
    fail(`Pixabay rate limit reached. Try again in ${reset ? `${reset} seconds` : "a minute"}.`);
  }
  if (!res.ok) fail(`Pixabay search "${q}" failed with HTTP ${res.status}.`);

  const data = await res.json();
  return Array.isArray(data.hits) ? data.hits : [];
}

/* Pick the best hit we haven't used yet, by how well its tags match */
function pickHit(hits, usedIds, prefer) {
  const fresh = hits.filter((h) => !usedIds.has(h.id) && (h.largeImageURL || h.webformatURL));
  const tagsOf = (h) => String(h.tags || "").toLowerCase();
  return (
    fresh.find((h) => prefer.every((w) => tagsOf(h).includes(w))) ||
    fresh.find((h) => tagsOf(h).includes("candle")) ||
    fresh[0]
  );
}

/* ---------- Download an image (only from Pixabay's image hosts) ---------- */
async function download(src) {
  const url = new URL(src);
  if (url.protocol !== "https:" || !ALLOWED_IMAGE_HOSTS.has(url.hostname)) {
    fail(`Refusing to download from unexpected host: ${url.hostname}`);
  }

  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) fail(`Image download failed with HTTP ${res.status}.`);

  const type = res.headers.get("content-type") || "";
  if (!type.startsWith("image/")) fail(`Unexpected content type: ${type}`);

  const length = Number(res.headers.get("content-length") || 0);
  if (length > MAX_DOWNLOAD_BYTES) fail("Image is too large.");

  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > MAX_DOWNLOAD_BYTES) fail("Image is too large.");
  return buffer;
}

/* ---------- Main ---------- */
async function main() {
  const apiKey = loadApiKey();
  await mkdir(OUT_DIR, { recursive: true });

  const usedIds = new Set(); // never use the same photo twice
  const credits = [];

  for (const item of IMAGES) {
    process.stdout.write(`• ${item.file.padEnd(22)} searching "${item.q}"… `);

    const hit = pickHit(await searchPixabay(apiKey, item), usedIds, item.prefer);
    if (!hit) {
      console.log("no results, skipped");
      continue;
    }
    usedIds.add(hit.id);

    // Standard API access gives up to 1280px (largeImageURL). fullHDURL (1920px)
    // is only returned to accounts approved for full API access.
    const src = hit.fullHDURL || hit.largeImageURL || hit.webformatURL;
    const raw = await download(src);

    const meta = await sharp(raw).metadata();
    const upscaled = (meta.width ?? 0) < item.width || (meta.height ?? 0) < item.height;

    // Crop to the exact size, strip metadata, compress to WebP
    const info = await sharp(raw)
      .rotate() // respect EXIF orientation
      .resize(item.width, item.height, { fit: "cover", position: sharp.strategy.attention })
      .webp({ quality: item.quality ?? 78, effort: 6 })
      .toFile(path.join(OUT_DIR, item.file));

    credits.push({
      file: `images/${item.file}`,
      user: hit.user,
      user_url: `https://pixabay.com/users/${encodeURIComponent(hit.user)}-${hit.user_id}/`,
      page_url: hit.pageURL,
      tags: hit.tags,
      width: item.width,
      height: item.height,
    });

    console.log(
      `done (${Math.round(info.size / 1024)} KB) by ${hit.user}` +
      (upscaled ? `  ⚠ source was ${meta.width}×${meta.height}, upscaled` : "")
    );
  }

  await writeFile(path.join(OUT_DIR, "credits.json"), JSON.stringify(credits, null, 2) + "\n");
  console.log(`\n✔ Saved ${credits.length} images and images/credits.json`);
  console.log("  Next: run  npm run check-alts  to compare the alt text with Pixabay's tags.");
}

main().catch((err) => {
  const message = err instanceof FriendlyError ? err.message : `Unexpected error: ${err.message}`;
  console.error(`\n✖ ${scrub(message)}\n`);
  process.exitCode = 1;
});
