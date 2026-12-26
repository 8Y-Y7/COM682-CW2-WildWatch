import json
import pathlib
import socket
import urllib.parse
import urllib.request

from PIL import Image, ImageDraw, ImageFont

_original_getaddrinfo = socket.getaddrinfo


def _ipv4_getaddrinfo(*args, **kwargs):
    results = _original_getaddrinfo(*args, **kwargs)
    ipv4 = [result for result in results if result[0] == socket.AF_INET]
    return ipv4 or results


socket.getaddrinfo = _ipv4_getaddrinfo

TARGETS = [
    ("eurasian-otter", "Lutra lutra"),
    ("common-kingfisher", "Alcedo atthis"),
    ("red-squirrel", "Sciurus vulgaris"),
    ("barn-owl", "Tyto alba"),
    ("great-tit", "Parus major"),
]

BASE = pathlib.Path(r"D:\DP\wildwatch\seed\candidates")
BASE.mkdir(parents=True, exist_ok=True)
UA = "WildWatchCoursework/1.0 (student coursework image downloader)"


def get_json(url):
    request = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(request, timeout=90) as response:
        return json.loads(response.read().decode("utf-8"))


def download(url, destination):
    request = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(request, timeout=120) as response:
        destination.write_bytes(response.read())


all_candidates = {}
for slug, scientific in TARGETS:
    taxa = get_json(
        f"https://api.inaturalist.org/v1/taxa?q={urllib.parse.quote(scientific)}&rank=species&per_page=3"
    )
    taxon_id = next(
        (
            t["id"]
            for t in taxa.get("results", [])
            if t.get("name", "").lower() == scientific.lower()
        ),
        taxa["results"][0]["id"] if taxa.get("results") else None,
    )
    if not taxon_id:
        print("NO TAXON", scientific)
        continue

    candidates = []
    for page in (1, 2):
        url = (
            "https://api.inaturalist.org/v1/observations"
            f"?taxon_id={taxon_id}&photos=true&quality_grade=research"
            "&photo_license=cc0,cc-by,cc-by-sa"
            "&nelat=60.9&nelng=2.0&swlat=49.8&swlng=-11.0"
            f"&per_page=100&page={page}&order_by=votes&order=desc"
        )
        observations = get_json(url)
        for observation in observations.get("results", []):
            for photo in observation.get("photos") or []:
                if photo.get("license_code") not in ("cc0", "cc-by", "cc-by-sa"):
                    continue
                dimensions = photo.get("original_dimensions") or {}
                width = dimensions.get("width") or 0
                height = dimensions.get("height") or 0
                url_small = photo.get("url") or ""
                if not url_small:
                    continue
                large_url = (
                    url_small.replace("/square.", "/large.")
                    if "/square." in url_small
                    else url_small
                )
                extension = (
                    large_url.rsplit(".", 1)[-1].split("?")[0].lower()
                    if "." in large_url
                    else "jpg"
                )
                if extension not in ("jpg", "jpeg", "png", "webp"):
                    extension = "jpg"
                candidates.append(
                    {
                        "observationId": observation.get("id"),
                        "photoId": photo.get("id"),
                        "license": photo.get("license_code"),
                        "attribution": photo.get("attribution"),
                        "squareUrl": url_small,
                        "largeUrl": large_url,
                        "extension": extension,
                        "width": width,
                        "height": height,
                        "landscape": width >= height,
                        "observedOn": observation.get("observed_on"),
                        "place": observation.get("place_guess"),
                        "observationUrl": f"https://www.inaturalist.org/observations/{observation.get('id')}",
                    }
                )
                if len(candidates) >= 36:
                    break
            if len(candidates) >= 36:
                break
        if len(candidates) >= 36:
            break

    all_candidates[slug] = candidates
    print(slug, len(candidates))

    # Build a labelled contact sheet (4 columns x 6 rows of 240x180 cells + label).
    cell_w, cell_h = 240, 190
    cols, rows = 4, 6
    sheet = Image.new("RGB", (cell_w * cols, cell_h * rows), (17, 31, 23))
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default()
    candidates_dir = BASE / slug
    candidates_dir.mkdir(exist_ok=True)
    for index, candidate in enumerate(candidates[: cols * rows]):
        filename = candidates_dir / f"{index:02d}.{candidate['extension']}"
        try:
            download(candidate["squareUrl"], filename)
            image = Image.open(filename).convert("RGB")
            image.thumbnail((cell_w, cell_h - 22))
            x = (index % cols) * cell_w + (cell_w - image.width) // 2
            y = (index // cols) * cell_h
            sheet.paste(image, (x, y))
            label = f"{index:02d} obs {candidate['observationId']}"
            draw.text(((index % cols) * cell_w + 6, y + cell_h - 19), label, fill=(199, 239, 109), font=font)
        except Exception as exc:
            print("thumb failed", slug, index, exc)
    sheet.save(BASE / f"sheet-{slug}.jpg", quality=88)
    print("sheet", slug)

(BASE / "candidates.json").write_text(
    json.dumps(all_candidates, indent=2, ensure_ascii=False), encoding="utf-8"
)
