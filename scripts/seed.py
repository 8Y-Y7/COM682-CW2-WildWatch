import argparse
import base64
import json
import mimetypes
import pathlib
import socket
import urllib.error
import urllib.request
import uuid

_original_getaddrinfo = socket.getaddrinfo


def _ipv4_getaddrinfo(*args, **kwargs):
    results = _original_getaddrinfo(*args, **kwargs)
    ipv4 = [result for result in results if result[0] == socket.AF_INET]
    return ipv4 or results


socket.getaddrinfo = _ipv4_getaddrinfo

ROOT = pathlib.Path(__file__).resolve().parent.parent
SEED_FILE = ROOT / "seed" / "seed_records.json"
IMAGE_DIR = ROOT / "seed" / "images"
NAMESPACE = uuid.UUID("5c7b7f2e-7d0e-4d3a-9a63-1e7b3c0b0f5a")


def safe_file_part(filename):
    import re

    cleaned = re.sub(r"[^\w.\-]+", "-", str(filename or "media"))
    cleaned = re.sub(r"-+", "-", cleaned).strip("-").lower()
    return (cleaned or "media")[-80:]


def request_json(url, payload, timeout=150):
    body = json.dumps(payload).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={"Content-Type": "application/json", "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            text = response.read().decode("utf-8", errors="replace")
            return response.status, text
    except urllib.error.HTTPError as error:
        text = error.read().decode("utf-8", errors="replace")
        return error.code, text


def main():
    parser = argparse.ArgumentParser(description="Seed WildWatch observations through the deployed API.")
    parser.add_argument("--base-url", required=True, help="Function App API base, e.g. https://app.azurewebsites.net/api")
    parser.add_argument("--only", default="", help="Comma-separated seed slugs to create.")
    args = parser.parse_args()

    base_url = args.base_url.rstrip("/")
    records = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    wanted = {item.strip() for item in args.only.split(",") if item.strip()}

    created = 0
    failures = 0
    for index, record in enumerate(records):
        if wanted and record["slug"] not in wanted:
            continue

        image_path = IMAGE_DIR / record["fileName"]
        if not image_path.exists():
            print(f"SKIP {record['slug']}: missing {image_path}")
            failures += 1
            continue

        image_bytes = image_path.read_bytes()
        mime_type = mimetypes.guess_type(image_path.name)[0] or "application/octet-stream"
        observation_id = str(uuid.uuid5(NAMESPACE, f"wildwatch:seed:{record['slug']}"))
        media_id = str(uuid.uuid5(NAMESPACE, f"wildwatch:seed:{record['slug']}:media"))
        blob_name = f"{observation_id}-{safe_file_part(record['fileName'])}"

        payload = {
            "observationId": observation_id,
            "mediaId": media_id,
            "userId": "wildwatch-demo",
            "observationTitle": record["title"],
            "speciesTag": record["scientific"],
            "gpsLocation": {"lat": record["lat"], "lon": record["lon"]},
            "locationName": record["locationName"],
            "observationNotes": record["notes"],
            "observationTimestamp": record["timestamp"],
            "mediaType": mime_type,
            "fileName": record["fileName"],
            "blobName": blob_name,
            "fileSizeBytes": len(image_bytes),
            "fileContentBase64": base64.b64encode(image_bytes).decode("ascii"),
        }

        status, text = request_json(f"{base_url}/observations", payload)
        label = "OK" if 200 <= status < 300 else "FAIL"
        if label == "OK":
            created += 1
        else:
            failures += 1
        print(f"{label} [{index + 1}/{len(records)}] {record['slug']} HTTP {status}")
        if label != "OK":
            print(text[:1200])

    print(f"Done: {created} created, {failures} failed.")


if __name__ == "__main__":
    main()
