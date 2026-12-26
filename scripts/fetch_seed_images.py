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

SPECIES = [
    {
        "slug": "red-fox",
        "scientific": "Vulpes vulpes",
        "common": "Red fox",
        "title": "Fox at the woodland edge",
        "notes": "Sighted at dusk along a hedgerow. A single adult paused, watched us for a few seconds, then slipped into the gorse.",
        "locationName": "Glenariff Forest Park, Co. Antrim",
        "lat": 55.016,
        "lon": -6.083,
        "timestamp": "2026-11-28T18:20:00Z"
    },
    {
        "slug": "great-tit",
        "scientific": "Parus major",
        "common": "Great tit",
        "title": "Great tit on the garden feeder",
        "notes": "A pair visiting the feeder through the morning. One bird cached seed under the shed roof before returning to the seed tray.",
        "locationName": "Murlough National Nature Reserve, Co. Down",
        "lat": 54.236,
        "lon": -5.943,
        "timestamp": "2026-12-01T09:15:00Z"
    },
    {
        "slug": "red-deer",
        "scientific": "Cervus elaphus",
        "common": "Red deer",
        "title": "Red deer stag at the forest edge",
        "notes": "A small herd grazing at the forest edge. The stag kept watch while the hinds moved between the trees and the open ground.",
        "locationName": "Killarney National Park, Co. Kerry",
        "lat": 52.008,
        "lon": -9.508,
        "timestamp": "2026-10-19T07:40:00Z"
    },
    {
        "slug": "eurasian-otter",
        "scientific": "Lutra lutra",
        "common": "Eurasian otter",
        "title": "Otters working the river bend",
        "notes": "Two otters working the river bend at first light. They surfaced repeatedly before heading downstream towards the reed bed.",
        "locationName": "Cuilcagh Boardwalk, Co. Fermanagh",
        "lat": 54.251,
        "lon": -7.812,
        "timestamp": "2026-11-12T07:10:00Z"
    },
    {
        "slug": "common-kingfisher",
        "scientific": "Alcedo atthis",
        "common": "Common kingfisher",
        "title": "Kingfisher on the reed-bed perch",
        "notes": "A flash of blue from the reeds, then a long wait. The bird returned to the same perch twice, scanning the water below.",
        "locationName": "Oxford Island, Co. Armagh",
        "lat": 54.498,
        "lon": -6.372,
        "timestamp": "2026-11-05T08:30:00Z"
    },
    {
        "slug": "mountain-hare",
        "scientific": "Lepus timidus",
        "common": "Mountain hare",
        "title": "Mountain hare on the heather slope",
        "notes": "One hare in transitional coat on the heather slope. It froze, then bounded uphill into the peat hags and out of view.",
        "locationName": "Slieve Donard, Co. Down",
        "lat": 54.180,
        "lon": -5.920,
        "timestamp": "2026-09-07T06:50:00Z"
    },
    {
        "slug": "barn-owl",
        "scientific": "Tyto alba",
        "common": "Barn owl",
        "title": "Barn owl quartering the meadow",
        "notes": "A barn owl hunting the meadow at sunset. It hovered briefly over the ditch before drifting towards the old barn.",
        "locationName": "Castle Archdale, Co. Fermanagh",
        "lat": 54.412,
        "lon": -7.720,
        "timestamp": "2026-10-30T17:25:00Z"
    },
    {
        "slug": "red-squirrel",
        "scientific": "Sciurus vulgaris",
        "common": "Red squirrel",
        "title": "Red squirrel in the spruce canopy",
        "notes": "A red squirrel moving through the canopy, stopping to feed on spruce cones. It dropped two cones before disappearing into a drey.",
        "locationName": "Tollymore Forest Park, Co. Down",
        "lat": 54.143,
        "lon": -6.070,
        "timestamp": "2026-12-05T11:05:00Z"
    }
]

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


def is_landscape(photo):
    dimensions = photo.get("original_dimensions") or {}
    width = dimensions.get("width") or 0
    height = dimensions.get("height") or 0
    return width >= height * 1.1


records = []
for item in SPECIES:
    taxon_query = urllib.parse.quote(item["scientific"])
    taxa = get_json(
        f"https://api.inaturalist.org/v1/taxa?q={taxon_query}&rank=species&per_page=3"
    )
    taxon = None
    for candidate in taxa.get("results", []):
        if candidate.get("name", "").lower() == item["scientific"].lower():
            taxon = candidate
            break
    if not taxon and taxa.get("results"):
        taxon = taxa["results"][0]
    if not taxon:
        print("NO TAXON", item["scientific"])
        continue
    taxon_id = taxon["id"]

    observations_url = (
        "https://api.inaturalist.org/v1/observations"
        f"?taxon_id={taxon_id}&photos=true&quality_grade=research"
        "&photo_license=cc0,cc-by,cc-by-sa"
        "&nelat=55.6&nelng=-5.0&swlat=51.2&swlng=-10.8"
        "&per_page=40&order_by=votes&order=desc"
    )
    observations = get_json(observations_url)
    chosen = None
    for observation in observations.get("results", []):
        photos = observation.get("photos") or []
        if not photos:
            continue
        for photo in photos:
            if photo.get("license_code") not in ("cc0", "cc-by", "cc-by-sa"):
                continue
            if not is_landscape(photo):
                continue
            chosen = (observation, photo)
            break
        if chosen:
            break
    if not chosen:
        print("NO LANDSCAPE CC PHOTO", item["scientific"])
        continue

    observation, photo = chosen
    photo_url = photo["url"]
    if "/square." in photo_url:
        large_url = photo_url.replace("/square.", "/large.")
    else:
        large_url = photo_url
    extension = large_url.rsplit(".", 1)[-1].split("?")[0].lower()
    if extension not in ("jpg", "jpeg", "png", "webp"):
        extension = "jpg"
    destination = OUT / f"{item['slug']}.{extension}"
    try:
        download(large_url, destination)
    except Exception as exc:
        print("DOWNLOAD FAILED", item["scientific"], exc)
        continue

    records.append(
        {
            **item,
            "taxonId": taxon_id,
            "taxonName": taxon.get("name"),
            "commonName": taxon.get("preferred_common_name") or item["common"],
            "photoId": photo.get("id"),
            "photoUrl": large_url,
            "photoLicense": photo.get("license_code"),
            "photoAttribution": photo.get("attribution"),
            "observationUrl": f"https://www.inaturalist.org/observations/{observation.get('id')}",
            "observedOn": observation.get("observed_on"),
            "placeGuess": observation.get("place_guess"),
            "fileName": destination.name,
            "fileSizeBytes": destination.stat().st_size
        }
    )
    print("OK", item["scientific"], destination.name, photo.get("license_code"))

(OUT.parent / "seed_records.json").write_text(
    json.dumps(records, indent=2, ensure_ascii=False), encoding="utf-8"
)
print("Wrote", OUT.parent / "seed_records.json")
