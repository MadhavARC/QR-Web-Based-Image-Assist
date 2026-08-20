import { Download, Image, Images } from 'lucide-react'
import { formatBytes, formatTime } from '../../lib/format.js'

export default function DesktopGallery({ images, status }) {
  return (
    <section className="card gallery-card" aria-labelledby="received-images-heading">
      <div className="card__header card__header--split">
        <div className="card__title-group">
          <span className="step-number">2</span>
          <div>
            <h2 id="received-images-heading">Received images</h2>
            <p>New captures appear here automatically.</p>
          </div>
        </div>
        <span className="image-count"><Images size={15} /> {images.length} {images.length === 1 ? 'image' : 'images'}</span>
      </div>

      {images.length === 0 ? (
        <div className="gallery-empty">
          <span><Image size={26} strokeWidth={1.7} /></span>
          <h3>No images received yet</h3>
          <p>{status === 'connected' ? 'The phone is connected. Take a photo to begin.' : 'Connect a phone using the QR code to begin.'}</p>
        </div>
      ) : (
        <div className="desktop-grid">
          {images.map((image, index) => (
            <article className="desktop-image" key={image.id}>
              <img src={image.url} alt={`Received capture ${index + 1}`} />
              <div className="desktop-image__meta">
                <span>
                  <strong>Image {index + 1}</strong>
                  <small>{formatBytes(image.size)} · {formatTime(image.createdAt)}</small>
                </span>
                <a className="icon-button" href={image.url} download={image.name} aria-label={`Download image ${index + 1}`}>
                  <Download size={16} />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
