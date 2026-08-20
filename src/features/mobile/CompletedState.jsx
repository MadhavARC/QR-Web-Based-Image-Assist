import { CheckCircle2, X } from 'lucide-react'
import Button from '../../components/Button.jsx'

export default function CompletedState({ imageCount }) {
  return (
    <main className="completed-state">
      <span className="completed-state__icon"><CheckCircle2 size={34} /></span>
      <span className="eyebrow">Session complete</span>
      <h1>Your images are on the desktop</h1>
      <p>{imageCount} {imageCount === 1 ? 'image has' : 'images have'} been transferred successfully. This upload session is now closed.</p>
      <Button variant="secondary" icon={X} onClick={() => window.close()}>Close page</Button>
      <small>If this page does not close automatically, you can safely close the browser tab.</small>
    </main>
  )
}
