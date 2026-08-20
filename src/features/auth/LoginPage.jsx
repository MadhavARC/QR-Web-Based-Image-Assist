import { AlertCircle, LockKeyhole } from 'lucide-react'
import { FaGithub } from 'react-icons/fa'
import { useSearchParams } from 'react-router-dom'
import AppHeader from '../../components/AppHeader.jsx'

export default function LoginPage({ authEnabled }) {
  const [searchParams] = useSearchParams()
  const failed = searchParams.get('auth') === 'failed'

  return (
    <div className="login-page">
      <AppHeader compact />
      <main className="login-main">
        <section className="login-card">
          <span className="login-card__icon"><LockKeyhole size={24} /></span>
          <span className="eyebrow">Protected desktop access</span>
          <h1>Sign in to start a capture session</h1>
          <p>Use your GitHub account to access the desktop workspace. Mobile capture links remain private and do not require a GitHub login.</p>

          {failed && (
            <div className="login-error" role="alert">
              <AlertCircle size={16} />
              GitHub authentication was cancelled or the account is not permitted.
            </div>
          )}

          {authEnabled ? (
            <a className="github-login" href="/api/auth/github">
              <FaGithub size={19} aria-hidden="true" />
              Continue with GitHub
            </a>
          ) : (
            <div className="login-setup">
              <strong>GitHub login needs configuration</strong>
              <span>Add the GitHub OAuth client ID, client secret, callback URL, and session secret to the server environment.</span>
            </div>
          )}

          <div className="login-trust">
            <LockKeyhole size={14} />
            <span>The app requests only your public GitHub identity. Repository access is not requested.</span>
          </div>
        </section>
      </main>
    </div>
  )
}
