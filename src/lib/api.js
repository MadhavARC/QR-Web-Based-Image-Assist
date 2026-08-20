import imageCompression from 'browser-image-compression'

const COMPRESSIBLE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

const prepareImage = async (file) => {
  if (!COMPRESSIBLE_TYPES.has(file.type) || file.size <= 3.5 * 1024 * 1024) return file
  return imageCompression(file, {
    maxSizeMB: 3.5,
    maxWidthOrHeight: 2560,
    useWebWorker: true,
    preserveExif: false,
    fileType: file.type,
  })
}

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

  uploadImages: async (sessionId, token, files) => {
    const uploadedImages = []
    let latestSession
    for (const file of files) {
      const formData = new FormData()
      formData.append('images', await prepareImage(file), file.name)
      const result = await fetch(
        `/api/sessions/${sessionId}/images`,
        withToken(token, { method: 'POST', body: formData }),
      ).then(parseResponse)
      uploadedImages.push(...result.images)
      latestSession = result.session
    }
    return { images: uploadedImages, session: latestSession }
  },

  removeImage: (sessionId, token, imageId) =>
    fetch(
      `/api/sessions/${sessionId}/images/${imageId}`,
      withToken(token, { method: 'DELETE' }),
    ).then(parseResponse),

  completeSession: (sessionId, token) =>
    fetch(`/api/sessions/${sessionId}/complete`, withToken(token, { method: 'POST' })).then(parseResponse),
}
