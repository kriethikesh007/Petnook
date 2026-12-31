import { Link } from '../../context/RouterContext'
import { useAuth } from '../../context/AuthContext'
import { Logo } from '../Logo'
import { GlobeIcon } from '../Icons'
import { MotionToggle } from '../three/MotionToggle'
import './Footer.css'

export function Footer() {
  const { isAuthenticated, isAdmin } = useAuth()

  return (
    <footer className="mp-footer">
      <div className="mp-footer__inner">
        <div className="mp-footer__top">
          <div className="mp-footer__brand-col">
            <Link to="/" className="mp-footer__brand-link" aria-label="Petnook home">
              <Logo size="lg" tone="on-dark" />
            </Link>
            <p className="mp-footer__tagline">
              An international pet discovery platform for adoption, rehoming, and responsible marketplace listings.
            </p>
            <div className="mp-footer__locale" aria-label="Current language">
              <GlobeIcon size={16} />
              <span>English (EN)</span>
            </div>
          </div>

          <div className="mp-footer__links-grid">
            <div className="mp-footer__col">
              <h3 className="mp-footer__col-title">Explore</h3>
              <Link to="/adopt?listingType=ADOPTION" className="mp-footer__link">Adopt</Link>
              <Link to="/adopt?listingType=REHOMING" className="mp-footer__link">Rehome</Link>
              <Link to="/adopt?listingType=SALE" className="mp-footer__link">Marketplace</Link>
            </div>

            <div className="mp-footer__col">
              <h3 className="mp-footer__col-title">Species</h3>
              <Link to="/adopt?listingType=ADOPTION&species=DOG" className="mp-footer__link">Dogs</Link>
              <Link to="/adopt?listingType=ADOPTION&species=CAT" className="mp-footer__link">Cats</Link>
              <Link to="/adopt?listingType=ADOPTION&species=BIRD" className="mp-footer__link">Birds</Link>
              <Link to="/adopt?listingType=ADOPTION&species=OTHER" className="mp-footer__link">Other</Link>
            </div>

            <div className="mp-footer__col">
              <h3 className="mp-footer__col-title">Account</h3>
              {isAuthenticated ? (
                <>
                  <Link to="/account" className="mp-footer__link">My account</Link>
                  <Link to="/account?tab=favorites" className="mp-footer__link">Saved pets</Link>
                  <Link to="/messages" className="mp-footer__link">Messages</Link>
                  <Link to="/listings/new" className="mp-footer__link">List a pet</Link>
                  {isAdmin && (
                    <Link to="/admin" className="mp-footer__link">Admin moderation</Link>
                  )}
                </>
              ) : (
                <>
                  <Link to="/auth?mode=login" className="mp-footer__link">Log in</Link>
                  <Link to="/auth?mode=register" className="mp-footer__link">Create account</Link>
                  <Link to="/auth?mode=login&next=%2Flistings%2Fnew" className="mp-footer__link">List a pet</Link>
                </>
              )}
            </div>
          </div>

          <div className="mp-footer__art-col" aria-hidden="true">
            <img
              src="/assets/v5/footer-sleeping-puppy.jpg"
              alt=""
              className="mp-footer__puppy"
              loading="lazy"
            />
          </div>
        </div>

        <div className="mp-footer__bottom">
          <p>© {new Date().getFullYear()} petnook. All rights reserved.</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <MotionToggle tone="on-dark" />
            <span>Petnook V5.2 — Interactive 3D Experience</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
