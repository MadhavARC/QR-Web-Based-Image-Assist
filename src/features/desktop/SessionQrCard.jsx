import { useState } from 'react'
import { Check, Copy, QrCode, Smartphone } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import Button from '../../components/Button.jsx'
import StatusPill from '../../components/StatusPill.jsx'

export default function SessionQrCard({ mobileUrl, status }) {
  const [copied, setCopied] = useState(false)

  const copyLink = async () => {
    await navigator.clipboard.writeText(mobileUrl)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <section className="card qr-card" aria-labelledby="connect-phone-heading">
      <div className="card__header">
        <span className="step-number">1</span>
        <div>
          <h2 id="connect-phone-heading">Connect your phone</h2>
          <p>Scan this code with your phone camera.</p>
        </div>
      </div>

      <div className="qr-card__body">
        <div className="qr-frame">
          <QRCodeSVG
            value={mobileUrl}
            size={208}
            level="M"
            marginSize={1}
            title="Mobile capture session QR code"
          />
        </div>
        <div className="qr-card__instructions">
          <StatusPill status={status} />
          <ol>
            <li><Smartphone size={16} /> Open the camera on your phone</li>
            <li><QrCode size={16} /> Point it at the QR code</li>
            <li><Check size={16} /> Open the link that appears</li>
          </ol>
          <Button variant="secondary" icon={copied ? Check : Copy} onClick={copyLink}>
            {copied ? 'Link copied' : 'Copy mobile link'}
          </Button>
        </div>
      </div>
      <p className="privacy-note">This code is private to the current session and expires automatically.</p>
    </section>
  )
}
