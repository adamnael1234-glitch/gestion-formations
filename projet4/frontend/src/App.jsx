import { lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Login from './pages/Login'
import RequireAuth from './auth/RequireAuth'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const FormationList = lazy(() => import('./pages/FormationList'))
const FormationForm = lazy(() => import('./pages/FormationForm'))
const FormationDetail = lazy(() => import('./pages/FormationDetail'))
const FormateurList = lazy(() => import('./pages/FormateurList'))
const ParticipantList = lazy(() => import('./pages/ParticipantList'))
const InscriptionForm = lazy(() => import('./pages/InscriptionForm'))
const InscriptionsParFormation = lazy(() => import('./pages/InscriptionsParFormation'))
const PresenceManagement = lazy(() => import('./pages/PresenceManagement'))
const Statistiques = lazy(() => import('./pages/Statistiques'))

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/formations" element={<FormationList />} />
        <Route path="/formations/nouvelle" element={<FormationForm />} />
        <Route path="/formations/:id" element={<FormationDetail />} />
        <Route path="/formations/:id/modifier" element={<FormationForm />} />
        <Route path="/formations/:id/participants" element={<InscriptionsParFormation />} />
        <Route path="/formateurs" element={<FormateurList />} />
        <Route path="/participants" element={<ParticipantList />} />
        <Route path="/inscriptions/nouvelle" element={<InscriptionForm />} />
        <Route path="/presences" element={<PresenceManagement />} />
        <Route path="/statistiques" element={<Statistiques />} />
      </Route>
    </Routes>
  )
}
