import { useEffect, useState } from 'react'
import { Logo } from '../components/Logo'
import { YarnBall } from '../components/three/YarnBall'
import { PasswordInput } from '../components/PasswordInput'
import { PhoneInput } from '../components/PhoneInput'
import { LocationFields } from '../components/LocationFields'
import { ArrowLeftIcon } from '../components/Icons'
import { useAuth } from '../context/AuthContext'
import { Link, useRouter } from '../context/RouterContext'
import { useToast } from '../context/ToastContext'
import { useMotionPreference } from '../hooks/useMotionPreference'
import { usePerformanceTier } from '../hooks/usePerformanceTier'
import { validateInternationalPhone } from '../utils/validation'
import './AuthPage.css'

/**
 * AuthPage — Petnook V5.5 Motion Playground Split-Screen Authentication
 *
 * Character privacy guarantee:
 * Animations react ONLY to non-sensitive focus state ('idle' | 'attentive' | 'privacy' | 'error').
 * Password characters, lengths, keystrokes, and credentials are NEVER passed to the character scene.
 */
export function AuthPage() {
  const { searchParams, navigate } = useRouter()
  const { isAuthenticated, login, register } = useAuth()
  const { showToast } = useToast()
  const { reducedMotion } = useMotionPreference()
  const perf = usePerformanceTier(reducedMotion)

  const mode = searchParams.get('mode') === 'register' ? 'register' : 'login'
  const nextPath = searchParams.get('next') || '/'
  const safeNext = nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '/'

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [regionCode, setRegionCode] = useState('')
  const [cityId, setCityId] = useState('')
  const [country, setCountry] = useState('')
  const [countryCode, setCountryCode] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [focusArea, setFocusArea] = useState('idle') // 'idle' | 'attentive' | 'privacy'

  useEffect(() => {
    if (isAuthenticated) {
      navigate(safeNext, { replace: true })
    }
  }, [isAuthenticated, safeNext, navigate])

  const switchMode = (nextMode) => {
    setError('')
    setFocusArea('idle')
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
        ...(regionCode ? { regionCode } : {}),
        ...(cityId ? { cityId, locationId: cityId } : {}),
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

  const characterState = error ? 'error' : focusArea
  const characterImg =
    mode === 'login' ? '/assets/v5/hero-puppy.jpg' : '/assets/v5/hero-kitten.jpg'

  return (
    <div className={`mp-auth ${mode === 'register' ? 'mp-auth--register' : ''}`}>
      {/* LEFT: Signature Red Motion Playground Brand & Reactive Character Stage */}
      <aside className="mp-auth__stage" aria-label="Petnook welcome">
        <div className="mp-auth__stage-top">
          <Link to="/" className="mp-auth__brand" aria-label="Petnook home">
            <Logo tone="on-red" />
          </Link>
        </div>

        <div className="mp-auth__stage-copy">
          <h2 className="mp-auth__hero-title">
            {mode === 'login' ? (
              <>
                Welcome back,
                <br />
                friend.
              </>
            ) : (
              <>
                Let&apos;s find
                <br />
                your friend.
              </>
            )}
          </h2>
          {characterState === 'privacy' && (
            <p className="mp-auth__privacy-note" aria-live="polite">
              Don&apos;t worry — I&apos;m looking away while you type your password.
            </p>
          )}
        </div>

        <div
          className={`mp-auth__character-wrap ${reducedMotion ? 'is-reduced' : `is-${characterState}`}`.trim()}
          data-character-state={characterState}
          aria-hidden="true"
        >
          <div className="mp-auth__yarn">
            <YarnBall
              enabled={perf.webglSupported && !reducedMotion}
              maxDpr={perf.maxDpr}
              enableShadows={false}
              size={84}
            />
          </div>
          <img
            src={characterImg}
            alt=""
            className="mp-auth__character-img"
            fetchPriority="high"
          />
        </div>
      </aside>

      {/* RIGHT: Pure White Authentication Form */}
      <main id="main-content" className="mp-auth__panel">
        <div className={`mp-auth__form-wrap ${mode === 'register' ? 'mp-auth__form-wrap--register' : ''}`}>
          <div className="mp-auth__mobile-brand">
            <Link to="/" aria-label="Petnook home">
              <Logo tone="on-white" size="sm" />
            </Link>
          </div>

          <h1 className="mp-auth__title">
            {mode === 'login' ? 'Log in' : 'Create your account'}
          </h1>
          <p className="mp-auth__subtitle">
            {mode === 'login'
              ? 'Access your saved pets, messages, listings, and applications.'
              : 'Join Petnook to adopt, rehome, and connect safely worldwide.'}
          </p>

          <div className="mp-auth__tabs" role="tablist" aria-label="Account access">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`mp-auth__tab ${mode === 'login' ? 'is-active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`mp-auth__tab ${mode === 'register' ? 'is-active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className={`mp-auth__form ${mode === 'register' ? 'mp-auth__form--register' : ''}`}>
            {mode === 'register' ? (
              <>
                <div className="mp-auth__row">
                  <div className="field">
                    <label htmlFor="auth-name">Full name</label>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onFocus={() => setFocusArea('attentive')}
                      onBlur={() => setFocusArea('idle')}
                      placeholder="Your name"
                      autoComplete="name"
                      required
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="auth-email">Email</label>
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onFocus={() => setFocusArea('attentive')}
                      onBlur={() => setFocusArea('idle')}
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                    />
                  </div>
                </div>

                <div
                  className="field"
                  onFocusCapture={() => setFocusArea('privacy')}
                  onBlurCapture={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setFocusArea('idle')
                    }
                  }}
                >
                  <label htmlFor="auth-password">Password</label>
                  <PasswordInput
                    id="auth-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    required
                  />
                </div>

                <LocationFields
                  idPrefix="auth-loc"
                  city={city}
                  region={region}
                  regionCode={regionCode}
                  country={country}
                  countryCode={countryCode}
                  onChange={(patch) => {
                    if ('city' in patch) setCity(patch.city)
                    if ('region' in patch) setRegion(patch.region)
                    if ('regionCode' in patch) setRegionCode(patch.regionCode)
                    if ('cityId' in patch) setCityId(patch.cityId)
                    if ('country' in patch) setCountry(patch.country)
                    if ('countryCode' in patch) setCountryCode(patch.countryCode)
                  }}
                  rowSlot={
                    <PhoneInput
                      id="auth-phone"
                      label="Phone number *"
                      value={phone}
                      onChange={setPhone}
                      countryCode={countryCode}
                      allowLegacy={false}
                      required
                    />
                  }
                />
              </>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="auth-email">Email</label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onFocus={() => setFocusArea('attentive')}
                    onBlur={() => setFocusArea('idle')}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>

                <div
                  className="field"
                  onFocusCapture={() => setFocusArea('privacy')}
                  onBlurCapture={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setFocusArea('idle')
                    }
                  }}
                >
                  <label htmlFor="auth-password">Password</label>
                  <PasswordInput
                    id="auth-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your password"
                    autoComplete="current-password"
                    required
                  />
                </div>
              </>
            )}

            {error && (
              <p className="field-error mp-auth__error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="mp-btn mp-btn--primary mp-btn--lg mp-auth__submit"
              disabled={submitting}
            >
              {submitting
                ? mode === 'login'
                  ? 'Logging in…'
                  : 'Creating account…'
                : mode === 'login'
                  ? 'Log in'
                  : 'Create account'}
            </button>
          </form>

          <p className="mp-auth__switch">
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
                  Log in
                </button>
              </>
            )}
          </p>

          <Link to="/" className="mp-auth__browse-link">
            <ArrowLeftIcon size={15} />
            <span>Continue browsing</span>
          </Link>
        </div>
      </main>
    </div>
  )
}
