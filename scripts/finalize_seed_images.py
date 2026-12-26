import json
import pathlib
import shutil

ROOT = pathlib.Path(r"D:\DP\wildwatch")
SEED = ROOT / "seed"
IMAGES = SEED / "images"
CANDIDATES = json.loads((SEED / "candidates" / "candidates.json").read_text(encoding="utf-8"))
EXISTING = json.loads((SEED / "seed_records.json").read_text(encoding="utf-8"))
BY_SLUG = {item["slug"]: item for item in EXISTING}

# Additional metadata for the seed observations. Photo fields are replaced with
# the final chosen iNaturalist photo below.
OBSERVATIONS = [
    ("red-fox", None),
    ("great-tit", 0),
    ("red-deer", None),
    ("eurasian-otter", 20),
    ("common-kingfisher", 1),
    ("mountain-hare", None),
    ("barn-owl", 18),
    ("red-squirrel", 14),
]

BARN_OWL = {
    "slug": "barn-owl",
    "scientific": "Tyto alba",
    "common": "Barn owl",
    "title": "Barn owl quartering the meadow",
    "notes": "A barn owl hunting the meadow at sunset. It hovered briefly over the ditch before drifting towards the old barn.",
    "locationName": "Castle Archdale, Co. Fermanagh",
    "lat": 54.412,
    "lon": -7.720,
    "timestamp": "2026-10-30T17:25:00Z",
}

final = []
for slug, candidate_index in OBSERVATIONS:
    if slug == "barn-owl":
        item = dict(BARN_OWL)
    else:
        item = dict(BY_SLUG[slug])

    if candidate_index is not None:
        candidate = CANDIDATES[slug][candidate_index]
        source_file = SEED / "candidates" / "chosen" / f"{slug}-{candidate_index:02d}.jpg"
        if not source_file.exists():
            raise SystemExit(f"Missing chosen image {source_file}")
        extension = "jpg"
        destination = IMAGES / f"{slug}.{extension}"
        shutil.copyfile(source_file, destination)
        item.update(
            {
                "fileName": destination.name,
                "fileSizeBytes": destination.stat().st_size,
                "photoId": candidate["photoId"],
                "photoUrl": candidate["largeUrl"],
                "photoLicense": candidate["license"],
                "photoAttribution": candidate["attribution"],
                "observationUrl": candidate["observationUrl"],
                "observedOn": candidate["observedOn"],
                "placeGuess": candidate["place"],
            }
        )
    else:
        # Keep the original image but normalise to a consistently named file.
        response = item.get("fileName")
        source_file = IMAGES / response
        extension = source_file.suffix.lstrip(".").lower()
        destination = IMAGES / f"{slug}.{extension}"
        if source_file != destination:
            shutil.copyfile(source_file, destination)
        item["fileName"] = destination.name
        item["fileSizeBytes"] = destination.stat().st_size

    # The seed observations are illustrative; use the local date chosen for the story.
    final.append(item)

(SEED / "seed_records.json").write_text(
    json.dumps(final, indent=2, ensure_ascii=False), encoding="utf-8"
)

# Build a human-readable credits file.
lines = [
    "# WildWatch demo image credits",
    "",
    "The seed observation photos are licensed from iNaturalist contributors. The observation titles, field notes, dates and locations are illustrative demo data used for the WildWatch CW2 walkthrough.",
    "",
]
for item in final:
    lines += [
        f"## {item['common']} ({item['scientific']})",
        "",
        f"- File: `{item['fileName']}`",
        f"- Photo: {item['photoAttribution']}",
        f"- Licence: {item['photoLicense']}",
        f"- Source: {item['observationUrl']}",
        f"- Image source: {item['photoUrl']}",
        "",
    ]
(ROOT / "CREDITS.md").write_text("\n".join(lines), encoding="utf-8")

# The red fox image is used as the hero background.
hero_source = IMAGES / "red-fox.jpeg"
hero_destination = ROOT / "frontend" / "public" / "hero.jpg"
shutil.copyfile(hero_source, hero_destination)

print("Final seed images:")
for item in final:
    print(" ", item["slug"], item["fileName"], item["photoLicense"], item["fileSizeBytes"])
print("hero:", hero_destination)
