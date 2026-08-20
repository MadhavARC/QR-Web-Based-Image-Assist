import multer from 'multer'
import { fileTypeFromBuffer } from 'file-type'

const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])

export const createUploadMiddleware = ({ maxImageBytes, maxImages }) => multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxImageBytes, files: maxImages },
  fileFilter: (_request, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      callback(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'images'))
      return
    }
    callback(null, true)
  },
}).array('images', maxImages)

export const verifyUploadedImages = async (files = []) => {
  for (const file of files) {
    const detected = await fileTypeFromBuffer(file.buffer)
    const declaredFamily = file.mimetype === 'image/heif' ? 'image/heic' : file.mimetype
    const detectedFamily = detected?.mime === 'image/heif' ? 'image/heic' : detected?.mime
    if (!detected || !allowedMimeTypes.has(detected.mime) || declaredFamily !== detectedFamily) {
      const error = new Error('One or more files are not valid supported images.')
      error.status = 415
      error.code = 'INVALID_IMAGE_CONTENT'
      throw error
    }
  }
}
