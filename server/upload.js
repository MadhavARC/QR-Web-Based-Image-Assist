import fs from 'node:fs'
import path from 'node:path'
import multer from 'multer'
import { nanoid } from 'nanoid'
import { fileTypeFromFile } from 'file-type'

const safeExtensions = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/heic', '.heic'],
  ['image/heif', '.heif'],
])

export const createUploadMiddleware = ({ uploadRoot, maxImageBytes, maxImages }) => {
  const storage = multer.diskStorage({
    destination: (request, _file, callback) => {
      const sessionDirectory = path.join(uploadRoot, request.captureSession.id)
      fs.mkdirSync(sessionDirectory, { recursive: true })
      callback(null, sessionDirectory)
    },
    filename: (_request, file, callback) => {
      callback(null, `${nanoid(18)}${safeExtensions.get(file.mimetype) || '.jpg'}`)
    },
  })

  return multer({
    storage,
    limits: { fileSize: maxImageBytes, files: maxImages },
    fileFilter: (_request, file, callback) => {
      if (!safeExtensions.has(file.mimetype)) {
        callback(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'images'))
        return
      }
      callback(null, true)
    },
  }).array('images', maxImages)
}

export const removeUploadedFiles = async (files = []) => {
  await Promise.all(files.map((file) => fs.promises.unlink(file.path).catch(() => undefined)))
}

export const verifyUploadedImages = async (files = []) => {
  const allowed = new Set(safeExtensions.keys())
  for (const file of files) {
    const detected = await fileTypeFromFile(file.path)
    const declaredFamily = file.mimetype === 'image/heif' ? 'image/heic' : file.mimetype
    const detectedFamily = detected?.mime === 'image/heif' ? 'image/heic' : detected?.mime
    if (!detected || !allowed.has(detected.mime) || declaredFamily !== detectedFamily) {
      const error = new Error('One or more files are not valid supported images.')
      error.status = 415
      error.code = 'INVALID_IMAGE_CONTENT'
      throw error
    }
  }
}
