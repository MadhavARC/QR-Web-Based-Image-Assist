import { Check, Circle, Smartphone } from 'lucide-react'

const statusContent = {
  waiting: { label: 'Waiting for phone', Icon: Circle },
  connected: { label: 'Phone connected', Icon: Smartphone },
  completed: { label: 'Capture complete', Icon: Check },
}

export default function StatusPill({ status = 'waiting' }) {
  const { label, Icon } = statusContent[status] || statusContent.waiting
  return (
    <span className={`status-pill status-pill--${status}`}>
      <Icon size={13} strokeWidth={2.4} aria-hidden="true" />
      {label}
    </span>
  )
}
