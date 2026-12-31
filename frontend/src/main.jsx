import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/reset.css'
import './styles/typography.css'
import './styles/utilities.css'
import './styles/motion.css'
import './styles/global.css'
import { RouterProvider } from './context/RouterContext'
import { ToastProvider } from './context/ToastContext'
import { AuthProvider } from './context/AuthContext'
import { FavoritesProvider } from './context/FavoritesContext'
import { MessagesProvider } from './context/MessagesContext'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider>
      <ToastProvider>
        <AuthProvider>
          <FavoritesProvider>
            <MessagesProvider>
              <App />
            </MessagesProvider>
          </FavoritesProvider>
        </AuthProvider>
      </ToastProvider>
    </RouterProvider>
  </StrictMode>,
)
