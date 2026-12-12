import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import GuestOnly from './components/auth/GuestOnly'
import RequireAuth from './components/auth/RequireAuth'
import RequireMenu from './components/auth/RequireMenu'
import AppLayout from './components/layout/AppLayout'
import AccountRequestsPage from './pages/AccountRequestsPage'
import BranchDetailPage from './pages/BranchDetailPage'
import BranchesPage from './pages/BranchesPage'
import CustomerProfilePage from './pages/CustomerProfilePage'
import CustomersPage from './pages/CustomersPage'
import DashboardPage from './pages/DashboardPage'
import DemoRequestsPage from './pages/DemoRequestsPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import InventoryPage from './pages/InventoryPage'
import LoginPage from './pages/LoginPage'
import MachineDetailPage from './pages/MachineDetailPage'
import MachinesPage from './pages/MachinesPage'
import NotificationsPage from './pages/NotificationsPage'
import OperationsPage from './pages/OperationsPage'
import LogisticsPage from './pages/LogisticsPage'
import DeliveryZonesPage from './pages/DeliveryZonesPage'
import DriversPage from './pages/DriversPage'
import OrdersPage from './pages/OrdersPage'
import OtpPage from './pages/OtpPage'
import PaymentsPage from './pages/PaymentsPage'
import PlatformPlansPage from './pages/PlatformPlansPage'
import PricingPage from './pages/PricingPage'
import PromotionsPage from './pages/PromotionsPage'
import ReportsPage from './pages/ReportsPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import ServiceDetailPage from './pages/ServiceDetailPage'
import ServicesPage from './pages/ServicesPage'
import AdvertisementsPage from './pages/AdvertisementsPage'
import AppConfigPage from './pages/AppConfigPage'
import AuditLogPage from './pages/AuditLogPage'
import BillingPage from './pages/BillingPage'
import BusinessSettingsPage from './pages/BusinessSettingsPage'
import SettingsPage from './pages/SettingsPage'
import StaffPage from './pages/StaffPage'
import RolesPage from './pages/RolesPage'
import SubscriptionPlansPage from './pages/SubscriptionPlansPage'
import TenantsPage from './pages/TenantsPage'
import useSettings from './hooks/useSettings'
import { applySettings, watchSystemTheme } from './utils/settings'

function App() {
  const settings = useSettings()

  useEffect(() => {
    applySettings(settings)
    // The System theme follows the device while the app is open
    return watchSystemTheme(() => applySettings(settings))
  }, [settings])

  return (
    <BrowserRouter>
      {/* The key remounts the pages when the language changes, so every label picks it up at once */}
      <Routes key={settings.language}>
        {/* Signed-in pages */}
        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            {/* Each group opens only for users whose profile grants its menu */}
            <Route element={<RequireMenu menu="ORDERS" />}>
              <Route path="/orders" element={<OrdersPage />} />
            </Route>
            <Route element={<RequireMenu menu="CUSTOMERS" />}>
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/customers/:customerId" element={<CustomerProfilePage />} />
            </Route>
            <Route element={<RequireMenu menu="LOGISTICS" />}>
              <Route path="/pickup-delivery" element={<LogisticsPage />} />
              <Route path="/pickup-delivery/drivers" element={<DriversPage />} />
              <Route path="/pickup-delivery/zones" element={<DeliveryZonesPage />} />
            </Route>
            <Route element={<RequireMenu menu="PAYMENTS" />}>
              <Route path="/payments" element={<PaymentsPage />} />
            </Route>
            <Route element={<RequireMenu menu="INVENTORY" />}>
              <Route path="/inventory" element={<InventoryPage />} />
            </Route>
            <Route element={<RequireMenu menu="STAFF" />}>
              <Route path="/staff" element={<StaffPage />} />
              <Route path="/staff/roles" element={<RolesPage />} />
            </Route>
            <Route element={<RequireMenu menu="BRANCHES" />}>
              <Route path="/branches" element={<BranchesPage />} />
              <Route path="/branches/:branchId" element={<BranchDetailPage />} />
            </Route>
            <Route element={<RequireMenu menu="MACHINES" />}>
              <Route path="/machines" element={<MachinesPage />} />
              <Route path="/machines/:machineId" element={<MachineDetailPage />} />
            </Route>
            <Route element={<RequireMenu menu="PRICING" />}>
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/pricing/subscriptions" element={<SubscriptionPlansPage />} />
            </Route>
            <Route element={<RequireMenu menu="PROMOTIONS" />}>
              <Route path="/promotions" element={<PromotionsPage />} />
              <Route path="/promotions/advertisements" element={<AdvertisementsPage />} />
            </Route>
            <Route element={<RequireMenu menu="REPORTS" />}>
              <Route path="/reports" element={<ReportsPage />} />
            </Route>
            <Route element={<RequireMenu menu="SETTINGS" />}>
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/settings/business" element={<BusinessSettingsPage />} />
              <Route path="/audit" element={<AuditLogPage />} />
              <Route path="/billing" element={<BillingPage />} />
            </Route>
            <Route element={<RequireMenu menu="NOTIFICATIONS" />}>
              <Route path="/notifications" element={<NotificationsPage />} />
            </Route>
            <Route element={<RequireMenu menu="OPERATIONS" />}>
              <Route path="/operations" element={<OperationsPage />} />
            </Route>
            <Route element={<RequireMenu menu="SERVICES" />}>
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/services/:serviceId" element={<ServiceDetailPage />} />
            </Route>
            {/* Platform operator only: closed unless the user is a confirmed platform admin */}
            <Route element={<RequireMenu menu="TENANTS" />}>
              <Route path="/tenants" element={<TenantsPage />} />
            </Route>
            <Route element={<RequireMenu menu="APP_CONFIG" />}>
              <Route path="/app-config" element={<AppConfigPage />} />
            </Route>
            <Route element={<RequireMenu menu="PLATFORM_PLANS" />}>
              <Route path="/platform/plans" element={<PlatformPlansPage />} />
            </Route>
            <Route element={<RequireMenu menu="ACCOUNT_REQUESTS" />}>
              <Route path="/platform/account-requests" element={<AccountRequestsPage />} />
            </Route>
            <Route element={<RequireMenu menu="DEMO_REQUESTS" />}>
              <Route path="/platform/demo-requests" element={<DemoRequestsPage />} />
            </Route>
          </Route>
        </Route>
        {/* Sign-in and recovery: signed-in users are sent to the app */}
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/verify" element={<OtpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>
        {/* RequireAuth sends signed-out users on to /login */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
