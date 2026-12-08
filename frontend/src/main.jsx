import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { ThemeProvider } from './context/ThemeContext.jsx'
import { SavedProvider } from './context/SavedContext.jsx' // new
import { HomepageProvider } from './context/HomepageProvider.jsx'
import { LanguageProvider } from './context/LanguageContext.jsx'
import { loadLanguage, savedLanguage } from './i18n/translate'

// Only the chosen language's texts are downloaded. If Bangla was chosen on this device, fetch it
// before the first paint so the page does not flash in English (on failure: English).
loadLanguage(savedLanguage()).catch(() => {}).finally(() => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        {/* The chosen language (English or Bangla) for every page */}
        <LanguageProvider>
        <AuthProvider>
          {/* SavedProvider must be INSIDE AuthProvider, because it needs to know who is logged in */}
          <SavedProvider>
            {/* HomepageProvider loads the published homepage content once for the whole app */}
            <HomepageProvider>
              <App />
            </HomepageProvider>
          </SavedProvider>
        </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
))