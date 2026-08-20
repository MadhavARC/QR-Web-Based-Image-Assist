import { Trash2 } from 'lucide-react'
import { formatBytes } from '../../lib/format.js'

export default function MobileImageList({ images, removingId, onRemove }) {
  if (!images.length) return null

  return (
    <section className="mobile-images" aria-labelledby="mobile-images-heading">
      <div className="section-heading">
        <h2 id="mobile-images-heading">Uploaded images</h2>
        <span>{images.length}</span>
      </div>
      <div className="mobile-image-grid">
        {images.map((image, index) => (
          <article className="mobile-image" key={image.id}>
            <img src={image.url} alt={`Uploaded capture ${index + 1}`} />
            <div>
              <strong>Image {index + 1}</strong>
              <small>{formatBytes(image.size)}</small>
            </div>
            <button
              className="icon-button icon-button--danger"
              aria-label={`Remove image ${index + 1}`}
              disabled={removingId === image.id}
              onClick={() => onRemove(image.id)}
            >
              <Trash2 size={17} />
            </button>
          </article>
        ))}
      </div>
    </section>
  )
}
