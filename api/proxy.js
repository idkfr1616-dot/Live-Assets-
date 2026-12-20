import fs from "fs";
import path from "path";

const SERVER_MAP = {
  ind: "INDIA",
  india: "INDIA",
  sg: "SG",
  bd: "BD",
  pk: "PK",
  id: "INDONESIA",
  indonesia: "INDONESIA",
  cis: "CIS",
  eur: "EUROPE",
  eu: "EUROPE",
  europe: "EUROPE",
  us: "US",
  na: "NORTH_AMERICA",
  north_america: "NORTH_AMERICA",
  vn: "VIETNAM",
  vietnam: "VIETNAM",
  th: "THAILAND",
  thailand: "THAILAND",
  me: "MIDDLE_EAST",
  middle_east: "MIDDLE_EAST",
  middleeast: "MIDDLE_EAST",
};

const REGION_ALIASES = {
  me: "middle_east",
  middleeast: "middle_east",
  eu: "eur",
  global: "sg",
};

function normalizeRegion(raw) {
  const clean = String(raw || "ind")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  return REGION_ALIASES[clean] || clean || "ind";
}

function readRegionJson(region) {
  const candidates = [region, REGION_ALIASES[region], "ind", "sg"].filter(Boolean);
  for (const name of candidates) {
    const filePath = path.join(process.cwd(), "api", `${name}.json`);
    if (fs.existsSync(filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
        const arr = Array.isArray(parsed.assets)
          ? parsed.assets
          : Array.isArray(parsed.items)
          ? parsed.items
          : [];
        return { ...parsed, region, assets: arr, items: arr };
      } catch (_) {}
    }
  }
  return { region, source: "static", assets: [], items: [] };
}

function classifyAsset(url) {
  const low = String(url || "").toLowerCase();
  if (low.includes("/bp") || low.includes("booyah") || low.includes("bp_")) return "Booyah Pass";
  if (low.includes("tag") || low.includes("entrance") || low.includes("tutorial")) return "Tag & Effect";
  if (low.includes("banner") || low.includes("splash")) return "Banner";
  if (low.includes("wheel") || low.includes("royale") || low.includes("gacha") || low.includes("luck")) return "Royale";
  if (low.includes("topup") || low.includes("event")) return "Event";
  return "Other";
}

function extractAssetsFromText(rawText, region) {
  const matches = rawText.match(/https?:\/\/[^\s"'<>\\]+?\.(?:png|jpe?g|webp)/gi) || [];
  const relMatches =
    rawText.match(/(?:OB\d+\/[A-Za-z0-9_-]{2,8}\/|common\/)[A-Za-z0-9_./-]+\.(?:png|jpe?g|webp)/gi) || [];

  const seen = new Set();
  const assets = [];

  for (const rawUrl of matches) {
    const clean = rawUrl.replace(/(\.(?:png|jpe?g|webp)).*$/i, "$1");
    if (seen.has(clean)) continue;
    seen.add(clean);
    const filename = clean.split("/").pop() || "asset.png";
    assets.push({
      id: filename,
      name: filename.replace(/\.(?:png|jpe?g|webp)$/i, ""),
      title: filename.replace(/\.(?:png|jpe?g|webp)$/i, ""),
      region,
      category: classifyAsset(clean),
      type: classifyAsset(clean),
      url: clean,
      image: clean,
      working: true,
    });
  }

  for (const rawRel of relMatches) {
    const cleanRel = rawRel.replace(/(\.(?:png|jpe?g|webp)).*$/i, "$1").replace(/^\/+/, "");
    const full = cleanRel.toLowerCase().startsWith("common/")
      ? `https://dl.dir.freefiremobile.com/${cleanRel}`
      : `https://dl.dir.freefiremobile.com/common/${cleanRel}`;
    if (seen.has(full)) continue;
    seen.add(full);
    const filename = full.split("/").pop() || "asset.png";
    assets.push({
      id: filename,
      name: filename.replace(/\.(?:png|jpe?g|webp)$/i, ""),
      title: filename.replace(/\.(?:png|jpe?g|webp)$/i, ""),
      region,
      category: classifyAsset(full),
      type: classifyAsset(full),
      url: full,
      image: full,
      working: true,
    });
  }

  return assets;
}

export default async function handler(req, res) {
  const region = normalizeRegion(req.query.region || req.query.server || "ind");
  const serverKey = SERVER_MAP[region] || "INDIA";
  const base = (process.env.ASSETS_API_BASE || "").trim();
  const jwtAuthUrl = (process.env.JWT_AUTH_URL || "").trim();
  const manualJwt = (process.env.ASSETS_JWT || "").trim();

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");

  // 1. Optional external JWT fetch if configured
  let token = manualJwt.replace(/^Bearer\s+/i, "");
  if (jwtAuthUrl) {
    try {
      const tr = await fetch(jwtAuthUrl, { headers: { Accept: "application/json, text/plain" } });
      if (tr.ok) {
        const txt = await tr.text();
        try {
          const j = JSON.parse(txt);
          token = (j.token || j.jwt || j.access_token || token || "").toString().replace(/^Bearer\s+/i, "");
        } catch {
          const m = txt.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
          if (m) token = m[0];
        }
      }
    } catch (_) {}
  }

  // 2. External live API if configured and not self-loop
  const selfHost = String(req.headers.host || "").toLowerCase();
  const baseIsSelf = !base || base.includes("toxicff-assets.vercel.app") || (selfHost && base.toLowerCase().includes(selfHost));
  if (!baseIsSelf) {
    const endpoints = [
      `${base.replace(/\/+$/, "")}/api/${encodeURIComponent(serverKey)}`,
      `${base.replace(/\/+$/, "")}/api/${encodeURIComponent(region)}`,
      `${base.replace(/\/+$/, "")}/api/assets?region=${encodeURIComponent(region)}`,
    ];
    for (const target of endpoints) {
      try {
        const r = await fetch(target, {
          headers: {
            Accept: "application/json, text/plain",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (r.ok) {
          const rawText = await r.text();
          try {
            const parsed = JSON.parse(rawText);
            const arr = Array.isArray(parsed.assets)
              ? parsed.assets
              : Array.isArray(parsed.items)
              ? parsed.items
              : extractAssetsFromText(rawText, region);
            return res.status(200).json({
              ...parsed,
              region,
              server: serverKey,
              source: "live-api",
              assets: arr,
              items: arr,
            });
          } catch {
            const arr = extractAssetsFromText(rawText, region);
            if (arr.length) {
              return res.status(200).json({ region, server: serverKey, source: "live-text", assets: arr, items: arr });
            }
          }
        }
      } catch (_) {}
    }
  }

  // 3. Fallback to static JSON in repo
  const fallback = readRegionJson(region);
  return res.status(200).json({
    ...fallback,
    region,
    server: serverKey,
    jwt_loaded: Boolean(token),
  });
}
