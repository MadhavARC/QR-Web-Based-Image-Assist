import crypto from 'node:crypto'
import session from 'express-session'
import passport from 'passport'
import { Strategy as GitHubStrategy } from 'passport-github2'

const SESSION_COOKIE = 'capture.sid'
const SESSION_DURATION_MS = 8 * 60 * 60 * 1000

const publicUser = (profile) => ({
  id: profile.id,
  username: profile.username,
  displayName: profile.displayName || profile.username,
  avatarUrl: profile.photos?.[0]?.value || '',
  profileUrl: profile.profileUrl || `https://github.com/${profile.username}`,
})

export const installAuth = (app, authConfig, sessionStore) => {
  const enabled = Boolean(
    authConfig.clientId && authConfig.clientSecret && authConfig.callbackUrl,
  )
  const sessionSecret = authConfig.sessionSecret || crypto.randomBytes(32).toString('hex')

  if (enabled && !authConfig.sessionSecret) {
    console.warn('SESSION_SECRET is not configured; login sessions will reset when the server restarts.')
  }

  app.use(session({
    name: SESSION_COOKIE,
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    ...(sessionStore ? { store: sessionStore } : {}),
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: 'auto',
      maxAge: SESSION_DURATION_MS,
    },
  }))
  app.use(passport.initialize())
  app.use(passport.session())

  passport.serializeUser((user, done) => done(null, user))
  passport.deserializeUser((user, done) => done(null, user))

  if (enabled) {
    passport.use(new GitHubStrategy({
      clientID: authConfig.clientId,
      clientSecret: authConfig.clientSecret,
      callbackURL: authConfig.callbackUrl,
      state: true,
    }, (_accessToken, _refreshToken, profile, done) => {
      const user = publicUser(profile)
      if (
        authConfig.allowedUsers.length > 0
        && !authConfig.allowedUsers.includes(user.username.toLowerCase())
      ) {
        done(null, false, { message: 'This GitHub account is not permitted.' })
        return
      }
      done(null, user)
    }))
  }

  const unavailable = (_request, response) => {
    response.status(503).json({
      error: {
        code: 'GITHUB_AUTH_NOT_CONFIGURED',
        message: 'GitHub login is not configured on this server.',
      },
    })
  }

  app.get('/api/auth/me', (request, response) => {
    response.json({ enabled, user: request.user || null })
  })

  app.get(
    '/api/auth/github',
    enabled
      ? passport.authenticate('github', { scope: [], session: true })
      : unavailable,
  )

  app.get(
    '/api/auth/github/callback',
    enabled
      ? passport.authenticate('github', {
        failureRedirect: '/?auth=failed',
        failureMessage: true,
        session: true,
      })
      : unavailable,
    (_request, response) => response.redirect('/?auth=success'),
  )

  app.post('/api/auth/logout', (request, response, next) => {
    request.logout((logoutError) => {
      if (logoutError) {
        next(logoutError)
        return
      }
      request.session.destroy((sessionError) => {
        if (sessionError) {
          next(sessionError)
          return
        }
        response.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: 'lax', secure: 'auto' })
        response.status(204).end()
      })
    })
  })

  const requireUser = (request, response, next) => {
    if (!enabled) {
      unavailable(request, response)
      return
    }
    if (!request.isAuthenticated()) {
      response.status(401).json({
        error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with GitHub to continue.' },
      })
      return
    }
    next()
  }

  return { enabled, requireUser }
}
