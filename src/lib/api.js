const parseResponse = async (response) => {
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(body.error?.message || 'The request could not be completed.')
  }
  return body
}

const withToken = (token, options = {}) => ({
  ...options,
  headers: {
    ...options.headers,
    'x-session-token': token,
  },
})

export const captureApi = {
  createSession: () => fetch('/api/sessions', { method: 'POST' }).then(parseResponse),

  getSession: (sessionId, token) =>
    fetch(`/api/sessions/${sessionId}`, withToken(token)).then(parseResponse),

  connectMobile: (sessionId, token) =>
    fetch(`/api/sessions/${sessionId}/connect`, withToken(token, { method: 'POST' })).then(parseResponse),

  uploadImages: (sessionId, token, files) => {
    const formData = new FormData()
    files.forEach((file) => formData.append('images', file))
    return fetch(
      `/api/sessions/${sessionId}/images`,
      withToken(token, { method: 'POST', body: formData }),
    ).then(parseResponse)
  },

  removeImage: (sessionId, token, imageId) =>
    fetch(
      `/api/sessions/${sessionId}/images/${imageId}`,
      withToken(token, { method: 'DELETE' }),
    ).then(parseResponse),

  completeSession: (sessionId, token) =>
    fetch(`/api/sessions/${sessionId}/complete`, withToken(token, { method: 'POST' })).then(parseResponse),
}
