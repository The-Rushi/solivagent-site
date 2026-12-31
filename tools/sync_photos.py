#!/usr/bin/env python3
import argparse
import hashlib
import json
import math
import os
import re
import sys
import urllib.parse
from datetime import datetime, timezone

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_JS = os.path.join(ROOT, "data.js")
MANIFEST_PATH = os.path.join(ROOT, "photos", "manifest.json")
VERIFY_PATH = os.path.join(ROOT, "photos", "verification.json")
NODE = "/home/rushikesh/.local/bin/node" if os.path.exists("/home/rushikesh/.local/bin/node") else "node"

OPEN_LICENSE_RE = re.compile(r"^(CC BY(?:-SA)? \d\.\d|CC0(?: 1\.0)?|Public Domain)$", re.I)


def license_url(license_name):
    s = license_name.strip()
    if s.lower().startswith("cc0"):
        return "https://creativecommons.org/publicdomain/zero/1.0/"
    if s.lower().startswith("public domain"):
        return "https://creativecommons.org/publicdomain/mark/1.0/"
    m = re.match(r"^CC (BY(?:-SA)?) (\d\.\d)$", s, re.I)
    if not m:
        return ""
    return f"https://creativecommons.org/licenses/{m.group(1).lower()}/{m.group(2)}/"


TITLES = {
    "01_1": "Birds on the Bhigwan backwaters",
    "01_2": "Bhigwan wetland birds",
    "01_3": "Birdlife at Bhigwan",
    "01_4": "Flamingos of Bhigwan",
    "01_5": "Waterbirds of the Ujjani backwaters",
    "01_6": "Bhigwan wetland landscape",
    "02_1": "Bamboo-lined trail in Tadoba",
    "02_2": "Bengal tiger in Tadoba",
    "02_3": "Sub-adult tiger in dry grassland",
    "02_4": "Leopard at Tadoba",
    "02_5": "Tiger in Tadoba forest",
    "02_6": "Tiger at Zari–Kolsa, Tadoba",
    "03_1": "Lonar crater from above",
    "03_2": "Lonar Lake view",
    "03_3": "Gomukh Temple by Lonar Lake",
    "03_4": "Temple complex at Lonar crater",
    "03_5": "Gomukh Temple at Lonar",
    "03_6": "Lonar Crater Lake, Maharashtra",
    "04_1": "Chikhaldara hill landscape",
    "04_2": "Reflections at Chikhaldara",
    "04_3": "Dam near Chikhaldara",
    "04_4": "The Chikhaldara–Paratwada road",
    "04_5": "River weir near Chikhaldara",
    "04_6": "MTDC resort at Chikhaldara",
    "05_1": "Matheran in the clouds",
    "05_2": "One Tree Hill Point, Matheran",
    "05_3": "Matheran's narrow-gauge toy train",
    "05_4": "Matheran railway track near Aman Lodge",
    "05_5": "Looking down towards Neral",
    "05_6": "Valleys around Matheran",
    "06_1": "Waterfall at Malshej Ghat",
    "06_2": "Western Ghats above Malshej Ghat",
    "06_3": "Along the Malshej Ghat road",
    "06_4": "View from Malshej Ghat",
    "06_5": "Pipalgaon dam near Malshej",
    "06_6": "Konkan Kada from Malshej Ghat",
    "07_1": "Along Amboli Ghat",
    "07_2": "Amboli waterfall",
    "07_3": "Shirgaonkar Point, Amboli",
    "07_4": "Amboli hill station landscape",
    "07_5": "Distant road across Amboli Ghat",
    "07_6": "Amboli in the Western Ghats",
    "08_1": "Thoseghar Falls, Satara",
    "08_2": "Thoseghar waterfall cascade",
    "08_3": "Upper drop of Thoseghar Falls",
    "08_4": "Thoseghar waterfalls, Satara",
    "08_5": "Thoseghar waterfall in flow",
    "08_6": "Thoseghar Falls, vertical view",
    "09_1": "Kaas Plateau of flowers",
    "09_2": "Wildflowers on the Kaas Plateau",
    "09_3": "Law's balsam in bloom",
    "09_4": "Kaas Pathar plateau landscape",
    "09_5": "Trail beside Kaas Lake",
    "09_6": "Lake on the Kaas Plateau",
    "10_1": "Cave 19 chaitya hall exterior",
    "10_2": "Meditating Buddha, Cave 19",
    "10_3": "Bodhisattva mural, Cave 16",
    "10_4": "Murals and pillar, Cave 2",
    "10_5": "Ajanta Caves rock-cut facade",
    "10_6": "Chaitya hall of Ajanta Cave 19",
    "11_1": "Ratangad lake and hills",
    "11_2": "Bhandardara landscape",
    "11_3": "Wilson Dam at Bhandardara",
    "11_4": "Arthur Lake, Bhandardara",
    "11_5": "Wilson Dam, Bhandardara",
    "11_6": "Kalsubai peak in the Western Ghats",
    "12_1": "Aare-Ware beach",
    "12_2": "Konkan backwaters at Aare-Ware",
    "12_3": "Sunset at Warey beach",
    "12_4": "Ratnagiri coastline",
    "12_5": "Ganesh Gule beach",
    "12_6": "Konkan coast near Velneshwar",
}

SPECIAL_TEXT = {
    "08_5": {
        "caption": "Thoseghar waterfall dropping over the rocky cliff near Satara.",
        "alt": "Thoseghar waterfall cascading down a stepped rocky cliff near Satara, Maharashtra",
    },
    "12_6": {
        "caption": "Panoramic stretch of the Ratnagiri coastline near Velneshwar.",
        "alt": "Sweeping coastline and sea near Velneshwar on the Konkan coast of Ratnagiri district, Maharashtra",
    },
}

REPLACEMENT_META = {
    "08_5": {
        "fileName": "ತೋಶೆಘರ್ ಜಲಪಾತ.JPG",
        "origUrl": "https://upload.wikimedia.org/wikipedia/commons/b/b2/%E0%A4%A4%E0%A5%8B%E0%A4%B6%E0%A5%87%E0%A4%98%E0%A4%B0%E0%A5%8D_%E0%A4%9C%E0%A4%B2%E0%A4%AA%E0%A4%BE%E0%A4%A4.JPG",
        "orig": "2592x1944",
        "artist": "VikasHegde",
        "license": "CC BY-SA 3.0",
    },
    "12_6": {
        "fileName": "Ratnagiri, Velneshwar - panoramio (76).jpg",
        "origUrl": "",
        "orig": "4481x2000",
        "artist": "Udaykumar PR",
        "license": "CC BY 3.0",
    },
}


def load_json_applied():
    p = "/tmp/opencode/photo_cands3/applied.json"
    if os.path.exists(p):
        for row in json.load(open(p, encoding="utf-8")):
            k = os.path.basename(row["key"]).replace(".jpg", "")
            if k in REPLACEMENT_META:
                REPLACEMENT_META[k]["origUrl"] = row["origUrl"]


def read_photos_from_data_js():
    js = (
        "const fs=require('fs');const src=fs.readFileSync(process.argv[1],'utf8');"
        "const line=src.split('\\n').find(l=>l.startsWith('const PHOTOS = '));"
        "const PHOTOS=eval('('+line.slice('const PHOTOS = '.length).replace(/;\\s*$/,'')+')');"
        "process.stdout.write(JSON.stringify(PHOTOS));"
    )
    out = __import__("subprocess").check_output([NODE, "-e", js, DATA_JS], text=True)
    return json.loads(out)


def read_stations_from_data_js():
    js = (
        "const fs=require('fs');const src=fs.readFileSync(process.argv[1],'utf8');"
        "const start=src.indexOf('const STATIONS = ');const end=src.indexOf('const PHOTOS = ');"
        "const code=src.slice(start,end).replace(/window\\.[A-Za-z0-9_]+\\s*=\\s*[^;]+;/g,'');"
        "const STATIONS=eval(code+'; STATIONS');"
        "process.stdout.write(JSON.stringify(STATIONS.map(s=>({no:s.no,name:s.name,short:s.short,season:s.season,district:s.district,duration:s.duration}))));"
    )
    out = __import__("subprocess").check_output([NODE, "-e", js, DATA_JS], text=True)
    return json.loads(out)


def dhash_hex(path):
    im = Image.open(path).convert("L").resize((9, 8), Image.Resampling.LANCZOS)
    a = np.asarray(im, dtype=np.int16)
    bits = (a[:, 1:] > a[:, :-1]).flatten()
    v = 0
    for b in bits:
        v = (v << 1) | int(b)
    return format(v, "016x")


def laplacian_variance(path):
    im = Image.open(path).convert("L")
    a = np.asarray(im, dtype=np.float32)
    if a.shape[0] < 3 or a.shape[1] < 3:
        return 0.0
    c = a[1:-1, 1:-1]
    lap = -4.0 * c + a[:-2, 1:-1] + a[2:, 1:-1] + a[1:-1, :-2] + a[1:-1, 2:]
    return round(float(lap.var()), 1)


def commons_page_url(file_name):
    return "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(file_name.replace(" ", "_"), safe="()_,.-")


def clean_orig_url(url):
    return (url or "").split("?")[0]


def default_caption(idx, title, s):
    templates = [
        f"{title} — {s['short']} in {s['season'].lower()} season.",
        f"{s['name']} through the lens: {title.lower()}.",
        f"Field photograph from {s['short']}, {s['district']} district.",
        f"{title} — part of month {int(s['no'])} on the SOLIVAGENT route.",
        f"Light and landscape at {s['short']} ({s['season'].lower()}).",
        f"Frame {idx + 1} from the {s['short']} photo essay.",
    ]
    return templates[idx % len(templates)]


def build_bootstrap_entries():
    load_json_applied()
    raw = read_photos_from_data_js()
    stations = {s["no"]: s for s in read_stations_from_data_js()}
    grouped = {}
    flat = []
    for no in sorted(raw.keys()):
        arr = []
        for i, p in enumerate(raw[no]):
            key = f"{no}_{i + 1}"
            s = stations[no]
            rmeta = REPLACEMENT_META.get(key, {})
            src_rel = f"photos/{key}.jpg"
            thumb_rel = f"photos/{key}_thumb.jpg"
            abs_src = os.path.join(ROOT, src_rel)
            orig_url_clean = clean_orig_url(p.get("source", ""))
            fn = rmeta.get("fileName") or urllib.parse.unquote(orig_url_clean.split("/")[-1])
            if not rmeta.get("origUrl"):
                rmeta["origUrl"] = orig_url_clean
            orig_dims = rmeta.get("orig") or p.get("orig", "")
            lic = rmeta.get("license") or p.get("license", "")
            artist = rmeta.get("artist") or p.get("artist", "")
            title = TITLES[key]
            sp = SPECIAL_TEXT.get(key, {})
            with Image.open(abs_src) as im:
                w, h = im.size
            sharpness = laplacian_variance(abs_src)
            sharp = round(sharpness / 153.0, 2) if key in REPLACEMENT_META else float(p.get("sharp", round(sharpness / 153.0, 2)))
            md5 = hashlib.md5(open(abs_src, "rb").read()).hexdigest()
            rec = {
                "id": f"{no}-{i + 1}",
                "stationNo": no,
                "destinationId": no,
                "destinationName": s["name"],
                "order": i + 1,
                "src": src_rel,
                "thumb": thumb_rel,
                "fileName": fn,
                "title": title,
                "caption": sp.get("caption") or default_caption(i, title, s),
                "alt": sp.get("alt") or f"{title} — {s['name']}, {s['district']} district, Maharashtra",
                "artist": artist,
                "photographer": artist,
                "license": lic,
                "licenseUrl": license_url(lic),
                "source": commons_page_url(fn),
                "originalFileUrl": rmeta["origUrl"] or orig_url_clean,
                "orig": orig_dims,
                "size": f"{w}x{h}",
                "width": w,
                "height": h,
                "sharp": sharp,
                "sharpness": sharpness,
                "dhash": dhash_hex(abs_src),
                "md5": md5,
                "status": "verified",
                "checkedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            }
            arr.append(rec)
            flat.append(rec)
        grouped[no] = arr
    manifest = {
        "schemaVersion": 1,
        "project": "SOLIVAGENT 2027",
        "licensePolicy": "Open licences only (CC BY, CC BY-SA, CC0, Public Domain) from Wikimedia Commons",
        "count": len(flat),
        "photos": grouped,
    }
    return manifest


def verify_and_refresh(manifest):
    grouped = manifest["photos"]
    flat = []
    md5_seen = {}
    issues = []
    for no in sorted(grouped.keys()):
        refreshed = []
        for i, rec in enumerate(grouped[no]):
            key = f"{no}_{i + 1}"
            src_rel = rec["src"]
            thumb_rel = rec["thumb"]
            abs_src = os.path.join(ROOT, src_rel)
            abs_thumb = os.path.join(ROOT, thumb_rel)
            if not os.path.isfile(abs_src):
                issues.append(f"{key}: missing {src_rel}")
                continue
            if not os.path.isfile(abs_thumb):
                issues.append(f"{key}: missing {thumb_rel}")
            with Image.open(abs_src) as im:
                w, h = im.size
            rec["width"] = w
            rec["height"] = h
            rec["size"] = f"{w}x{h}"
            rec["sharpness"] = laplacian_variance(abs_src)
            if key in REPLACEMENT_META:
                rec["sharp"] = round(rec["sharpness"] / 153.0, 2)
            rec["dhash"] = dhash_hex(abs_src)
            rec["md5"] = hashlib.md5(open(abs_src, "rb").read()).hexdigest()
            rec["licenseUrl"] = license_url(rec["license"])
            rec["artist"] = rec["artist"].strip()
            rec["photographer"] = rec["artist"]
            rec["status"] = "verified"
            rec["checkedAt"] = datetime.now(timezone.utc).strftime("%Y-%m-%d")
            for field in ("src", "thumb", "title", "caption", "alt", "artist", "license", "licenseUrl", "source", "originalFileUrl"):
                if not str(rec.get(field, "")).strip():
                    issues.append(f"{key}: empty {field}")
            if not OPEN_LICENSE_RE.match(rec["license"]):
                issues.append(f"{key}: non-open licence {rec['license']}")
            if not rec["source"].startswith("https://commons.wikimedia.org/wiki/File:"):
                issues.append(f"{key}: source not a Commons File page: {rec['source']}")
            low_alt = rec["alt"].lower()
            if rec["fileName"].lower() in low_alt or low_alt.endswith(".jpg") or ".jpeg" in low_alt or ".jpg" in low_alt:
                issues.append(f"{key}: alt looks like a filename: {rec['alt']}")
            if rec["md5"] in md5_seen:
                issues.append(f"{key}: duplicate md5 of {md5_seen[rec['md5']]}")
            md5_seen[rec["md5"]] = key
            refreshed.append(rec)
            flat.append(rec)
        grouped[no] = refreshed

    def ham(a, b):
        return (int(a, 16) ^ int(b, 16)).bit_count()

    min_h = 999
    min_pair = None
    close_pairs = []
    for i in range(len(flat)):
        for j in range(i + 1, len(flat)):
            d = ham(flat[i]["dhash"], flat[j]["dhash"])
            if d < min_h:
                min_h, min_pair = d, (flat[i]["id"], flat[j]["id"])
            if d < 12:
                close_pairs.append({"a": flat[i]["id"], "b": flat[j]["id"], "hamming": d})
    for cp in close_pairs:
        issues.append(f"near-duplicate dHash ({cp['hamming']}): {cp['a']} vs {cp['b']}")

    lans = [r["sharpness"] for r in flat]
    sharp_sorted = sorted(lans)
    median_sharp = sharp_sorted[len(sharp_sorted) // 2]
    low_sharp = [{"id": r["id"], "sharpness": r["sharpness"]} for r in flat if r["sharpness"] < 100]

    manifest["count"] = len(flat)
    verification = {
        "checkedAt": datetime.now(timezone.utc).isoformat(),
        "ok": not issues and len(flat) == 72,
        "count": len(flat),
        "openLicencesOnly": not any("non-open licence" in x for x in issues),
        "uniqueMd5": len(md5_seen) == len(flat),
        "minDhashHamming": min_h,
        "minDhashPair": min_pair,
        "sharpnessMedian": median_sharp,
        "sharpnessMin": sharp_sorted[0] if sharp_sorted else 0,
        "below100Sharpness": low_sharp,
        "issues": issues,
        "entries": [
            {
                "id": r["id"], "src": r["src"], "size": r["size"], "md5": r["md5"],
                "dhash": r["dhash"], "sharpness": r["sharpness"], "license": r["license"],
                "source": r["source"],
            }
            for r in flat
        ],
    }
    return manifest, verification


DATA_PHOTO_FIELDS = [
    "src", "thumb", "fileName", "title", "caption", "alt", "artist", "photographer",
    "license", "licenseUrl", "source", "originalFileUrl", "orig", "size", "width", "height",
    "sharp", "sharpness", "dhash", "md5", "destinationId", "destinationName", "status", "checkedAt",
]


def write_data_js(manifest):
    src = open(DATA_JS, encoding="utf-8").read()
    lines = src.split("\n")
    grouped = manifest["photos"]
    js_obj = {}
    for no in sorted(grouped.keys()):
        js_obj[no] = [{k: rec[k] for k in DATA_PHOTO_FIELDS} for rec in grouped[no]]
    payload = "const PHOTOS = " + json.dumps(js_obj, ensure_ascii=False, separators=(",", ":")) + ";"
    replaced = False
    for i, line in enumerate(lines):
        if line.startswith("const PHOTOS = "):
            lines[i] = payload
            replaced = True
            break
    if not replaced:
        raise SystemExit("Could not find 'const PHOTOS = ' in data.js")
    open(DATA_JS, "w", encoding="utf-8").write("\n".join(lines))


def main():
    ap = argparse.ArgumentParser(description="Sync verified photo manifest into data.js PHOTOS and write verification report.")
    ap.add_argument("--init", action="store_true", help="Rebuild manifest editorial records from current data.js PHOTOS.")
    ap.add_argument("--verify-only", action="store_true", help="Verify and update photos/manifest.json + verification.json without touching data.js.")
    args = ap.parse_args()

    if args.init or not os.path.exists(MANIFEST_PATH):
        manifest = build_bootstrap_entries()
    else:
        manifest = json.load(open(MANIFEST_PATH, encoding="utf-8"))

    manifest, verification = verify_and_refresh(manifest)
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
        f.write("\n")
    with open(VERIFY_PATH, "w", encoding="utf-8") as f:
        json.dump(verification, f, ensure_ascii=False, indent=2)
        f.write("\n")
    if not args.verify_only:
        write_data_js(manifest)

    summary = {k: verification[k] for k in ("ok", "count", "uniqueMd5", "minDhashHamming", "minDhashPair", "sharpnessMedian", "sharpnessMin", "below100Sharpness", "issues")}
    print(json.dumps(summary, indent=2))
    return 0 if verification["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
