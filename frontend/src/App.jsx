import { lazy, Suspense } from 'react'
import { useRouter } from './context/RouterContext'
import { HomePage } from './pages/HomePage'
import { RunningPuppyLoader } from './components/feedback/RunningPuppyLoader'

const AdoptPage = lazy(() =>
  import('./pages/AdoptPage').then((mod) => ({ default: mod.AdoptPage })),
)
const PetProfilePage = lazy(() =>
  import('./pages/PetProfilePage').then((mod) => ({ default: mod.PetProfilePage })),
)
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((mod) => ({ default: mod.AuthPage })),
)
const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((mod) => ({ default: mod.AccountPage })),
)
const ListingEditorPage = lazy(() =>
  import('./pages/ListingEditorPage').then((mod) => ({ default: mod.ListingEditorPage })),
)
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
    return (
      <Suspense fallback={<RunningPuppyLoader phase="search" fullScreen />}>
        <AdoptPage />
      </Suspense>
    )
  }

  if (cleanPath === '/auth' || cleanPath === '/login' || cleanPath === '/register') {
    return (
      <Suspense fallback={<RunningPuppyLoader phase="init" fullScreen />}>
        <AuthPage />
      </Suspense>
    )
  }

  if (cleanPath === '/account' || cleanPath === '/favorites') {
    return (
      <Suspense fallback={<RunningPuppyLoader phase="init" fullScreen />}>
        <AccountPage />
      </Suspense>
    )
  }

  if (cleanPath === '/listings/new') {
    return (
      <Suspense fallback={<RunningPuppyLoader phase="init" fullScreen />}>
        <ListingEditorPage />
      </Suspense>
    )
  }

  const editMatch = cleanPath.match(/^\/listings\/([^/]+)\/edit$/)
  if (editMatch) {
    return (
      <Suspense fallback={<RunningPuppyLoader phase="init" fullScreen />}>
        <ListingEditorPage petId={decodeURIComponent(editMatch[1])} />
      </Suspense>
    )
  }

  const petMatch = cleanPath.match(/^\/pets\/([^/]+)$/)
  if (petMatch) {
    return (
      <Suspense fallback={<RunningPuppyLoader phase="search" fullScreen />}>
        <PetProfilePage petId={decodeURIComponent(petMatch[1])} />
      </Suspense>
    )
  }

  if (cleanPath === '/messages') {
    return (
      <Suspense fallback={<RunningPuppyLoader message="Opening messages…" fullScreen />}>
        <MessagesPage />
      </Suspense>
    )
  }

  if (cleanPath === '/admin') {
    return (
      <Suspense fallback={<RunningPuppyLoader message="Loading moderation workspace…" fullScreen />}>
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
