import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { ThemeProvider } from './context/ThemeContext.jsx'
import { SavedProvider } from './context/SavedContext.jsx' // new
import { HomepageProvider } from './context/HomepageProvider.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          {/* SavedProvider must be INSIDE AuthProvider, because it needs to know who is logged in */}
          <SavedProvider>
            {/* HomepageProvider loads the published homepage content once for the whole app */}
            <HomepageProvider>
              <App />
            </HomepageProvider>
          </SavedProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
)