import { createAzure } from '@ai-sdk/azure'

export function getAzureModel() {
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT
  const apiKey = process.env.AZURE_OPENAI_API_KEY
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT || 'gpt-4o'

  if (!endpoint || !apiKey) {
    throw new Error('Azure OpenAI credentials not configured. Set AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_API_KEY.')
  }

  // Soporta tanto *.openai.azure.com como *.cognitiveservices.azure.com
  const baseEndpoint = endpoint.endsWith('/') ? endpoint.slice(0, -1) : endpoint
  const baseURL = `${baseEndpoint}/openai/deployments`

  const azure = createAzure({
    baseURL,
    apiKey,
    apiVersion: '2024-12-01-preview',
  })

  return azure(deployment)
}

export const USE_MOCK = process.env.USE_MOCK_AI === 'true'
