import fs from "fs";
import path from "path";

const JWT_API_BASE = process.env.JWT_API_BASE || "https://jwt-ob56.onrender.com/token";
const PAYLOAD = Buffer.from("8670E1138849B590CAE49AC903151DA2", "hex");

const SERVERS = {
  SG: {
    url: "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
    host: "clientbp.ppmainecoonghj.com",
    uid: process.env.FF_UID_SG || "8533212178",
    password: process.env.FF_PASS_SG || "1321B1B5912BA0390055F07B6ED6D74BAAE1CA4617DDF116CB92C35128FD7F4F",
    releaseVersion: "OB56",
  },
  INDIA: {
    url: "https://clientbp.freefireind.in/LoginGetAccountInfo",
    host: "clientbp.freefireind.in",
    uid: process.env.FF_UID_INDIA || "4836173449",
    password: process.env.FF_PASS_INDIA || "RAGHAV_RAGHAV_zgOGY0QG",
    releaseVersion: "OB56",
  },
  PK: {
    url: "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
    host: "clientbp.ppmainecoonghj.com",
    uid: process.env.FF_UID_PK || "8535290738",
    password: process.env.FF_PASS_PK || "DG_51A532769F53C96E",
    releaseVersion: "OB56",
  },
  BD: {
    url: "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
    host: "clientbp.ppmainecoonghj.com",
    uid: process.env.FF_UID_BD || "8535037321",
    password: process.env.FF_PASS_BD || "2167AC4912DB850AA63140D2BFBE626BCC9FABF746CC1FAC2FFC49155AD8DDFA",
    releaseVersion: "OB56",
  },
  INDONESIA: {
    url: "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
    host: "clientbp.ppmainecoonghj.com",
    uid: process.env.FF_UID_ID || "8535129049",
    password: process.env.FF_PASS_ID || "5346CAA401C3E32AF90AF827F058463A098ED2C7666173D079D7C8DF05A64653",
    releaseVersion: "OB56",
  },
  CIS: {
    url: "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
    host: "clientbp.ppmainecoonghj.com",
    uid: process.env.FF_UID_CIS || "8535099130",
    password: process.env.FF_PASS_CIS || "1EDE1E4FBDDFCB76723766F651910D0B5448EFF6E30118736651591C83329258",
    releaseVersion: "OB56",
  },
  EUROPE: {
    url: "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
    host: "clientbp.ppmainecoonghj.com",
    uid: process.env.FF_UID_EU || "8535063076",
    password: process.env.FF_PASS_EU || "c2759450138bab209a63aad7005e3d3c63833a2fe9cfc1c2ddd449de9c40a9af",
    releaseVersion: "OB56",
  },
  US: {
    url: "https://client.us.freefiremobile.com/LoginGetAccountInfo",
    host: "client.us.freefiremobile.com",
    uid: process.env.FF_UID_US || "8532761082",
    password: process.env.FF_PASS_US || "1B40253A790B4F8CB3B55A6545E1582D67854F12AD527BEDD52430B226992907",
    releaseVersion: "OB56",
  },
  NORTH_AMERICA: {
    url: "https://client.us.freefiremobile.com/LoginGetAccountInfo",
    host: "client.us.freefiremobile.com",
    uid: process.env.FF_UID_NA || "8534987855",
    password: process.env.FF_PASS_NA || "AB45F491AF3C41862952F4CF8EF279040225F151F06B41A028A061E89EB37BA3",
    releaseVersion: "OB56",
  },
  VIETNAM: {
    url: "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
    host: "clientbp.ppmainecoonghj.com",
    uid: process.env.FF_UID_VN || "8332137880",
    password: process.env.FF_PASS_VN || "36DFF0A777E2C6D52B22C61C5DD62D05617FF22171328EEEC64BC546F18D07E6",
    releaseVersion: "OB56",
  },
  THAILAND: {
    url: "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
    host: "clientbp.ppmainecoonghj.com",
    uid: process.env.FF_UID_TH || "8332089036",
    password: process.env.FF_PASS_TH || "D7ED3DCCC8CF7DED5A88EF560EB62D16D35A756BB05F6AF5649082517F8971F3",
    releaseVersion: "OB56",
  },
  MIDDLE_EAST: {
    url: "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
    host: "clientbp.ppmainecoonghj.com",
    uid: process.env.FF_UID_ME || "8332118195",
    password: process.env.FF_PASS_ME || "3895C4E296D2A825F2B86878E2248C2AD292764E7D6E210E9AE71E677E340CD1",
    releaseVersion: "OB56",
  },
};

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

const JWT_CACHE = new Map();

function normalizeRegion(raw) {
  const clean = String(raw || "sg")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  return REGION_ALIASES[clean] || clean || "sg";
}

function classifyAsset(url) {
  const low = String(url || "").toLowerCase();
  if (low.includes("_tab_") || low.includes("tab_") || low.includes("/tab") || low.includes("tabind") || low.includes("tabsg")) return "Tab";
  if (low.includes("/bp") || low.includes("booyah") || low.includes("bp_")) return "Booyah Pass";
  if (low.includes("tag") || low.includes("entrance") || low.includes("tutorial")) return "Tag & Effect";
  if (low.includes("banner") || low.includes("splash")) return "Banner";
  if (low.includes("wheel") || low.includes("royale") || low.includes("gacha") || low.includes("luck")) return "Royale";
  if (low.includes("topup") || low.includes("event")) return "Event";
  return "Other";
}

function extractTabAssetsFromText(rawText, region) {
  const regUpper = String(region || "ind").toUpperCase();
  const host = regUpper === "IND" ? "https://dl.aw.freefiremobile.com" : "https://dl.dir.freefiremobile.com";
  const matches = rawText.match(/(?:https?:\/\/[^\s"'<>\\]+?|(?:Local\/[A-Za-z0-9_-]+\/config\/|OB\d+\/[A-Za-z0-9_-]{2,8}\/|common\/)[A-Za-z0-9_./-]+)[Tt][Aa][Bb][A-Za-z0-9_./-]*\.(?:png|jpe?g|webp)/g) || [];
  const seen = new Set();
  const out = [];

  for (const raw of matches) {
    const clean = raw.replace(/(\.(?:png|jpe?g|webp)).*$/i, "$1").replace(/^\/+/, "");
    const url = /^https?:\/\//i.test(clean)
      ? clean
      : clean.toLowerCase().startsWith("common/")
      ? `https://dl.dir.freefiremobile.com/${clean}`
      : `${host}/common/${clean}`;
    if (seen.has(url)) continue;
    seen.add(url);
    const filename = url.split("/").pop() || "tab.jpg";
    out.push({
      id: filename,
      name: filename.replace(/\.(?:png|jpe?g|webp)$/i, ""),
      title: filename.replace(/\.(?:png|jpe?g|webp)$/i, ""),
      region,
      category: "Tab",
      type: "Tab",
      url,
      image: url,
      working: true,
    });
  }
  return out;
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
    const cat = classifyAsset(clean);
    assets.push({
      id: filename,
      name: filename.replace(/\.(?:png|jpe?g|webp)$/i, ""),
      title: filename.replace(/\.(?:png|jpe?g|webp)$/i, ""),
      region,
      category: cat,
      type: cat,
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
    const cat = classifyAsset(full);
    assets.push({
      id: filename,
      name: filename.replace(/\.(?:png|jpe?g|webp)$/i, ""),
      title: filename.replace(/\.(?:png|jpe?g|webp)$/i, ""),
      region,
      category: cat,
      type: cat,
      url: full,
      image: full,
      working: true,
    });
  }

  const tabAssets = extractTabAssetsFromText(rawText, region);
  const existingUrls = new Set(assets.map(a => a.url));
  for (const t of tabAssets) {
    if (!existingUrls.has(t.url)) {
      existingUrls.add(t.url);
      assets.push(t);
    }
  }
  return assets;
}

function parseJwt(rawText) {
  const clean = String(rawText || "").trim();
  try {
    const j = JSON.parse(clean);
    if (typeof j === "string" && j.length > 20) return j.replace(/^Bearer\s+/i, "").trim();
    const candidate = j.token || j.jwt || j.access_token || j.bearer_token || j.data?.token || "";
    if (candidate) return String(candidate).replace(/^Bearer\s+/i, "").trim();
  } catch (_) {}
  const m = clean.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
  return m ? m[0] : "";
}

async function getTokenForServer(serverKey, cfg, force = false) {
  const manual = (process.env.ASSETS_JWT || "").trim().replace(/^Bearer\s+/i, "");
  if (manual) return manual;

  const now = Date.now();
  const cached = JWT_CACHE.get(serverKey);
  if (!force && cached && now < cached.expiresAt) return cached.token;

  const url = `${JWT_API_BASE}?uid=${encodeURIComponent(cfg.uid)}&password=${encodeURIComponent(cfg.password)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`JWT HTTP ${res.status}`);
  const token = parseJwt(await res.text());
  if (!token) throw new Error("JWT parse failed");

  JWT_CACHE.set(serverKey, { token, expiresAt: now + 6 * 60 * 60 * 1000 });
  return token;
}

async function tryFetchServer(serverKey, region) {
  const cfg = SERVERS[serverKey];
  if (!cfg) throw new Error(`Unknown server ${serverKey}`);

  let token = await getTokenForServer(serverKey, cfg, false);
  let r = await fetch(cfg.url, {
    method: "POST",
    headers: {
      Host: cfg.host,
      "User-Agent": "UnityPlayer/2018.4.12f1 (UnityWebRequest/1.0, libcurl/8.5.0-DEV)",
      Accept: "*/*",
      "X-GA-SV": String(Math.floor(Date.now() / 1000)),
      Authorization: `Bearer ${token}`,
      "X-GA": "v1 1",
      ReleaseVersion: cfg.releaseVersion,
      "Content-Type": "application/x-www-form-urlencoded",
      "X-Unity-Version": "2018.4.12f1",
    },
    body: PAYLOAD,
    signal: AbortSignal.timeout(15000),
  });

  if (r.status === 401 || r.status === 403) {
    token = await getTokenForServer(serverKey, cfg, true);
    r = await fetch(cfg.url, {
      method: "POST",
      headers: {
        Host: cfg.host,
        "User-Agent": "UnityPlayer/2018.4.12f1 (UnityWebRequest/1.0, libcurl/8.5.0-DEV)",
        Accept: "*/*",
        "X-GA-SV": String(Math.floor(Date.now() / 1000)),
        Authorization: `Bearer ${token}`,
        "X-GA": "v1 1",
        ReleaseVersion: cfg.releaseVersion,
        "Content-Type": "application/x-www-form-urlencoded",
        "X-Unity-Version": "2018.4.12f1",
      },
      body: PAYLOAD,
      signal: AbortSignal.timeout(15000),
    });
  }

  if (!r.ok) throw new Error(`Login HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  const assets = extractAssetsFromText(buf.toString("latin1"), region);
  if (!assets.length) throw new Error("No assets in response");
  return assets;
}

function readRegionJson(region) {
  const candidates = [region, REGION_ALIASES[region], "sg", "ind"].filter(Boolean);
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

export default async function handler(req, res) {
  const rawRegion = req.query.region || req.query.server;
  const region = normalizeRegion(rawRegion || "sg");
  const requestedServer = SERVER_MAP[region] || "SG";

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");

  const order = [requestedServer, "SG", ...Object.keys(SERVERS)].filter(
    (v, i, arr) => arr.indexOf(v) === i
  );

  let lastError = "";
  for (const serverKey of order) {
    try {
      const assets = await tryFetchServer(serverKey, region);
      return res.status(200).json({
        region,
        server: serverKey,
        source: "live-game",
        jwt_loaded: true,
        total_assets: assets.length,
        assets,
        items: assets,
      });
    } catch (err) {
      lastError = `${serverKey}: ${String(err?.message || err)}`;
    }
  }

  const fallback = readRegionJson(region);
  return res.status(200).json({
    ...fallback,
    region,
    server: requestedServer,
    source: "static-fallback",
    jwt_loaded: false,
    live_error: lastError,
  });
}
