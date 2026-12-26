import json
import pathlib
import socket
import urllib.parse
import urllib.request

_original_getaddrinfo = socket.getaddrinfo


def _ipv4_getaddrinfo(*args, **kwargs):
    results = _original_getaddrinfo(*args, **kwargs)
    ipv4 = [result for result in results if result[0] == socket.AF_INET]
    return ipv4 or results


socket.getaddrinfo = _ipv4_getaddrinfo

SPECIES = {
    "red-fox": "Red fox",
    "great-tit": "Great tit",
    "red-deer": "Red deer",
    "eurasian-otter": "Eurasian otter",
    "common-kingfisher": "Common kingfisher",
    "mountain-hare": "Mountain hare",
    "barn-owl": "Barn owl",
    "red-squirrel": "Red squirrel",
}

OUT = pathlib.Path(r"D:\DP\wildwatch\seed\images")
OUT.mkdir(parents=True, exist_ok=True)

UA = "WildWatchCoursework/1.0 (student coursework image downloader)"


def get_json(url):
    request = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(request, timeout=60) as response:
        return json.loads(response.read().decode("utf-8"))


def download(url, destination):
    request = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(request, timeout=120) as response:
        destination.write_bytes(response.read())


records = []
for slug, title in SPECIES.items():
    url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(title)}"
    data = get_json(url)
    image = data.get("originalimage") or data.get("thumbnail")
    if not image:
        print("NO IMAGE", title)
        continue
    image_url = image["source"]
    suffix = ".jpg"
    lower = image_url.lower()
    if ".png" in lower:
        suffix = ".png"
    elif ".webp" in lower:
        suffix = ".webp"
    destination = OUT / f"{slug}{suffix}"
    try:
        download(image_url, destination)
    except Exception as exc:
        print("FAILED", title, exc)
        continue
    records.append(
        {
            "slug": slug,
            "title": title,
            "page": data.get("content_urls", {}).get("desktop", {}).get("page"),
            "image": image_url,
            "file": destination.name,
        }
    )
    print("OK", title, destination.name)

(OUT.parent / "image_sources.json").write_text(json.dumps(records, indent=2), encoding="utf-8")
