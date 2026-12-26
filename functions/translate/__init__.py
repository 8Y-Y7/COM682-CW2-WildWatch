import json
import logging
import os

import azure.functions as func
import requests


def _result(payload, status_code=200):
    return func.HttpResponse(
        json.dumps(payload),
        status_code=status_code,
        mimetype="application/json",
    )


def main(req: func.HttpRequest) -> func.HttpResponse:
    """Translate a short field note with the Azure AI Translator service."""
    try:
        payload = req.get_json()
    except ValueError:
        return _result({"error": "Invalid JSON body."}, 400)

    text = str(payload.get("text") or "").strip()
    target_language = str(payload.get("to") or "fr").strip().lower()

    if not text:
        return _result({"error": "text is required."}, 400)

    key = os.environ.get("TRANSLATOR_KEY")
    region = os.environ.get("TRANSLATOR_REGION") or "westeurope"
    endpoint = (
        os.environ.get("TRANSLATOR_ENDPOINT")
        or "https://api.cognitive.microsofttranslator.com"
    ).rstrip("/")

    if not key:
        return _result({"error": "Azure AI Translator is not configured."}, 500)

    try:
        response = requests.post(
            f"{endpoint}/translate",
            params={"api-version": "3.0", "to": target_language},
            headers={
                "Ocp-Apim-Subscription-Key": key,
                "Ocp-Apim-Subscription-Region": region,
                "Content-Type": "application/json",
            },
            json=[{"Text": text[:5000]}],
            timeout=30,
        )
        response.raise_for_status()
        data = response.json()
        translated = data[0]["translations"][0]["text"]
        detected = (data[0].get("detectedLanguage") or {}).get("language")
        return _result(
            {
                "translatedText": translated,
                "to": target_language,
                "detectedLanguage": detected,
            }
        )
    except Exception as exc:  # noqa: BLE001
        logging.exception("Azure AI Translator request failed")
        return _result({"error": f"Translation failed: {exc}"}, 502)
