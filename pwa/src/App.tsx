import { Routes, Route } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { ProtectedRoute } from './routes/ProtectedRoute'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { RentDues } from './pages/RentDues'
import { UtilityDues } from './pages/UtilityDues'
import { BillingStatementDetail } from './pages/BillingStatementDetail'
import { PaymentHistory } from './pages/PaymentHistory'
import { UploadPayment } from './pages/UploadPayment'
import { OfficerUploadReading } from './pages/OfficerUploadReading'
import { Announcements } from './pages/Announcements'
import { NotificationSettings } from './pages/NotificationSettings'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="dues/rent" element={<RentDues />} />
          <Route path="dues/utility" element={<UtilityDues />} />
          {/* Static siblings above always win: react-router ranks routes by specificity,
              not declaration order, so dues/rent and dues/utility can never be shadowed
              by this dynamic route no matter where it's declared. */}
          <Route path="dues/:name" element={<BillingStatementDetail />} />
          <Route path="history" element={<PaymentHistory />} />
          <Route path="payments/upload" element={<UploadPayment />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="settings/notifications" element={<NotificationSettings />} />

          <Route element={<ProtectedRoute allow={['Utility Site Officer']} />}>
            <Route path="officer/readings/upload" element={<OfficerUploadReading />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  )
}
