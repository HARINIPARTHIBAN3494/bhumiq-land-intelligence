const API_BASE_URL = 'https://bhumiq-api.onrender.com/api'


export async function getBackendStatus() {
  const response = await fetch(`${API_BASE_URL}/health`)

  if (!response.ok) {
    throw new Error('Backend connection failed')
  }

  return response.json()
}

export async function getDistricts(): Promise<string[]> {
  const response = await fetch(`${API_BASE_URL}/districts`)

  if (!response.ok) {
    throw new Error('Unable to load districts')
  }

  const result = await response.json()
  return result.districts
}

export async function searchLand(data: {
  district: string
  taluk: string
  village: string
  surveyNumber: string
}) {
  const response = await fetch(`${API_BASE_URL}/land-records/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  })

  const result = await response.json()

  if (!response.ok && response.status !== 202) {
    throw new Error(result.message || 'Land search failed')
  }

  return result
}
