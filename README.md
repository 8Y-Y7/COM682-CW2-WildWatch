# WildWatch — COM682 Cloud Native Development CW2

**Student:** Yang Dongye  
**Student ID:** B01089343  
**Module:** COM682 Cloud Native Development  
**Coursework:** CW2 — cloud-native implementation, CI/CD and video demonstration

WildWatch is a cloud-native citizen-science field journal. Volunteers can share wildlife photos or short clips, record a species and GPS location, translate field notes, and browse each other's sightings. The application was designed in CW1 and implemented, deployed and automated for CW2.

## Live solution

| Item | Location |
| --- | --- |
| Front end | <https://wildwatchb01089343.z28.web.core.windows.net/> |
| API gateway | <https://wildwatch-fn-b01089343.azurewebsites.net/api> |
| Resource group | `wildwatch-cw2-rg` (France Central) |
| Azure subscription | Azure for Students |
| Source code | <https://github.com/8Y-Y7/COM682-CW2-WildWatch> |

The gallery is seeded with eight observations (red fox, great tit, red deer, Eurasian otter, common kingfisher, mountain hare, barn owl and red squirrel) using CC-licensed photographs. Photo credits and licence links are in [CREDITS.md](CREDITS.md).

## What is implemented

- Responsive Vite single-page front end with a gallery, search, sort, statistics, detail view, create/edit/delete forms, image and video upload, image fallback and a developer/architecture modal.
- Full CRUD through Azure Logic Apps: create, list, get, update and delete.
- Azure Blob Storage for original media in `observation-media` and generated card thumbnails in `thumbnails`.
- Azure Cosmos DB for NoSQL (serverless) with database `wildwatch`, container `observations` and partition key `/speciesTag`.
- A Python Azure Functions app that acts as the browser-facing CORS gateway and provides thumbnail/translation endpoints.
- Azure AI Translator (F0) for field-note translation into French, Irish, Spanish, German and Italian.
- Infrastructure as code with Bicep (`infra/main.bicep`) and a repeatable deployment script (`scripts/deploy.sh`).
- Deterministic seed data and a seed script (`scripts/seed.py`) for reproducible demonstrations.
- A CI/CD build pipeline in GitHub Actions and an Azure DevOps pipeline definition.

## Architecture

```text
Browser
  │
  ▼
Azure Storage static website ($web container)
  │  fetch /api/observations, /api/observations/{id}, /api/translate
  ▼
Azure Functions — Flex Consumption (Python 3.11)
  │  gateway_list, gateway_item, thumbnail, translate
  │
  ├──▶ Azure Logic Apps (Consumption)
  │       wildwatch-create, wildwatch-list, wildwatch-get,
  │       wildwatch-update, wildwatch-delete
  │         │
  │         ├──▶ Azure Blob Storage
  │         │       observation-media/   original photos and clips
  │         │       thumbnails/           generated JPEG card previews
  │         │
  │         └──▶ Azure Cosmos DB for NoSQL
  │                 wildwatch / observations, partition key /speciesTag
  │
  ├──▶ Azure Functions — thumbnail (Pillow image resize)
  └──▶ Azure AI Translator — translate
```

The browser calls the Function App gateway rather than the Logic App callback URLs directly. Logic Apps Consumption does not expose a configurable browser CORS policy; the gateway adds the browser-facing CORS and forwards each request to the matching Logic App trigger. **All create/read/update/delete operations are still executed by Logic Apps**, as required by the brief.

The Function App uses a user-assigned managed identity with Storage Blob Data Owner/Contributor, Storage Queue Data Contributor and Storage Table Data Contributor role assignments on the storage account. The Flex Consumption deployment source and host storage are accessed with that identity; the thumbnail function uses a separate storage connection string app setting for writing thumbnails.

## REST API

The public API is exposed by the Function App at `https://wildwatch-fn-b01089343.azurewebsites.net/api`.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/observations` | List all observations from Cosmos DB through `wildwatch-list`. |
| `POST` | `/observations` | Create an observation. The body includes base64 file content; `wildwatch-create` writes the blob, the Cosmos document and calls the thumbnail function. |
| `GET` | `/observations/{id}?speciesTag={species}` | Read one observation through `wildwatch-get`. The Cosmos partition key is required. |
| `PUT` | `/observations/{id}?speciesTag={species}` | Update one observation through `wildwatch-update`. |
| `DELETE` | `/observations/{id}?speciesTag={species}` | Delete the document and its Blob assets through `wildwatch-delete`. |
| `POST` | `/translate` | Translate a field note using Azure AI Translator. |

Logic Apps trigger callbacks accept `POST`. The Function App gateway forwards every upstream call as `POST` to the appropriate workflow while preserving the public REST method (`GET`, `POST`, `PUT`, `DELETE`) and the request body/query parameters. This is an implementation detail of the gateway only; the browser-facing API remains RESTful.

### Cosmos DB document

The CW1 schema is retained and extended:

```json
{
  "id": "same-as-observationId",
  "observationId": "uuid",
  "userId": "wildwatch-demo",
  "observationTitle": "Fox at the woodland edge",
  "speciesTag": "Vulpes vulpes",
  "gpsLocation": { "lat": 54.5973, "lon": -5.9301 },
  "locationName": "Glenariff Forest Park, Co. Antrim",
  "observationNotes": "Sighted at dusk along a hedgerow.",
  "observationTimestamp": "2026-11-29T17:20:00.000Z",
  "mediaAssets": [
    {
      "mediaId": "uuid",
      "mediaType": "image/jpeg",
      "fileName": "red-fox.jpeg",
      "blobName": "observationId-red-fox.jpeg",
      "blobId": "/observation-media/observationId-red-fox.jpeg",
      "blobFileLocator": "https://wildwatchb01089343.blob.core.windows.net/observation-media/...",
      "fileSizeBytes": 1234567
    }
  ],
  "thumbnailUrl": "https://wildwatchb01089343.blob.core.windows.net/thumbnails/observationId.jpg",
  "isPublished": true,
  "createdAt": "2026-12-16T23:20:00.000Z",
  "updatedAt": "2026-12-16T23:20:00.000Z"
}
```

`locationName` and `thumbnailUrl` were added in CW2 for location search and card previews. The Cosmos partition key remains `/speciesTag`.

## CW1 design and CW2 deviations

The CW1 design proposed a static front end, Logic Apps REST endpoints, Cosmos DB and Blob Storage. The following CW2 implementation details differ and are explained here and in the video:

1. **Static hosting.** CW1 specified an Azure Static Web App. The Azure for Students subscription is subject to a region policy that permits only `francecentral`, `germanywestcentral`, `norwayeast`, `belgiumcentral` and `italynorth`; Static Web Apps is not available in those regions (it is available in West Europe, Central US, East US 2, West US 2 and East Asia). The compiled Vite front end is therefore served from the storage account's static website endpoint in France Central. The same build can be moved to a Static Web App in a subscription that permits West Europe.
2. **Function App hosting.** CW2 added Azure Functions as an advanced feature and as the CORS gateway. The Azure for Students subscription has zero App Service Y1, F1 and B1 quota, so the Function App runs on the Flex Consumption plan (SKU `FC1`), which has a separate quota pool. The code and functions are the same as a Consumption deployment.
3. **Gateway CORS.** The browser-facing API is the Function App gateway, while CRUD is still executed by Logic Apps. Logic Apps callback URLs are not browser-CORS-friendly; the gateway adds CORS and forwards to the Logic App triggers.
4. **Schema additions.** `locationName` and `thumbnailUrl` were added to support the gallery and the demo. A `thumbnail` function (Pillow) generates card previews for images; video observations use the original clip.
5. **Translator resource kind.** The translator resource is created with kind `TextTranslation`, which is the correct Azure AI Translator account type for `Microsoft.CognitiveServices/accounts`.

The deployment region was chosen as France Central, among the regions allowed by the subscription policy and that support all the services used by the solution.

## Repository layout

```text
frontend/              Vite single-page application
functions/             Python Azure Functions (gateway, thumbnail, translate)
infra/                 Bicep infrastructure and Logic Apps workflow definitions
scripts/               deploy.sh, package.py, seed.py and image-sourcing helpers
seed/                  Deterministic seed records and selected CC-licensed images
.github/workflows/     GitHub Actions CI/CD workflow
azure-pipelines.yml    Azure DevOps pipeline definition
CREDITS.md             Photo attribution and licence information
README.md              This document
```

## Local development

### Front end

```bash
cd frontend
npm ci
npm run dev
```

Production configuration is committed in `frontend/.env.production`. It contains resource names and the public API URL, not secrets.

### Functions

```bash
cd functions
python -m venv .venv
. .venv/Scripts/activate   # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

The function app expects `LOGIC_CREATE_URL`, `LOGIC_LIST_URL`, `LOGIC_GET_URL`, `LOGIC_UPDATE_URL` and `LOGIC_DELETE_URL` for the gateway, plus `TRANSLATOR_KEY`, `TRANSLATOR_REGION`, `TRANSLATOR_ENDPOINT`, `MEDIA_STORAGE_CONNECTION`, `MEDIA_CONTAINER` and `THUMBNAIL_CONTAINER`. These are set by the deployment script after the Logic Apps are created.

### Deployment

The deployment was run from an Azure Cloud Shell against the **Azure for Students** subscription:

```bash
bash scripts/deploy.sh
```

The script:

1. selects the Azure for Students subscription and the `wildwatch-cw2-rg` resource group in France Central;
2. deploys `infra/main.bicep` (storage, Cosmos DB, Translator, connections, Logic Apps, Function App plan, identity and role assignments);
3. reads the five Logic App callback URLs and writes them to the Function App as `LOGIC_*_URL` settings;
4. enables CORS for the static front end;
5. deploys `build/functions.zip` to the Flex Consumption Function App with remote build;
6. enables the storage static website, uploads `frontend/dist` to the `$web` container and prints the public URLs.

`scripts/package.py` builds `build/functions.zip` and the deployment package. `scripts/seed.py --base-url <api-base>` populates the eight demo observations through the deployed API.

## Advanced features

- **Azure Functions:** HTTP-triggered Python functions provide the CORS gateway (`gateway_list`, `gateway_item`), image thumbnail generation (`thumbnail`) and translation (`translate`). This is an Azure Functions workload hosted on the Flex Consumption plan.
- **Azure AI Translator:** the `translate` function calls the Translator v3 REST API. The resource is the F0 free tier; the UI offers translation into French, Irish, Spanish, German and Italian.
- **Image thumbnailing:** the create Logic App calls the thumbnail function after saving the original media; the generated JPEG is stored in the `thumbnails` container and used for gallery cards.

## CI/CD

### GitHub Actions (build pipeline, included and active)

[`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) runs on every push to `main` and on manual dispatch. It:

1. checks out the repository;
2. installs the front-end dependencies and runs `npm run build` with the production environment;
3. packages the Python Functions directory as `functions.zip`;
4. uploads the built front end and the Functions package as workflow artifacts.

The same workflow contains a deployment job. It is intentionally gated by the repository variable `DEPLOY_ENABLED=true` so that the build job does not fail while deployment credentials are not configured. When enabled, the deployment job uses:

- `AZURE_STORAGE_KEY` — storage account key for uploading `frontend/dist` to the `$web` static website container;
- `AZURE_FUNCTIONAPP_PUBLISH_PROFILE` — publish profile for `wildwatch-fn-b01089343`.

These are repository secrets and are not present in the source code.

### Azure DevOps (pipeline definition, included)

[`azure-pipelines.yml`](azure-pipelines.yml) defines the Azure DevOps build pipeline (`Build`). It runs on every push to `main`, installs Node 22, runs `npm ci` and `npm run build` in the front end, packages the Python Functions, and publishes the `frontend-dist` and `functions-package` pipeline artifacts. It needs no Azure credentials.

The live Azure DevOps project is:

- organization: `https://dev.azure.com/wildwatch-b01089343`
- project: `https://dev.azure.com/wildwatch-b01089343/COM682-CW2-WildWatch`
- pipeline: `8Y-Y7.COM682-CW2-WildWatch`

The Build stage is demonstrated in the walkthrough video. The GitHub Actions workflow also contains a deployment job gated by the repository variable `DEPLOY_ENABLED`; automatic deployment is an optional extension. To enable it, add the `AZURE_STORAGE_KEY` and `AZURE_FUNCTIONAPP_PUBLISH_PROFILE` secrets and set `DEPLOY_ENABLED=true`. To add an Azure DevOps Deploy stage, create an Azure Resource Manager service connection named `wildwatch-azure` for the `Azure for Students` subscription and add a secret pipeline variable `storageKey`. The current live resources were deployed from the Cloud Shell with `scripts/deploy.sh`; the pipeline files are ready to run against the same resources.

## Testing performed

- `GET /api/observations` returns the eight seeded observations (HTTP 200).
- `POST /api/observations` creates a document and Blob media; the create Logic App calls the thumbnail function and the resulting thumbnail URL returns HTTP 200.
- `GET /api/observations/{id}?speciesTag=...` reads the individual document through the GET Logic App.
- The front end renders the gallery, search, sort, detail view and the developer/architecture modal.
- `POST /api/translate` calls Azure AI Translator and returns the translated note (e.g. "Fox at the woodland edge" → "Renard au bord de la forêt").
- The front-end create/detail+translate/edit/delete flow was exercised end-to-end in a Playwright test: 8 cards → create (9) → detail and French translation → edit → delete (8). The same flow is shown in the walkthrough video.
- `PUT /api/observations/{id}` and `DELETE /api/observations/{id}` were exercised through the front end; the delete removed the document and the list returned to eight records.

## Limitations

- No authentication or authorisation layer was added; this matches the CW1 limitation and keeps the demo focused on the cloud-native requirements.
- The UI uses one media asset per observation, although the stored schema has a `mediaAssets` array for future multi-asset support.
- The browser-facing API is a Function App gateway because Logic Apps Consumption callback URLs do not support configurable browser CORS.
- The static website is used instead of Static Web Apps because of the subscription region policy described above.
- The Azure for Students subscription has no App Service Y1/F1 quota; the Function App uses Flex Consumption instead.

## Credits and licences

All eight seed photographs were sourced from iNaturalist under CC0, CC BY or CC BY-NC licences. Full attribution, photo IDs, observation links and licence links are recorded in [CREDITS.md](CREDITS.md). The project code and written material are submitted for COM682 coursework by Yang Dongye (B01089343).

## Demo video

The final walkthrough video (≤ 5 minutes) is submitted separately on Blackboard. It covers the live solution, the architecture and CW1 deviations, full CRUD, the Azure Functions/Translator advanced features, and the CI/CD pipeline.
