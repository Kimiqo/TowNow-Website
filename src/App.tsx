import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import AboutPage from './pages/AboutPage'
import ContactPage from './pages/ContactPage'
import DriverPage from './pages/DriverPage'
import HomePage from './pages/HomePage'
import PrivacyPage from './pages/PrivacyPage'
import LoginPage from './pages/LoginPage'
import { lazy, Suspense } from 'react'
const BookPage = lazy(() => import('./pages/BookPage'))
import CustomCursor from './components/CustomCursor'

function App() {
  return (
    <>
      <CustomCursor />
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/driver" element={<DriverPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/book"
            element={
              <Suspense
                fallback={
                  <p role="status" className="p-8">
                    Loading booking…
                  </p>
                }
              >
                <BookPage />
              </Suspense>
            }
          />
        </Routes>
      </Layout>
    </>
  )
}

export default App
