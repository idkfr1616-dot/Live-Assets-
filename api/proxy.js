import fs from "fs";
import path from "path";

const REGION_ALIASES = {
  me: "middle_east",
  middleeast: "middle_east",
  eu: "eur",
  global: "sg",
};

let cachedToken = "";
let cachedUntil = 0;

function normalizeRegion(raw) {
  const clean = String(raw || "sg")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  return REGION_ALIASES[clean] || clean || "sg";
}

function extractToken(payload) {
  if (!payload) return "";
  if (typeof payload === "string") return payload.trim();
  return (
    payload.token ||
    payload.jwt ||
    payload.access_token ||
    payload.data?.token ||
    payload.data?.jwt ||
    ""
  ).toString().trim();
}

async function getJwtToken() {
  const manualJwt = (process.env.ASSETS_JWT || "").trim();
  const authUrl = (process.env.JWT_AUTH_URL || "").trim();

  if (authUrl) {
    const now = Date.now();
    if (cachedToken && now < cachedUntil) return cachedToken;

    const method = (process.env.JWT_AUTH_METHOD || "POST").toUpperCase();
    const body = (process.env.JWT_AUTH_BODY || "").trim();
    const extraHeader = (process.env.JWT_AUTH_HEADER || "Authorization").trim();

    try {
      const r = await fetch(authUrl, {
        method,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/plain",
          ...(manualJwt ? { [extraHeader]: manualJwt } : {}),
        },
        body: method === "GET" ? undefined : body || "{}",
      });
      const raw = await r.text();
      let token = "";
      try {
        token = extractToken(JSON.parse(raw));
      } catch {
        token = extractToken(raw);
      }
      if (token) {
        cachedToken = token.replace(/^Bearer\s+/i, "");
        cachedUntil = now + 5 * 60 * 1000;
        return cachedToken;
      }
    } catch (_) {}
  }

  return manualJwt.replace(/^Bearer\s+/i, "");
}

function readRegionJson(region) {
  const candidates = [region, REGION_ALIASES[region], "sg"].filter(Boolean);
  for (const name of candidates) {
    const filePath = path.join(process.cwd(), "api", `${name}.json`);
    if (fs.existsSync(filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
        return { ...parsed, region };
      } catch (_) {}
    }
  }
  return { region, source: "static", assets: [] };
}

export default async function handler(req, res) {
  const region = normalizeRegion(req.query.region || req.query.server || "sg");
  const selfHost = String(req.headers.host || "").toLowerCase();
  const rawBase = (process.env.ASSETS_API_BASE || "").trim();
  const baseIsSelf =
    !rawBase ||
    rawBase.includes("toxicff-assets.vercel.app") ||
    (selfHost && rawBase.toLowerCase().includes(selfHost));

  const jwt = await getJwtToken();
  const headerName = (process.env.ASSETS_JWT_HEADER || "Authorization").trim();
  const useBearer = (process.env.ASSETS_JWT_BEARER || "true").toLowerCase() !== "false";

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "no-store");

  if (!baseIsSelf) {
    const pathsToTry = [
      `${rawBase.replace(/\/+$/, "")}/api/${encodeURIComponent(region)}`,
      `${rawBase.replace(/\/+$/, "")}/api/assets?region=${encodeURIComponent(region)}`,
    ];
    for (const target of pathsToTry) {
      try {
        const r = await fetch(target, {
          headers: {
            Accept: "application/json",
            ...(jwt ? { [headerName]: useBearer ? `Bearer ${jwt}` : jwt } : {}),
          },
        });
        if (r.ok) {
          const text = await r.text();
          res.status(200);
          res.setHeader("Content-Type", "application/json");
          return res.send(text);
        }
      } catch (_) {}
    }
  }

  const fallback = readRegionJson(region);
  return res.status(200).json({
    ...fallback,
    jwt_loaded: Boolean(jwt),
  });
}
