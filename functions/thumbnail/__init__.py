import io
import json
import logging
import os

import azure.functions as func
from azure.storage.blob import BlobServiceClient, ContentSettings
from PIL import Image, ImageOps


def _result(payload, status_code=200):
    return func.HttpResponse(
        json.dumps(payload),
        status_code=status_code,
        mimetype="application/json",
    )


def main(req: func.HttpRequest) -> func.HttpResponse:
    """Generate a WebP/JPEG card thumbnail from an uploaded image.

    This HTTP-triggered Azure Function is called by the Create observation Logic
    App after the source blob and Cosmos DB metadata have been written.
    """
    try:
        payload = req.get_json()
    except ValueError:
        return _result({"error": "Invalid JSON body."}, 400)

    observation_id = str(payload.get("observationId") or "").strip()
    blob_name = str(payload.get("blobName") or "").strip()
    media_type = str(payload.get("mediaType") or "").strip().lower()

    if not observation_id or not blob_name:
        return _result({"error": "observationId and blobName are required."}, 400)

    if not media_type.startswith("image/"):
        return _result(
            {
                "thumbnailUrl": None,
                "skipped": True,
                "reason": "Thumbnail generation is only applied to image observations.",
            }
        )

    connection_string = os.environ.get("MEDIA_STORAGE_CONNECTION") or os.environ.get(
        "AzureWebJobsStorage"
    )
    media_container = os.environ.get("MEDIA_CONTAINER") or "observation-media"
    thumbnail_container = os.environ.get("THUMBNAIL_CONTAINER") or "thumbnails"

    if not connection_string:
        return _result({"error": "Blob storage is not configured."}, 500)

    try:
        service = BlobServiceClient.from_connection_string(connection_string)
        source = service.get_blob_client(container=media_container, blob=blob_name)
        image_bytes = source.download_blob().readall()

        image = Image.open(io.BytesIO(image_bytes))
        image = ImageOps.exif_transpose(image)

        if image.mode in ("RGBA", "LA"):
            background = Image.new("RGB", image.size, (14, 30, 22))
            background.paste(image, mask=image.split()[-1])
            image = background
        elif image.mode != "RGB":
            image = image.convert("RGB")

        image.thumbnail((900, 900), Image.LANCZOS)

        output = io.BytesIO()
        image.save(output, format="JPEG", quality=82, optimize=True)
        output.seek(0)

        thumbnail_name = f"{observation_id}.jpg"
        target = service.get_blob_client(
            container=thumbnail_container, blob=thumbnail_name
        )
        target.upload_blob(
            output.getvalue(),
            overwrite=True,
            content_settings=ContentSettings(content_type="image/jpeg"),
        )

        base_url = service.url.rstrip("/")
        return _result(
            {
                "thumbnailUrl": f"{base_url}/{thumbnail_container}/{thumbnail_name}",
                "width": image.width,
                "height": image.height,
                "sourceBytes": len(image_bytes),
            }
        )
    except Exception as exc:  # noqa: BLE001
        logging.exception("Thumbnail generation failed for %s", observation_id)
        return _result({"error": f"Thumbnail generation failed: {exc}"}, 500)
