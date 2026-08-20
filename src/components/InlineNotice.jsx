import { AlertCircle, Info } from 'lucide-react'

export default function InlineNotice({ tone = 'info', children }) {
  const Icon = tone === 'error' ? AlertCircle : Info
  return (
    <div className={`notice notice--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon size={17} aria-hidden="true" />
      <span>{children}</span>
    </div>
  )
}
