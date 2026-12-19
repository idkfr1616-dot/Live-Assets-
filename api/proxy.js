export default async function handler(req, res) {
  const { region = "sg", path = "" } = req.query;
  const base = process.env.ASSETS_API_BASE || "https://toxic-host-wp5fu8.onrender.com";
  const jwt = process.env.ASSETS_JWT || "";

  const cleanPath = String(path).replace(/^\/+/, "");
  const target = cleanPath
    ? `${base.replace(/\/+$/, "")}/${cleanPath}`
    : `${base.replace(/\/+$/, "")}/api/${encodeURIComponent(String(region).toLowerCase())}`;

  try {
    const r = await fetch(target, {
      headers: {
        ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
        "Accept": "application/json",
      },
    });
    const text = await r.text();
    res.status(r.status);
    res.setHeader("Content-Type", r.headers.get("content-type") || "application/json");
    return res.send(text);
  } catch (err) {
    return res.status(502).json({ error: "JWT proxy failed", detail: String(err) });
  }
}
