const fs = require("fs");
const path = require("path");
const https = require("https");

const REGION_FILES = {
  INDIA: "india.json",
  SG: "sg.json",
  BD: "bd.json",
  PK: "pk.json",
  ID: "indonesia.json",
  INDONESIA: "indonesia.json",
  CIS: "cis.json",
  EUR: "europe.json",
  EUROPE: "europe.json",
  US: "us.json",
  NA: "north_america.json",
  NORTH_AMERICA: "north_america.json",
  VN: "vietnam.json",
  VIETNAM: "vietnam.json",
  TH: "thailand.json",
  THAILAND: "thailand.json",
  ME: "middle_east.json",
  MIDDLE_EAST: "middle_east.json",
};

const RAW_BASE = "https://raw.githubusercontent.com/idkfr1616-dot/Live-Assets-/main/api/";

function isTabAsset(item) {
  if (!item || typeof item !== "object") return false;
  const hay = `${item.name || ""} ${item.filename || ""} ${item.url || ""} ${item.category || ""}`.toLowerCase();
  return item.category === "Tab" || /(?:^|[_/-])tab(?:[_.-]|$)/.test(hay);
}

function findRegionFile(fileName) {
  const candidates = [
    path.join(__dirname, fileName),
    path.join(process.cwd(), "api", fileName),
    path.resolve(__dirname, "..", "api", fileName),
    path.join("/var/task/api", fileName),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p;
    } catch (_) {}
  }
  return null;
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (resp) => {
        if (resp.statusCode !== 200) {
          resp.resume();
          return reject(new Error(`HTTP ${resp.statusCode}`));
        }
        let raw = "";
        resp.setEncoding("utf8");
        resp.on("data", (chunk) => (raw += chunk));
        resp.on("end", () => {
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
            reject(e);
          }
        });
      })
      .on("error", reject);
  });
}

module.exports = async function handler(req, res) {
  try {
    const rawRegion = String((req && req.query && req.query.region) || "sg").toUpperCase();
    const fileName = REGION_FILES[rawRegion];
    if (!fileName) {
      return res.status(400).json({ status: "error", message: "Unsupported region" });
    }

    let parsed = null;
    const filePath = findRegionFile(fileName);
    if (filePath) {
      parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    } else {
      parsed = await fetchJson(RAW_BASE + fileName);
    }

    const list = Array.isArray(parsed && parsed.assets) ? parsed.assets : [];
    const tabAssets = list.filter(isTabAsset);

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=120");
    return res.status(200).json({
      status: (parsed && parsed.status) || "success",
      server: rawRegion,
      total_tab_assets: tabAssets.length,
      assets: tabAssets,
    });
  } catch (err) {
    return res.status(500).json({
      status: "error",
      message: err && err.message ? err.message : "Proxy error",
    });
  }
};
