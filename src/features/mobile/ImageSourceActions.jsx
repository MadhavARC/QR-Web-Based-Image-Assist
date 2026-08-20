import { useRef } from 'react'
import { Camera, ImagePlus, LoaderCircle } from 'lucide-react'
import Button from '../../components/Button.jsx'

export default function ImageSourceActions({ disabled, uploading, onFiles }) {
  const cameraInput = useRef(null)
  const galleryInput = useRef(null)

  const handleChange = (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (files.length) onFiles(files)
  }

  return (
    <div className="source-actions">
      <input
        ref={cameraInput}
        className="visually-hidden"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleChange}
        tabIndex={-1}
      />
      <input
        ref={galleryInput}
        className="visually-hidden"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        multiple
        onChange={handleChange}
        tabIndex={-1}
      />

      <Button
        className="button--large"
        icon={uploading ? LoaderCircle : Camera}
        disabled={disabled || uploading}
        onClick={() => cameraInput.current?.click()}
      >
        {uploading ? 'Uploading' : 'Take photo'}
      </Button>
      <Button
        className="button--large"
        variant="secondary"
        icon={ImagePlus}
        disabled={disabled || uploading}
        onClick={() => galleryInput.current?.click()}
      >
        Choose images
      </Button>
    </div>
  )
}
