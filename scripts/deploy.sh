#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RG="wildwatch-cw2-rg"
LOCATION="francecentral"

echo "== Selecting the Azure for Students subscription =="
az account set --subscription "Azure for Students"

echo "== Creating the resource group in France Central =="
if [[ "$(az group exists -n "$RG")" == "true" ]]; then
  EXISTING_LOCATION="$(az group show -n "$RG" --query location -o tsv)"
  if [[ "$EXISTING_LOCATION" != "$LOCATION" ]]; then
    echo "The resource group exists in $EXISTING_LOCATION. Delete or rename it before deploying to $LOCATION."
    exit 1
  fi
else
  az group create -n "$RG" -l "$LOCATION" -o none
fi

echo "== Deploying Azure infrastructure and Logic Apps =="
az deployment group create \
  -g "$RG" \
  --template-file "$ROOT/infra/main.bicep" \
  --parameters location="$LOCATION" \
  -o json > "$ROOT/deployment-outputs.json"

cat "$ROOT/deployment-outputs.json"

echo "== Waiting for role assignments and the Flex Consumption app to become ready =="
sleep 30

FUNC="$(jq -r '.properties.outputs.functionAppName.value' "$ROOT/deployment-outputs.json")"
FUNC_HOST="$(jq -r '.properties.outputs.functionAppHost.value' "$ROOT/deployment-outputs.json")"
STORAGE="$(jq -r '.properties.outputs.storageAccountName.value' "$ROOT/deployment-outputs.json")"
SUB="$(az account show --query id -o tsv)"

echo "Function App: $FUNC ($FUNC_HOST)"
echo "Storage account: $STORAGE"

get_logic_url() {
  local workflow="$1"
  az rest \
    --method post \
    --url "https://management.azure.com/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Logic/workflows/${workflow}/triggers/Request/listCallbackUrl?api-version=2019-05-01" \
    --body '{}' \
    --headers Content-Type=application/json \
    --query value \
    -o tsv
}

echo "== Reading the Logic App HTTP trigger URIs =="
CREATE_URL="$(get_logic_url wildwatch-create)"
LIST_URL="$(get_logic_url wildwatch-list)"
GET_URL="$(get_logic_url wildwatch-get)"
UPDATE_URL="$(get_logic_url wildwatch-update)"
DELETE_URL="$(get_logic_url wildwatch-delete)"

echo "== Writing the gateway app settings =="
az functionapp config appsettings set \
  -g "$RG" \
  -n "$FUNC" \
  --settings \
    "LOGIC_CREATE_URL=$CREATE_URL" \
    "LOGIC_LIST_URL=$LIST_URL" \
    "LOGIC_GET_URL=$GET_URL" \
    "LOGIC_UPDATE_URL=$UPDATE_URL" \
    "LOGIC_DELETE_URL=$DELETE_URL" \
  -o none

echo "== Ensuring the gateway CORS policy allows the static front end =="
az functionapp cors add \
  -g "$RG" \
  -n "$FUNC" \
  --allowed-origins '*' \
  -o none || true

echo "== Deploying the Python Functions (Flex Consumption remote build) =="
for attempt in 1 2 3; do
  if az functionapp deployment source config-zip \
    -g "$RG" \
    -n "$FUNC" \
    --src "$ROOT/build/functions.zip" \
    --build-remote \
    -o none; then
    break
  fi
  if [[ "$attempt" == "3" ]]; then
    echo "Function deployment failed after three attempts."
    exit 1
  fi
  echo "Function deployment failed; waiting 30 seconds before retry..."
  sleep 30
done

echo "== Enabling the storage static website and publishing the built front end =="
STORAGE_KEY="$(az storage account keys list -g "$RG" -n "$STORAGE" --query '[0].value' -o tsv)"
az storage blob service-properties update \
  --account-name "$STORAGE" \
  --account-key "$STORAGE_KEY" \
  --static-website \
  --index-document index.html \
  --404-document index.html \
  -o none

az storage blob upload-batch \
  --destination '$web' \
  --source "$ROOT/frontend/dist" \
  --account-name "$STORAGE" \
  --account-key "$STORAGE_KEY" \
  --overwrite \
  -o none

FRONTEND_URL="$(az storage account show -n "$STORAGE" -g "$RG" --query 'primaryEndpoints.web' -o tsv)"

echo "== Deployment complete =="
echo "App: $FRONTEND_URL"
echo "API: ${FUNC_HOST}/api"
echo "Resource group: $RG"
echo "Note: Static Web Apps is not available in the regions permitted by the Azure for Students policy, so the same built front end is hosted from the storage account's static website endpoint."
