import os
import sys

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import azure.functions as func

from gateway_common import forward, json_response


def main(req: func.HttpRequest) -> func.HttpResponse:
    method = (req.method or "GET").upper()

    if method == "OPTIONS":
        return func.HttpResponse(status_code=204)

    observation_id = req.url.split("?")[0].rstrip("/").split("/")[-1]
    if not observation_id:
        return json_response({"error": "An observation id is required."}, 400)

    species_tag = req.params.get("speciesTag")
    params = {"id": observation_id}
    if species_tag:
        params["speciesTag"] = species_tag

    if method == "GET":
        return forward(req, "LOGIC_GET_URL", method="GET", params=params)

    if method == "PUT":
        return forward(req, "LOGIC_UPDATE_URL", method="PUT", params=params)

    if method == "DELETE":
        return forward(req, "LOGIC_DELETE_URL", method="DELETE", params=params)

    return json_response({"error": f"Method {method} is not allowed at this route."}, 405)
