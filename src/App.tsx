import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from '@/lib/auth-context'
import { SeasonProvider } from '@/lib/season'
import Layout from '@/components/Layout'
import GuestRoute from '@/components/GuestRoute'
import RedirectHome from '@/components/RedirectHome'
import ProtectedRoute from '@/components/ProtectedRoute'
import AdminRoute from '@/components/AdminRoute'
import AdminLayout from '@/components/AdminLayout'
import CookieConsentBanner from '@/components/CookieConsentBanner'

import Landing from '@/pages/public/Landing'
import Features from '@/pages/public/Features'
import HowItWorks from '@/pages/public/HowItWorks'
import Markets from '@/pages/public/Markets'
import News from '@/pages/public/News'
import NewsDetail from '@/pages/public/NewsDetail'
import About from '@/pages/public/About'
import ResponsibleUse from '@/pages/public/ResponsibleUse'
import Login from '@/pages/public/Login'
import Register from '@/pages/public/Register'
import ForgotPassword from '@/pages/public/ForgotPassword'
import PrivacyPolicy from '@/pages/public/PrivacyPolicy'
import TermsOfService from '@/pages/public/TermsOfService'
import CookiePolicy from '@/pages/public/CookiePolicy'
import AccountDeleted from '@/pages/public/AccountDeleted'

import Performance from '@/pages/app/Performance'
import Notifications from '@/pages/app/Notifications'
import Profile from '@/pages/app/Profile'
import Subscription from '@/pages/app/Subscription'
import DeleteAccount from '@/pages/app/DeleteAccount'

import AdminOverview from '@/pages/admin/Overview'
import AdminMatches from '@/pages/admin/Matches'
import AdminTips from '@/pages/admin/Tips'
import AdminOdds from '@/pages/admin/Odds'
import AdminPredictions from '@/pages/admin/Predictions'
import AdminUsers from '@/pages/admin/Users'
import AdminDesk from '@/pages/admin/Desk'
import Methodology from '@/pages/public/Methodology'
import EditorialPolicy from '@/pages/public/EditorialPolicy'
import AdminWinPosters from '@/pages/admin/WinPosters'
import AdminPosters from '@/pages/admin/Posters'
import AdminNewsroom from '@/pages/admin/newsroom/Newsroom'
import AdminTeam from '@/pages/admin/Team'
import AdminResults from '@/pages/admin/Results'
import OddsFinder from '@/pages/admin/OddsFinder'
import Subscriptions from '@/pages/admin/Subscriptions'
import AdminMembers from '@/pages/admin/Members'
import AdminAudit from '@/pages/admin/Audit'
import AdminSeasonal from '@/pages/admin/Seasonal'
import AdminWithdrawals from '@/pages/admin/Withdrawals'

export default function App() {
  return (
    <SeasonProvider>
    <AuthProvider>
      <CookieConsentBanner />
      <Routes>
        {/* One shell for everyone: public pages and member pages look and navigate the same */}
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="features" element={<Features />} />
          <Route path="how-it-works" element={<HowItWorks />} />
          <Route path="markets" element={<Markets />} />
          <Route path="news" element={<News />} />
          <Route path="news/:slug" element={<NewsDetail />} />
          <Route path="about" element={<About />} />
          <Route path="methodology" element={<Methodology />} />
          <Route path="editorial-policy" element={<EditorialPolicy />} />
          <Route path="responsible-use" element={<ResponsibleUse />} />
          <Route path="privacy-policy" element={<PrivacyPolicy />} />
          <Route path="terms-of-service" element={<TermsOfService />} />
          <Route path="cookie-policy" element={<CookiePolicy />} />
          <Route path="account-deleted" element={<AccountDeleted />} />
          <Route path="welcome" element={<RedirectHome />} />

          <Route element={<GuestRoute />}>
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
          </Route>

          {/* Retired pages: Markets is the single place for matches and signals */}
          {['dashboard', 'matches', 'matches/:id', 'signals', 'analysis', 'favorites'].map((p) => (
            <Route key={p} path={p} element={<Navigate to="/markets" replace />} />
          ))}

          {/* Member pages (sign-in required) */}
          <Route element={<ProtectedRoute />}>
            <Route path="performance" element={<Performance />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="profile" element={<Profile />} />
            <Route path="subscription" element={<Subscription />} />
            <Route path="delete-account" element={<DeleteAccount />} />
          </Route>
        </Route>

        {/* Admin area (admins only) */}
        <Route element={<ProtectedRoute />}>
          {/* Protected Admin Routes */}
          <Route element={<AdminRoute />}>
            <Route element={<AdminLayout />}>
              <Route path="admin" element={<AdminOverview />} />
              <Route path="admin/desk" element={<AdminDesk />} />
              <Route path="admin/posters" element={<AdminPosters />} />
              <Route path="admin/win-posters" element={<AdminWinPosters />} />
              <Route path="admin/newsroom/*" element={<AdminNewsroom />} />
              <Route path="admin/team" element={<AdminTeam />} />
              <Route path="admin/results" element={<AdminResults />} />
              <Route path="admin/members" element={<AdminMembers />} />
              <Route path="admin/matches" element={<AdminMatches />} />
              <Route path="admin/tips" element={<AdminTips />} />
              <Route path="admin/odds" element={<AdminOdds />} />
              <Route path="admin/odds-finder" element={<OddsFinder />} />
              <Route path="admin/subscriptions" element={<Subscriptions />} />
              <Route path="admin/predictions" element={<AdminPredictions />} />
              <Route path="admin/users" element={<AdminUsers />} />
              <Route path="admin/audit" element={<AdminAudit />} />
              <Route path="admin/seasonal" element={<AdminSeasonal />} />
              <Route path="admin/withdrawals" element={<AdminWithdrawals />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
    </SeasonProvider>
  )
}
