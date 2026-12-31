import { useEffect, useState } from 'react'
import { Header } from '../components/Header'
import { PasswordInput } from '../components/PasswordInput'
import { PhoneInput } from '../components/PhoneInput'
import { LocationFields } from '../components/LocationFields'
import { useAuth } from '../context/AuthContext'
import { useRouter } from '../context/RouterContext'
import { useToast } from '../context/ToastContext'
import { validateInternationalPhone } from '../utils/validation'
import './SecondaryPages.css'

export function AuthPage() {
  const { searchParams, navigate } = useRouter()
  const { isAuthenticated, login, register } = useAuth()
  const { showToast } = useToast()

  const mode = searchParams.get('mode') === 'register' ? 'register' : 'login'
  const nextPath = searchParams.get('next') || '/'
  const safeNext = nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/'

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [country, setCountry] = useState('')
  const [countryCode, setCountryCode] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (isAuthenticated) {
      navigate(safeNext, { replace: true })
    }
  }, [isAuthenticated, safeNext, navigate])

  const switchMode = (nextMode) => {
    setError('')
    const params = new URLSearchParams()
    params.set('mode', nextMode)
    if (safeNext !== '/') params.set('next', safeNext)
    navigate(`/auth?${params.toString()}`, { replace: true })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (mode === 'login') {
      if (!email.trim() || !password) {
        setError('Please enter your email and password.')
        return
      }
      setSubmitting(true)
      try {
        await login(email.trim(), password)
        showToast('Welcome back to Petnook.', 'success', 2800)
        navigate(safeNext, { replace: true })
      } catch (err) {
        setError(err.message || 'Sign in failed. Please check your credentials.')
      } finally {
        setSubmitting(false)
      }
      return
    }

    // Registration validation matching userSchema.js
    if (name.trim().length < 3) {
      setError('Full name must be at least 3 characters.')
      return
    }
    if (!email.trim().includes('@')) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (!validateInternationalPhone(phone, { allowLegacy: false })) {
      setError('Please select your country code and enter a valid international phone number (e.g. +44 7911 123456).')
      return
    }
    if (city.trim().length < 2) {
      setError('City must be at least 2 characters.')
      return
    }

    setSubmitting(true)
    try {
      await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim(),
        city: city.trim(),
        ...(region.trim() ? { region: region.trim() } : {}),
        ...(country.trim() ? { country: country.trim() } : {}),
        ...(countryCode ? { countryCode } : {}),
      })
      showToast('Account created! Please sign in.', 'success', 3600)
      switchMode('login')
      setPassword('')
    } catch (err) {
      setError(err.message || 'Could not create account. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page auth-page--midnight">
      <Header variant="midnight" />

      <main id="main-content" className="auth-main">
        <div className="auth-split">
          <div className="auth-scene" aria-hidden="true">
            <img
              src="/assets/v4/auth-paper-boat.jpg"
              alt=""
              className="auth-scene__img"
            />
          </div>

          <div className="auth-card paper-surface">
            <span className="auth-card__fold" aria-hidden="true" />
            <h1 className="auth-card__title">
              {mode === 'login' ? 'Welcome back' : 'Join petnook'}
            </h1>

            <div className="auth-tabs auth-tabs--underline" role="tablist" aria-label="Account access">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={`auth-tab ${mode === 'login' ? 'is-active' : ''}`}
                onClick={() => switchMode('login')}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`auth-tab ${mode === 'register' ? 'is-active' : ''}`}
                onClick={() => switchMode('register')}
              >
                Create account
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {mode === 'register' && (
                <div className="field">
                  <label htmlFor="auth-name">Full name</label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                    required
                  />
                </div>
              )}

              <div className="field">
                <label htmlFor="auth-email">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="auth-password">Password</label>
                <PasswordInput
                  id="auth-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                />
              </div>

              {mode === 'register' && (
                <>
                  <PhoneInput
                    id="auth-phone"
                    label="Phone number *"
                    value={phone}
                    onChange={setPhone}
                    allowLegacy={false}
                    required
                    hint="Include your country calling code (stored in E.164 format)."
                  />
                  <LocationFields
                    idPrefix="auth-loc"
                    city={city}
                    region={region}
                    country={country}
                    countryCode={countryCode}
                    onChange={(patch) => {
                      if ('city' in patch) setCity(patch.city)
                      if ('region' in patch) setRegion(patch.region)
                      if ('country' in patch) setCountry(patch.country)
                      if ('countryCode' in patch) setCountryCode(patch.countryCode)
                    }}
                  />
                </>
              )}

              {error && (
                <p className="field-error" role="alert" style={{ marginBottom: '14px' }}>
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="btn-primary"
                disabled={submitting}
                style={{ width: '100%', padding: '14px 24px', marginTop: '4px' }}
              >
                {submitting
                  ? mode === 'login'
                    ? 'Signing in…'
                    : 'Creating account…'
                  : mode === 'login'
                    ? 'Sign in'
                    : 'Create account'}
              </button>
            </form>

            <p className="auth-card__switch">
              {mode === 'login' ? (
                <>
                  New to Petnook?{' '}
                  <button type="button" onClick={() => switchMode('register')}>
                    Create account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button type="button" onClick={() => switchMode('login')}>
                    Sign in
                  </button>
                </>
              )}
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
