import os

import azure.functions as func
import requests


def json_response(payload, status_code=200):
    import json

    return func.HttpResponse(
        json.dumps(payload),
        status_code=status_code,
        mimetype="application/json",
    )


def forward(req: func.HttpRequest, setting_name: str, method: str = None, params: dict = None):
    """Forward a browser request to the matching Logic App trigger.

    The Function App is the browser-facing CORS gateway. The CRUD operations are
    still executed by the Logic Apps workflows; this helper only forwards them.
    """
    target = os.environ.get(setting_name)
    if not target:
        return json_response(
            {"error": f"{setting_name} is not configured for this Function App."},
            500,
        )

    method = (method or req.method or "GET").upper()
    body = None
    headers = {}
    if method in ("POST", "PUT", "PATCH"):
        body = req.get_body()
        headers["Content-Type"] = req.headers.get("content-type", "application/json")

    try:
        response = requests.request(
            "POST",
            target,
            params=params or {},
            data=body,
            headers=headers,
            timeout=90,
        )
    except requests.RequestException as exc:
        return json_response(
            {"error": f"Could not contact the Logic App endpoint: {exc}"},
            502,
        )

    return func.HttpResponse(
        response.content,
        status_code=response.status_code,
        mimetype=response.headers.get("content-type", "application/json"),
    )
