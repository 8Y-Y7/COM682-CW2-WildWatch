import os
import sys

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import azure.functions as func

from gateway_common import forward, json_response


def main(req: func.HttpRequest) -> func.HttpResponse:
    method = (req.method or "GET").upper()

    if method == "OPTIONS":
        return func.HttpResponse(status_code=204)

    if method == "GET":
        return forward(req, "LOGIC_LIST_URL", method="GET")

    if method == "POST":
        return forward(req, "LOGIC_CREATE_URL", method="POST")

    return json_response({"error": f"Method {method} is not allowed at this route."}, 405)
