import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './layouts/AdminLayout';
import SuperAdminLayout from './layouts/SuperAdminLayout';
import CandidateIDE from './pages/CandidateIDE';
import AttemptInstructions from './pages/AttemptInstructions';
import AttemptSecurityCheck from './pages/AttemptSecurityCheck';
import AttemptThanks from './pages/AttemptThanks';
import AccessAccount from './pages/AccessAccount';
import LoginOrg from './pages/LoginOrg';
import RegisterOrg from './pages/RegisterOrg';
import LoginDeveloper from './pages/LoginDeveloper';
import SuperAdminLogin from './pages/SuperAdminLogin';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<AccessAccount />} />
        <Route path="/login/org" element={<LoginOrg />} />
        <Route path="/login/org/register" element={<RegisterOrg />} />
        <Route path="/login/developer" element={<LoginDeveloper />} />
        <Route path="/platform/login" element={<SuperAdminLogin />} />
        <Route path="/superadmin/*" element={<SuperAdminLayout />} />
        <Route path="/admin/*" element={<AdminLayout />} />
        <Route path="/attempt/thanks" element={<AttemptThanks />} />
        <Route path="/attempt/:inviteToken" element={<AttemptInstructions />} />
        <Route path="/attempt/:inviteToken/security" element={<AttemptSecurityCheck />} />
        <Route path="/attempt/:inviteToken/start" element={<CandidateIDE />} />
      </Routes>
    </BrowserRouter>
  );
}
