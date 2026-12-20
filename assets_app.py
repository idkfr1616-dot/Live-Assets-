import base64
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from urllib.parse import parse_qs, urlparse

import requests

JWT_API_BASE = "https://jwt-ob56.onrender.com/token"
REFRESH_INTERVAL_SEC = 7 * 3600
ASSETS_CACHE_TTL = 600
START_PORT = 8090

IST = timezone(timedelta(hours=5, minutes=30))

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CACHE_DIR = os.path.join(BASE_DIR, "cache")
os.makedirs(CACHE_DIR, exist_ok=True)

PAYLOAD = bytes.fromhex(
    "86 70 E1 13 88 49 B5 90 CA E4 9A C9 03 15 1D A2"
)

SERVERS = {
    "INDIA": {
        "url": "https://clientbp.freefireind.in/LoginGetAccountInfo",
        "host": "clientbp.freefireind.in",
        "x_ga_sv": "1797708565",
        "uid": "4836173528",
        "password": "RAGHAV_RAGHAV_DE8nxZQT",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
    "PK": {
        "url": "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
        "host": "clientbp.ppmainecoonghj.com",
        "x_ga_sv": "1797708565",
        "uid": "8535290738",
        "password": "DG_51A532769F53C96E",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
    "BD": {
        "url": "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
        "host": "clientbp.ppmainecoonghj.com",
        "x_ga_sv": "1797708565",
        "uid": "8535037321",
        "password": "2167AC4912DB850AA63140D2BFBE626BCC9FABF746CC1FAC2FFC49155AD8DDFA",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
    "INDONESIA": {
        "url": "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
        "host": "clientbp.ppmainecoonghj.com",
        "x_ga_sv": "1797708565",
        "uid": "8535129049",
        "password": "5346CAA401C3E32AF90AF827F058463A098ED2C7666173D079D7C8DF05A64653",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
    "CIS": {
        "url": "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
        "host": "clientbp.ppmainecoonghj.com",
        "x_ga_sv": "1797708565",
        "uid": "8535099130",
        "password": "1EDE1E4FBDDFCB76723766F651910D0B5448EFF6E30118736651591C83329258",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
    "EUROPE": {
        "url": "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
        "host": "clientbp.ppmainecoonghj.com",
        "x_ga_sv": "1797708565",
        "uid": "8535063076",
        "password": "c2759450138bab209a63aad7005e3d3c63833a2fe9cfc1c2ddd449de9c40a9af",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
    "US": {
        "url": "https://client.us.freefiremobile.com/LoginGetAccountInfo",
        "host": "client.us.freefiremobile.com",
        "x_ga_sv": "1797708565",
        "uid": "8532761082",
        "password": "1B40253A790B4F8CB3B55A6545E1582D67854F12AD527BEDD52430B226992907",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
    "NORTH_AMERICA": {
        "url": "https://client.us.freefiremobile.com/LoginGetAccountInfo",
        "host": "client.us.freefiremobile.com",
        "x_ga_sv": "1797708565",
        "uid": "8534987855",
        "password": "AB45F491AF3C41862952F4CF8EF279040225F151F06B41A028A061E89EB37BA3",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
    "SG": {
        "url": "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
        "host": "clientbp.ppmainecoonghj.com",
        "x_ga_sv": "1797708565",
        "uid": "8533212178",
        "password": "1321B1B5912BA0390055F07B6ED6D74BAAE1CA4617DDF116CB92C35128FD7F4F",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
    "VIETNAM": {
        "url": "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
        "host": "clientbp.ppmainecoonghj.com",
        "x_ga_sv": "1797708565",
        "uid": "8332137880",
        "password": "36DFF0A777E2C6D52B22C61C5DD62D05617FF22171328EEEC64BC546F18D07E6",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
    "THAILAND": {
        "url": "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
        "host": "clientbp.ppmainecoonghj.com",
        "x_ga_sv": "1797708565",
        "uid": "8332089036",
        "password": "D7ED3DCCC8CF7DED5A88EF560EB62D16D35A756BB05F6AF5649082517F8971F3",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
    "MIDDLE_EAST": {
        "url": "https://clientbp.ppmainecoonghj.com/LoginGetAccountInfo",
        "host": "clientbp.ppmainecoonghj.com",
        "x_ga_sv": "1797708565",
        "uid": "8332118195",
        "password": "3895C4E296D2A825F2B86878E2248C2AD292764E7D6E210E9AE71E677E340CD1",
        "release_version": "OB56",
        "payload": PAYLOAD,
    },
}

CDN_BASE = "https://dl.aw.freefiremobile.com/common/"
IMG_EXT_CUT_RE = re.compile(r"(\.(?:png|jpe?g|webp)).*$", re.IGNORECASE)
LANG_SUFFIX_RE = re.compile(r"([_-])(en|hi)(\.(?:png|jpe?g|webp))$", re.IGNORECASE)

RESPONSE_CACHE = {}
CACHE_LOCK = threading.Lock()
HTTP_SESSION = requests.Session()


def build_headers(cfg, token):
    return {
        "Host": cfg["host"],
        "User-Agent": "UnityPlayer/2018.4.12f1 (UnityWebRequest/1.0, libcurl/8.5.0-DEV)",
        "Accept": "*/*",
        "Accept-Encoding": "deflate, gzip",
        "X-GA-SV": str(cfg.get("x_ga_sv") or int(time.time())),
        "Authorization": f"Bearer {token}",
        "X-GA": "v1 1",
        "ReleaseVersion": cfg.get("release_version", "OB56"),
        "Content-Type": "application/x-www-form-urlencoded",
        "X-Unity-Version": "2018.4.12f1",
    }


def decode_jwt_exp(token):
    try:
        parts = token.split(".")
        if len(parts) < 2:
            return None
        payload_b64 = parts[1] + "=" * (-len(parts[1]) % 4)
        payload = json.loads(
            base64.urlsafe_b64decode(payload_b64).decode("utf-8", errors="ignore")
        )
        exp = payload.get("exp")
        return int(exp) if exp is not None else None
    except Exception:
        return None


def parse_token_from_response(resp):
    text = resp.text.strip()
    try:
        data = resp.json()
        if isinstance(data, str) and len(data) > 20:
            return data.replace("Bearer ", "").strip()
        if isinstance(data, dict):
            for key in ("token", "jwt", "access_token", "bearer_token", "data"):
                val = data.get(key)
                if isinstance(val, str) and len(val) > 20:
                    return val.replace("Bearer ", "").strip()
    except Exception:
        pass

    match = re.search(r"eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+", text)
    return match.group(0) if match else None


def fetch_fresh_jwt(server_name, cfg, cache_path):
    resp = HTTP_SESSION.get(
        JWT_API_BASE,
        params={"uid": cfg["uid"], "password": cfg["password"]},
        timeout=60,
    )
    resp.raise_for_status()
    token = parse_token_from_response(resp)
    if not token:
        raise RuntimeError(f"[{server_name}] JWT token parse nahi ho paya.")

    now = int(time.time())
    exp = decode_jwt_exp(token)
    cache_data = {
        "token": token,
        "fetched_at": now,
        "expires_at": exp if exp else now + REFRESH_INTERVAL_SEC,
    }
    with open(cache_path, "w", encoding="utf-8") as file:
        json.dump(cache_data, file, indent=2)
    return token


def get_jwt_token(server_name, cfg, force_refresh=False):
    cache_path = os.path.join(CACHE_DIR, f"jwt_{server_name.lower()}.json")
    now = int(time.time())
    if not force_refresh and os.path.exists(cache_path):
        try:
            with open(cache_path, "r", encoding="utf-8") as file:
                cache = json.load(file)
            token = cache.get("token", "")
            fetched_at = int(cache.get("fetched_at", 0))
            expires_at = int(cache.get("expires_at", 0))
            if token and (now - fetched_at) < REFRESH_INTERVAL_SEC and (expires_at == 0 or now < expires_at - 60):
                return token
        except Exception:
            pass
    return fetch_fresh_jwt(server_name, cfg, cache_path)


def strip_after_img_ext(text_or_url):
    return IMG_EXT_CUT_RE.sub(r"\1", text_or_url.strip())


def read_varint(buf, pos):
    val = 0
    shift = 0
    n = len(buf)
    while pos < n:
        b = buf[pos]
        pos += 1
        val |= (b & 0x7F) << shift
        if not (b & 0x80):
            return val, pos
        shift += 7
        if shift > 63:
            break
    return None, pos


def format_ist(ts):
    if not ts:
        return None
    return datetime.fromtimestamp(ts, tz=IST).strftime("%d %b %Y, %I:%M %p IST")


def scan_timestamps_after(raw_bytes, url_end):
    """Asset URL ke turant baad wale Protobuf varints (Field 6=0x30 Start, Field 7=0x38 End) padhta hai."""
    start_ts = None
    end_ts = None
    scan_pos = url_end
    scan_limit = min(len(raw_bytes), url_end + 80)

    while scan_pos < scan_limit:
        tag, next_pos = read_varint(raw_bytes, scan_pos)
        if tag is None:
            break
        field_num = tag >> 3
        wire_type = tag & 0x07

        if field_num == 1 and wire_type == 2:
            break

        if wire_type == 0:
            val, after_val = read_varint(raw_bytes, next_pos)
            if val is None:
                break
            if 1700000000 <= val <= 2000000000:
                if field_num == 6 or (field_num == 10 and not start_ts):
                    start_ts = val
                elif field_num == 7 or (field_num == 11 and not end_ts):
                    end_ts = val
            scan_pos = after_val
            if start_ts and end_ts:
                break
        elif wire_type == 2:
            length, after_len = read_varint(raw_bytes, next_pos)
            if length is None or length < 0:
                break
            scan_pos = after_len + length
        else:
            break

    return start_ts, end_ts


def classify_asset(url_or_name, *args, **kwargs):
    hay = " ".join([str(url_or_name or "")] + [str(a or "") for a in args]).lower()
    if (
        "tabus" in hay
        or re.search(r"(?:^|[_/-])tab(?:[_.-]|$)", hay)
        or any(k in hay for k in (
            "tokan", "tokbe", "tokfi", "tokle", "tokin",
            "fadlu", "fadpm", "fadan", "relcr",
            "_436x606", "_458x300",
        ))
    ):
        return "Tab"
    if "bp_" in hay or "booyah" in hay:
        return "Booyah Pass"
    if "royale" in hay or "gacha" in hay or "luck" in hay or "incubator" in hay:
        return "Royale"
    if "tag" in hay or "effect" in hay:
        return "Tag & Effect"
    if "banner" in hay or "splash" in hay or "poster" in hay:
        return "Banner"
    if "event" in hay:
        return "Event"
    if re.search(r"(?:^|[_/-])title(?:[_.-]|$)", hay):
        return "Title"
    return "Other"
FF_EXTEND_RE = re.compile(r"(?:[_-](en|hi|e))?\.ff_extend$", re.IGNORECASE)

def normalize_cdn_path(raw_path):
    p = raw_path.strip().lstrip("/")
    p = re.sub(r"^(?:https?://[^/]+/common/)", "", p, flags=re.IGNORECASE)
    if re.match(r"^(?:IND|SG|BD|PK|ID|CIS|EU|NA|US|TH|ME|VN|BR|TW)/", p, re.IGNORECASE):
        p = "Local/" + p
    return p

def extract_assets(raw_bytes, server_name=""):
    text = raw_bytes.decode("latin1", errors="ignore")
    now_ts = int(time.time())
    is_india = server_name.upper() == "INDIA"

    assets = []
    seen = set()

    def add_with_variants(base_path, start_ts=None, end_ts=None, is_relative=True):
        clean_p = normalize_cdn_path(base_path)
        if re.search(r"\.(?:png|jpe?g|webp)$", clean_p, re.IGNORECASE):
            add_asset(CDN_BASE + clean_p, start_ts, end_ts, is_relative=is_relative)
            return
        stem = FF_EXTEND_RE.sub("", clean_p)
        langs = ("en", "hi") if is_india else ("en",)
        for lg in langs:
            for ext in ("jpg", "png"):
                add_asset(f"{CDN_BASE}{stem}_{lg}.{ext}", start_ts, end_ts, is_relative=is_relative)
        add_asset(f"{CDN_BASE}{stem}.jpg", start_ts, end_ts, is_relative=is_relative)

    def add_asset(full_url, start_ts=None, end_ts=None, is_relative=False):
        if full_url in seen:
            return
        seen.add(full_url)

        filename = full_url.split("/")[-1]
        start_str = format_ist(start_ts)
        end_str = format_ist(end_ts)

        if start_ts:
            if start_ts > now_ts:
                status = "Upcoming"
            elif end_ts and now_ts > end_ts:
                status = "Ended"
            else:
                status = "Live"
        else:
            status = "Active"

        lang_m = LANG_SUFFIX_RE.search(full_url)
        lang_tag = lang_m.group(2).lower() if (is_india and lang_m) else None

        item = {
            "name": re.sub(r"\.(?:png|jpe?g|webp)$", "", filename, flags=re.IGNORECASE),
            "filename": filename,
            "url": full_url,
            "category": classify_asset(full_url),
            "source_type": "CDN Path" if is_relative else "Direct URL",
            "event_status": status,
            "start_timestamp": start_ts,
            "end_timestamp": end_ts,
            "start_time": start_str or "Not Specified",
            "end_time": end_str or "Not Specified",
        }
        if lang_tag:
            item["language"] = lang_tag
        assets.append(item)

    # 1. Full HTTP/HTTPS Image URLs
    for m in re.finditer(r"https?://[^\s\"'<>]+?\.(?:png|jpe?g|webp)", text, re.IGNORECASE):
        clean_u = strip_after_img_ext(m.group(0))
        s_ts, e_ts = scan_timestamps_after(raw_bytes, m.start() + len(clean_u))
        add_asset(clean_u, s_ts, e_ts, is_relative=False)

        if is_india:
            lm = LANG_SUFFIX_RE.search(clean_u)
            if lm:
                sep, _, ext = lm.group(1), lm.group(2), lm.group(3)
                for l_code in ("en", "hi"):
                    variant = LANG_SUFFIX_RE.sub(f"{sep}{l_code}{ext}", clean_u)
                    add_asset(variant, s_ts, e_ts, is_relative=False)

    # 2. Relative OBxx / common CDN Image Paths (e.g. OB56/CSH/BP105/BP_Task_PP_105.png)
    for m in re.finditer(
        r"((?:OB\d+/[A-Za-z0-9_-]{2,8}/|Local/[A-Za-z0-9_./-]+|(?:IND|SG|BD|PK|ID|CIS|EU|NA|US|TH|ME|VN|BR|TW)/config/)[A-Za-z0-9_./-]+?\.(?:png|jpe?g|webp|ff_extend))",
        text,
        re.IGNORECASE,
    ):
        raw_p = m.group(1)
        s_ts, e_ts = scan_timestamps_after(raw_bytes, m.start() + len(raw_p))
        add_with_variants(raw_p, s_ts, e_ts, is_relative=True)

    return {
        "total_assets": len(assets),
        "assets": assets,
    }


def fetch_server_assets(server_name, cfg, force_refresh=False):
    now = time.time()
    if not force_refresh:
        with CACHE_LOCK:
            cached = RESPONSE_CACHE.get(server_name)
            if cached and (now - cached["ts"] < ASSETS_CACHE_TTL):
                return cached["data"]

    try:
        token = get_jwt_token(server_name, cfg, force_refresh=force_refresh)
        resp = HTTP_SESSION.post(
            cfg["url"],
            headers=build_headers(cfg, token),
            data=cfg["payload"],
            timeout=15,
        )

        if resp.status_code in (401, 403):
            token = get_jwt_token(server_name, cfg, force_refresh=True)
            resp = HTTP_SESSION.post(
                cfg["url"],
                headers=build_headers(cfg, token),
                data=cfg["payload"],
                timeout=15,
            )

        if not resp.ok:
            preview = resp.text[:200] if resp.text else ""
            print(f"[ERR] {server_name} LoginGetAccountInfo HTTP {resp.status_code}: {preview}")
            return {
                "status": "error",
                "server": server_name,
                "http_code": resp.status_code,
                "message": preview,
            }

        extracted = extract_assets(resp.content, server_name=server_name)
        result = {"status": "success", "server": server_name, **extracted}
        with CACHE_LOCK:
            RESPONSE_CACHE[server_name] = {"ts": time.time(), "data": result}
        return result

    except Exception as exc:
        print(f"[ERR] {server_name} exception: {exc}")
        return {"status": "error", "server": server_name, "message": str(exc)}


def fetch_all_parallel(force_refresh=False):
    results = {}
    with ThreadPoolExecutor(max_workers=len(SERVERS)) as executor:
        futures = {
            executor.submit(fetch_server_assets, name, cfg, force_refresh): name
            for name, cfg in SERVERS.items()
        }
        for future in futures:
            name = futures[future]
            results[name] = future.result()
    return results


class ReusableHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

    def handle_error(self, request, client_address):
        if sys.exc_info()[0] in (BrokenPipeError, ConnectionResetError):
            return
        super().handle_error(request, client_address)


class AssetsAPIHandler(BaseHTTPRequestHandler):
    def send_json(self, payload, status_code=200):
        body = json.dumps(payload, indent=2, ensure_ascii=False).encode("utf-8")
        try:
            self.send_response(status_code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Cache-Control", "public, max-age=120")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def send_html_file(self, file_path):
        if not os.path.exists(file_path):
            self.send_json({"status": "error", "message": "assets_index.html not found"}, status_code=404)
            return
        try:
            with open(file_path, "rb") as f:
                html_bytes = f.read()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Content-Length", str(len(html_bytes)))
            self.end_headers()
            self.wfile.write(html_bytes)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_OPTIONS(self):
        try:
            self.send_response(204)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "*")
            self.end_headers()
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/").lower()
        qs = parse_qs(parsed.query)
        force = qs.get("refresh", ["0"])[0] == "1"

        if path in ("", "/index.html", "/assets_index.html"):
            self.send_html_file(os.path.join(BASE_DIR, "assets_index.html"))
            return

        if path in ("/api", "/api/all"):
            data = fetch_all_parallel(force_refresh=force)
            self.send_json({"status": "ok", "data": data})
            return

        if path == "/apitab/proxy":
            req_server = (qs.get("region", ["INDIA"])[0] or "INDIA").upper()
            alias_map = {
                "ME": "MIDDLE_EAST",
                "MENA": "MIDDLE_EAST",
                "ID": "INDONESIA",
                "NA": "NORTH_AMERICA",
                "VN": "VIETNAM",
                "TH": "THAILAND",
                "EU": "EUROPE",
                "EUR": "EUROPE",
            }
            req_server = alias_map.get(req_server, req_server)
            if req_server not in SERVERS:
                self.send_json({"status": "error", "message": "Unknown region"}, status_code=400)
                return

            payload = fetch_server_assets(req_server, SERVERS[req_server], force_refresh=force)
            assets = payload.get("assets", []) if isinstance(payload, dict) else []
            tab_assets = []
            for a in assets:
                if not isinstance(a, dict):
                    continue
                hay = " ".join([
                    str(a.get("name") or ""),
                    str(a.get("filename") or ""),
                    str(a.get("url") or ""),
                    str(a.get("category") or ""),
                ]).lower()
                if a.get("category") == "Tab" or re.search(r"(?:^|[_/-])tab(?:[_.-]|$)", hay):
                    tab_assets.append(a)

            self.send_json({
                "status": payload.get("status", "ok") if isinstance(payload, dict) else "ok",
                "server": req_server,
                "total_tab_assets": len(tab_assets),
                "assets": tab_assets,
            })
            return

        if path.startswith("/api/"):
            req_server = path.replace("/api/", "").upper()
            if req_server in SERVERS:
                self.send_json(fetch_server_assets(req_server, SERVERS[req_server], force_refresh=force))
                return

        self.send_json({"status": "not_found"}, status_code=404)

    def log_message(self, format, *args):
        print(f"[ASSETS HIT] {args[0]}")


def open_in_chrome(url):
    if shutil.which("termux-open-url"):
        try:
            subprocess.run(["termux-open-url", url], check=True)
        except Exception:
            pass


def main():
    port = START_PORT
    server = None
    for p in range(START_PORT, START_PORT + 20):
        try:
            server = ReusableHTTPServer(("0.0.0.0", p), AssetsAPIHandler)
            port = p
            break
        except OSError:
            continue

    if not server:
        print("Koi free port nahi mila.")
        return

    web_url = f"http://localhost:{port}/"
    print("\n====================================================")
    print("  TOXIC FF OB56 ASSETS HUB RUNNING")
    print("====================================================")
    print(f"  Website URL : {web_url}")
    print(f"  All API     : {web_url}api/all")
    print("====================================================\n")

    threading.Thread(target=fetch_all_parallel, daemon=True).start()
    open_in_chrome(web_url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        server.server_close()


if __name__ == "__main__":
    main()


def expand_mena_en(assets):
    if not isinstance(assets, list):
        return assets
    out = []
    seen = {a.get("url") for a in assets if isinstance(a, dict) and a.get("url")}
    for a in assets:
        if not isinstance(a, dict):
            continue
        out.append(a)
        u = a.get("url", "")
        if not any(k in u for k in ("/ME/", "_ME_", "_me_")):
            continue
        for src, dst, lang in (
            ("_ar.", "_en.", "en"),
            ("_en.", "_ar.", "ar"),
            ("_ar_", "_en_", "en"),
            ("_en_", "_ar_", "ar"),
        ):
            if src in u:
                u2 = u.replace(src, dst)
                if u2 != u and u2 not in seen:
                    seen.add(u2)
                    b = dict(a)
                    b["url"] = u2
                    name = a.get("name") or ""
                    if lang == "en":
                        b["name"] = name.replace("_ar", "_en") if "_ar" in name else name + "_en"
                    else:
                        b["name"] = name.replace("_en", "_ar") if "_en" in name else name + "_ar"
                    b["lang"] = lang
                    out.append(b)
    return out

def _inject_mena_twins(payload, region_hint=""):
    def _expand(items):
        if not isinstance(items, list):
            return items
        out = []
        seen = set()
        for item in items:
            if not isinstance(item, dict):
                continue
            url = (item.get("url") or "").strip()
            if not url or url in seen:
                continue
            seen.add(url)
            out.append(item)
            if not any(k in url for k in ("/ME/", "_ME_", "_me_")):
                continue
            pairs = (
                ("_ar.", "_en.", "en"),
                ("_ar_", "_en_", "en"),
                ("_en.", "_ar.", "ar"),
                ("_en_", "_ar_", "ar"),
            )
            for src, dst, lang in pairs:
                if src in url:
                    twin_url = url.replace(src, dst, 1)
                    if twin_url != url and twin_url not in seen:
                        seen.add(twin_url)
                        twin = dict(item)
                        twin["url"] = twin_url
                        name = item.get("name") or ""
                        if lang == "en":
                            twin["name"] = name.replace("_ar", "_en") if "_ar" in name else name + " (EN)"
                        else:
                            twin["name"] = name.replace("_en", "_ar") if "_en" in name else name + " (AR)"
                        twin["lang"] = lang
                        out.append(twin)
                    break
        return out

    hint = str(region_hint or "").upper()
    if isinstance(payload, dict) and isinstance(payload.get("assets"), list):
        srv = str(payload.get("server") or payload.get("region") or hint).upper()
        if srv in ("ME", "MIDDLE_EAST", "MENA") or any(
            any(k in (a.get("url") or "") for k in ("/ME/", "_ME_", "_me_"))
            for a in payload["assets"] if isinstance(a, dict)
        ):
            payload["assets"] = _expand(payload["assets"])
    return payload

