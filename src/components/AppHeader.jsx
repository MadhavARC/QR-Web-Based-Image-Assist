export default function AppHeader({ compact = false, action }) {
  return (
    <header className={`app-header ${compact ? 'app-header--compact' : ''}`}>
      <div className="brand">
        <span>
          <strong>Remote Image Capture</strong>
          {!compact && <small>Secure phone-to-desktop transfer</small>}
        </span>
      </div>
      {action}
    </header>
  )
}
