import { lazy, Suspense } from 'react'
import { useRouter } from './context/RouterContext'
import { HomePage } from './pages/HomePage'
import { AdoptPage } from './pages/AdoptPage'
import { PetProfilePage } from './pages/PetProfilePage'
import { AuthPage } from './pages/AuthPage'
import { AccountPage } from './pages/AccountPage'
import { ListingEditorPage } from './pages/ListingEditorPage'

const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((mod) => ({ default: mod.AdminPage })),
)

const MessagesPage = lazy(() =>
  import('./pages/MessagesPage').then((mod) => ({ default: mod.MessagesPage })),
)

function AppRoutes() {
  const { pathname } = useRouter()

  let cleanPath = pathname
  while (cleanPath.length > 1 && cleanPath.endsWith('/')) {
    cleanPath = cleanPath.slice(0, -1)
  }

  if (cleanPath === '/' || cleanPath === '') {
    return <HomePage />
  }

  if (cleanPath === '/adopt' || cleanPath === '/rehome' || cleanPath === '/marketplace') {
    return <AdoptPage />
  }

  if (cleanPath === '/auth' || cleanPath === '/login' || cleanPath === '/register') {
    return <AuthPage />
  }

  if (cleanPath === '/account' || cleanPath === '/favorites') {
    return <AccountPage />
  }

  if (cleanPath === '/listings/new') {
    return <ListingEditorPage />
  }

  const editMatch = cleanPath.match(/^\/listings\/([^/]+)\/edit$/)
  if (editMatch) {
    return <ListingEditorPage petId={decodeURIComponent(editMatch[1])} />
  }

  const petMatch = cleanPath.match(/^\/pets\/([^/]+)$/)
  if (petMatch) {
    return <PetProfilePage petId={decodeURIComponent(petMatch[1])} />
  }

  if (cleanPath === '/messages') {
    return (
      <Suspense
        fallback={
          <div style={{ padding: '48px', textAlign: 'center', color: 'var(--pn-ink-muted)' }}>
            Loading messages…
          </div>
        }
      >
        <MessagesPage />
      </Suspense>
    )
  }

  if (cleanPath === '/admin') {
    return (
      <Suspense
        fallback={
          <div style={{ padding: '48px', textAlign: 'center', color: 'var(--pn-ink-muted)' }}>
            Loading admin workspace…
          </div>
        }
      >
        <AdminPage />
      </Suspense>
    )
  }

  return <HomePage />
}

export default function App() {
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <AppRoutes />
    </>
  )
}
