const env = import.meta.env;

const trimSlash = (value) => String(value || '').replace(/\/+$/, '');

export const config = {
  apiBase: trimSlash(env.VITE_API_BASE),
  subscriptionId: env.VITE_SUBSCRIPTION_ID || '',
  resourceGroup: env.VITE_RESOURCE_GROUP || 'wildwatch-cw2-rg',
  region: env.VITE_REGION || 'francecentral',
  storageAccount: env.VITE_STORAGE_ACCOUNT || '',
  cosmosAccount: env.VITE_COSMOS_ACCOUNT || '',
  functionApp: env.VITE_FUNCTION_APP || '',
  translatorName: env.VITE_TRANSLATOR_NAME || '',
  frontendHost: env.VITE_FRONTEND_HOST || '',
  logicApps: {
    create: env.VITE_LOGIC_CREATE_NAME || 'wildwatch-create',
    list: env.VITE_LOGIC_LIST_NAME || 'wildwatch-list',
    get: env.VITE_LOGIC_GET_NAME || 'wildwatch-get',
    update: env.VITE_LOGIC_UPDATE_NAME || 'wildwatch-update',
    delete: env.VITE_LOGIC_DELETE_NAME || 'wildwatch-delete'
  }
};

export const observationsUrl = `${config.apiBase}/observations`;
export const translateUrl = `${config.apiBase}/translate`;
