import { Routes, Route, Navigate } from 'react-router-dom'
import { LoginPage } from './pages/LoginPage'
import GeneratePage from "./pages/GeneratePage"
import { RegisterPage } from './pages/RegisterPage'
import { DashboardPage } from './pages/DashboardPage'
import { CreateVideoPage } from './pages/CreateVideoPage'
import { VideoDetailPage } from './pages/VideoDetailPage'
import { ProfilePage } from './pages/ProfilePage'
import { HistoryPage } from './pages/HistoryPage'
import { SettingsPage } from './pages/SettingsPage'
import { UpscalerPage } from './pages/UpscalerPage'
import { WatermarkRemoverPage } from './pages/WatermarkRemoverPage'
import { CreateImagePage } from './pages/CreateImagePage'
import { ImageDetailPage } from './pages/ImageDetailPage'
import { AdminProvidersPage } from './pages/admin/AdminProvidersPage'
import { AdminUsersTokensPage } from './pages/admin/AdminUsersTokensPage'
import { AdminUsersLogsPage } from './pages/admin/AdminUsersLogsPage'
import { AdminPromocodesPage } from './pages/admin/AdminPromocodesPage'
import AdminPricesPage from './pages/admin/AdminPricesPage'
import AdminPrioritiesPage from './pages/admin/AdminPrioritiesPage'
import ImagesShowcasePage from "./pages/ImagesShowcasePage"
import VideosShowcasePage from "./pages/VideosShowcasePage"
import { LandingPage } from './pages/LandingPage'
import PrivacyPolicyPage from './pages/PrivacyPolicyPage'
import PublicOfferPage from './pages/PublicOfferPage'
import CompanyPage from './pages/CompanyPage'
import TariffsPage from './pages/TariffsPage'
import { PaymentCallbackPage } from './pages/PaymentCallbackPage'
import { DashboardLayout } from './components/layout/DashboardLayout'
import { Toaster } from './components/ui/Toaster'
import { useAuthStore } from './stores/auth'

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()
  return !isAuthenticated ? <>{children}</> : <Navigate to="/dashboard" replace />
}

function App() {
  return (
    <>
      <Routes>
        {/* Landing page */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/public-offer" element={<PublicOfferPage />} />
        <Route path="/company" element={<CompanyPage />} />
        <Route path="/tariffs" element={<TariffsPage />} />

        {/* Public routes */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <LoginPage />
            </PublicRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicRoute>
              <RegisterPage />
            </PublicRoute>
          }
        />

        {/* Protected routes */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <DashboardLayout />
            </PrivateRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="videos" element={<VideosShowcasePage />} />
          <Route path="videos/create" element={<CreateVideoPage />} />
          <Route path="videos/:id" element={<VideoDetailPage />} />
          <Route path="images" element={<ImagesShowcasePage />} />
          <Route path="images/create" element={<CreateImagePage />} />
          <Route path="images/:id" element={<ImageDetailPage />} />
          <Route path="generate/:versionModel" element={<GeneratePage />} />
          <Route path="tools/upscaler" element={<UpscalerPage />} />
          <Route path="tools/watermark" element={<WatermarkRemoverPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="admin/providers" element={<AdminProvidersPage />} />
          <Route path="admin/users/tokens" element={<AdminUsersTokensPage />} />
          <Route path="admin/users/logs" element={<AdminUsersLogsPage />} />
          <Route path="admin/users/promocodes" element={<AdminPromocodesPage />} />
          <Route path="admin/prices" element={<AdminPricesPage />} />
          <Route path="admin/priorities" element={<AdminPrioritiesPage />} />
        </Route>
        
        {/* Payment callback */}
        <Route path="/payment/callback" element={<PrivateRoute><PaymentCallbackPage /></PrivateRoute>} />
        {/* 404 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </>
  )
}

export default App
