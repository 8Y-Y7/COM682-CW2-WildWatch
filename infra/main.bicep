@description('Azure region for all resources. France Central is permitted by the Azure for Students region policy.')
param location string = 'francecentral'

@description('Azure region for the Function App. Defaults to the main region; override if the subscription has no App Service quota there.')
param functionLocation string = location

@description('Suffix used to make resource names unique (student number).')
param suffix string = 'b01089343'

var storageName = toLower('wildwatch${suffix}')
var cosmosName = toLower('wildwatch-cosmos-${suffix}')
var functionName = toLower('wildwatch-fn-${suffix}')
var translatorName = toLower('wildwatch-translator-${suffix}')
var functionPlanName = '${functionName}-plan'
var functionIdentityName = '${functionName}-id'

var databaseName = 'wildwatch'
var containerName = 'observations'
var mediaContainerName = 'observation-media'
var thumbnailContainerName = 'thumbnails'
var deploymentContainerName = 'function-releases'
var workerRuntimeVersion = '3.11'

var storageBlobDataOwnerRoleId = 'b7e6dc6d-f1e8-4753-8033-0f276bb0955b'
var storageBlobDataContributorRoleId = 'ba92f5b4-2d11-453d-a403-e96b0029c9fe'
var storageQueueDataContributorRoleId = '974c5e8b-45b9-4653-ba55-5f855dd0fb88'
var storageTableDataContributorRoleId = '0a9a7e1f-b9d0-4cc4-a60d-0319b160aaa3'

var logicCreateName = 'wildwatch-create'
var logicListName = 'wildwatch-list'
var logicGetName = 'wildwatch-get'
var logicUpdateName = 'wildwatch-update'
var logicDeleteName = 'wildwatch-delete'

var storageKey = storage.listKeys().keys[0].value
var storageConnectionString = 'DefaultEndpointsProtocol=https;AccountName=${storageName};AccountKey=${storageKey};EndpointSuffix=${environment().suffixes.storage}'

var cosmosKey = cosmos.listKeys().primaryMasterKey
var translatorKey = translator.listKeys().key1

var connectionValues = {
  azureblob: {
    id: subscriptionResourceId('Microsoft.Web/locations/managedApis', location, 'azureblob')
    connectionId: resourceId('Microsoft.Web/connections', 'wildwatch-blob')
    connectionName: 'wildwatch-blob'
  }
  documentdb: {
    id: subscriptionResourceId('Microsoft.Web/locations/managedApis', location, 'documentdb')
    connectionId: resourceId('Microsoft.Web/connections', 'wildwatch-cosmos')
    connectionName: 'wildwatch-cosmos'
  }
}

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageName
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  properties: {
    allowBlobPublicAccess: true
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    accessTier: 'Hot'
  }
}

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: storage
  name: 'default'
}

resource mediaContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: mediaContainerName
  properties: {
    publicAccess: 'Blob'
  }
}

resource thumbnailContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: thumbnailContainerName
  properties: {
    publicAccess: 'Blob'
  }
}

resource deploymentContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: deploymentContainerName
  properties: {
    publicAccess: 'None'
  }
}

resource cosmos 'Microsoft.DocumentDB/databaseAccounts@2023-11-15' = {
  name: cosmosName
  location: location
  kind: 'GlobalDocumentDB'
  properties: {
    databaseAccountOfferType: 'Standard'
    locations: [
      {
        locationName: location
        failoverPriority: 0
      }
    ]
    consistencyPolicy: {
      defaultConsistencyLevel: 'Session'
    }
    capabilities: [
      {
        name: 'EnableServerless'
      }
    ]
    enableFreeTier: false
  }
}

resource cosmosDatabase 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2023-11-15' = {
  parent: cosmos
  name: databaseName
  properties: {
    resource: {
      id: databaseName
    }
  }
}

resource cosmosContainer 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2023-11-15' = {
  parent: cosmosDatabase
  name: containerName
  properties: {
    resource: {
      id: containerName
      partitionKey: {
        paths: [
          '/speciesTag'
        ]
        kind: 'Hash'
        version: 2
      }
    }
  }
}

resource translator 'Microsoft.CognitiveServices/accounts@2023-05-01' = {
  name: translatorName
  location: location
  kind: 'TextTranslation'
  sku: {
    name: 'F0'
  }
  properties: {
    publicNetworkAccess: 'Enabled'
  }
}

resource functionIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: functionIdentityName
  location: location
}

resource roleAssignmentBlobDataOwner 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storage.id, functionIdentity.id, storageBlobDataOwnerRoleId)
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', storageBlobDataOwnerRoleId)
    principalId: functionIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource roleAssignmentBlobDataContributor 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storage.id, functionIdentity.id, storageBlobDataContributorRoleId)
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', storageBlobDataContributorRoleId)
    principalId: functionIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource roleAssignmentQueueDataContributor 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storage.id, functionIdentity.id, storageQueueDataContributorRoleId)
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', storageQueueDataContributorRoleId)
    principalId: functionIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource roleAssignmentTableDataContributor 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storage.id, functionIdentity.id, storageTableDataContributorRoleId)
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', storageTableDataContributorRoleId)
    principalId: functionIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource functionPlan 'Microsoft.Web/serverfarms@2024-04-01' = {
  name: functionPlanName
  location: functionLocation
  sku: {
    name: 'FC1'
    tier: 'FlexConsumption'
  }
  kind: 'functionapp'
  properties: {
    reserved: true
  }
}

resource functionApp 'Microsoft.Web/sites@2024-04-01' = {
  name: functionName
  location: functionLocation
  kind: 'functionapp,linux'
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${functionIdentity.id}': {}
    }
  }
  properties: {
    serverFarmId: functionPlan.id
    httpsOnly: true
    siteConfig: {
      minTlsVersion: '1.2'
      cors: {
        allowedOrigins: [
          '*'
        ]
        supportCredentials: false
      }
    }
    functionAppConfig: {
      deployment: {
        storage: {
          type: 'blobContainer'
          value: '${storage.properties.primaryEndpoints.blob}${deploymentContainerName}'
          authentication: {
            type: 'UserAssignedIdentity'
            userAssignedIdentityResourceId: functionIdentity.id
          }
        }
      }
      scaleAndConcurrency: {
        maximumInstanceCount: 40
        instanceMemoryMB: 2048
      }
      runtime: {
        name: 'python'
        version: workerRuntimeVersion
      }
    }
  }
  dependsOn: [
    deploymentContainer
    roleAssignmentBlobDataOwner
    roleAssignmentBlobDataContributor
    roleAssignmentQueueDataContributor
    roleAssignmentTableDataContributor
  ]
}

resource functionAppSettings 'Microsoft.Web/sites/config@2024-04-01' = {
  parent: functionApp
  name: 'appsettings'
  properties: {
    AzureWebJobsStorage__accountName: storage.name
    AzureWebJobsStorage__credential: 'managedidentity'
    AzureWebJobsStorage__clientId: functionIdentity.properties.clientId
    MEDIA_STORAGE_CONNECTION: storageConnectionString
    MEDIA_CONTAINER: mediaContainerName
    THUMBNAIL_CONTAINER: thumbnailContainerName
    TRANSLATOR_KEY: translatorKey
    TRANSLATOR_REGION: location
    TRANSLATOR_ENDPOINT: 'https://api.cognitive.microsofttranslator.com'
  }
}

resource blobConnection 'Microsoft.Web/connections@2016-06-01' = {
  name: 'wildwatch-blob'
  location: location
  properties: {
    api: {
      id: subscriptionResourceId('Microsoft.Web/locations/managedApis', location, 'azureblob')
    }
    displayName: 'WildWatch Blob Storage'
    parameterValues: {
      accountName: storageName
      accessKey: storageKey
    }
  }
}

resource cosmosConnection 'Microsoft.Web/connections@2016-06-01' = {
  name: 'wildwatch-cosmos'
  location: location
  properties: {
    api: {
      id: subscriptionResourceId('Microsoft.Web/locations/managedApis', location, 'documentdb')
    }
    displayName: 'WildWatch Cosmos DB'
    parameterValues: {
      databaseAccount: cosmosName
      accessKey: cosmosKey
    }
  }
}

resource createWorkflow 'Microsoft.Logic/workflows@2019-05-01' = {
  name: logicCreateName
  location: location
  properties: {
    state: 'Enabled'
    definition: loadJsonContent('logic/create.json')
    parameters: {
      '$connections': {
        value: connectionValues
      }
      storageBaseUrl: {
        value: 'https://${storageName}.blob.${environment().suffixes.storage}'
      }
      functionBaseUrl: {
        value: 'https://${functionName}.azurewebsites.net/api'
      }
    }
  }
  dependsOn: [
    blobConnection
    cosmosConnection
    functionApp
  ]
}

resource listWorkflow 'Microsoft.Logic/workflows@2019-05-01' = {
  name: logicListName
  location: location
  properties: {
    state: 'Enabled'
    definition: loadJsonContent('logic/list.json')
    parameters: {
      '$connections': {
        value: connectionValues
      }
    }
  }
  dependsOn: [
    blobConnection
    cosmosConnection
  ]
}

resource getWorkflow 'Microsoft.Logic/workflows@2019-05-01' = {
  name: logicGetName
  location: location
  properties: {
    state: 'Enabled'
    definition: loadJsonContent('logic/get.json')
    parameters: {
      '$connections': {
        value: connectionValues
      }
    }
  }
  dependsOn: [
    blobConnection
    cosmosConnection
  ]
}

resource updateWorkflow 'Microsoft.Logic/workflows@2019-05-01' = {
  name: logicUpdateName
  location: location
  properties: {
    state: 'Enabled'
    definition: loadJsonContent('logic/update.json')
    parameters: {
      '$connections': {
        value: connectionValues
      }
    }
  }
  dependsOn: [
    blobConnection
    cosmosConnection
  ]
}

resource deleteWorkflow 'Microsoft.Logic/workflows@2019-05-01' = {
  name: logicDeleteName
  location: location
  properties: {
    state: 'Enabled'
    definition: loadJsonContent('logic/delete.json')
    parameters: {
      '$connections': {
        value: connectionValues
      }
    }
  }
  dependsOn: [
    blobConnection
    cosmosConnection
  ]
}

output resourceGroupName string = resourceGroup().name
output location string = location
output subscriptionId string = subscription().subscriptionId
output storageAccountName string = storage.name
output storageBlobEndpoint string = storage.properties.primaryEndpoints.blob
output cosmosAccountName string = cosmos.name
output cosmosEndpoint string = cosmos.properties.documentEndpoint
output cosmosDatabaseName string = databaseName
output cosmosContainerName string = containerName
output functionAppName string = functionApp.name
output functionAppHost string = 'https://${functionApp.properties.defaultHostName}'
output frontendHosting string = 'Azure Storage static website ($web)'
output translatorName string = translator.name
output logicAppNames array = [
  logicCreateName
  logicListName
  logicGetName
  logicUpdateName
  logicDeleteName
]
