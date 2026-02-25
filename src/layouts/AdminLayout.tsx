import { useNavigate, useLocation, Routes, Route, NavLink } from 'react-router-dom';
import OrgDashboard from '../pages/org/OrgDashboard';
import NewAssessment from '../pages/org/NewAssessment';
import AssessmentsList from '../pages/org/AssessmentsList';
import TestBuilder from '../pages/org/TestBuilder';
import QuestionBank from '../pages/org/QuestionBank';
import NewQuestionWizard from '../pages/org/NewQuestionWizard';
import QuestionForm from '../pages/org/QuestionForm';
import Placeholder from '../pages/org/Placeholder';
import Candidates from '../pages/org/Candidates';
import LeaderboardList from '../pages/org/LeaderboardList';
import TestLeaderboard from '../pages/org/TestLeaderboard';
import styles from './AdminLayout.module.css';

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const isLeaderboardActive =
    location.pathname === '/admin/leaderboard' || location.pathname.startsWith('/admin/leaderboard/');
  return (
    <div className={styles.root}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarTop}>
          <h2 className={styles.logo}>HireMatrix</h2>
          <span className={styles.orgAdminLabel}>ORG ADMIN</span>
          <div className={styles.activeOrgWrap}>
            <span className={styles.activeOrgLabel}>Active Org</span>
            <select className={styles.activeOrgSelect} defaultValue="default">
              <option value="default">Default Org</option>
            </select>
          </div>
        </div>
        <nav className={styles.nav}>
          <NavLink to="/admin" end className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
            Dashboard
          </NavLink>
          <NavLink to="/admin/assessments" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
            Assessments
          </NavLink>
          <NavLink to="/admin/candidates" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
            Candidates
          </NavLink>
          <NavLink to="/admin/questions" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
            Question Bank
          </NavLink>
          <NavLink
            to="/admin/leaderboard"
            className={`${styles.navLink} ${isLeaderboardActive ? styles.active : ''}`}
          >
            Leaderboard
          </NavLink>
          <NavLink to="/admin/settings" className={({ isActive }) => `${styles.navLink} ${isActive ? styles.active : ''}`}>
            Settings
          </NavLink>
        </nav>
        <div className={styles.sidebarBottom}>
          <div className={styles.platformLive}>
            <span className={styles.liveDot} />
            <span>PLATFORM LIVE</span>
          </div>
          <p className={styles.platformLive} style={{ marginBottom: 0 }}>0 candidates testing now</p>
          <div className={styles.userBlock}>
            <div className={styles.userAvatar}>OA</div>
            <div className={styles.userInfo}>
              <span className={styles.userName}>Org Admin</span>
              <span className={styles.userRole}>—</span>
            </div>
          </div>
        </div>
      </aside>
      <div className={styles.main}>
        <header className={styles.header}>
          <input
            type="search"
            placeholder="Search assessments, candidates..."
            className={styles.search}
            aria-label="Search"
          />
          <div className={styles.headerRight}>
            <button type="button" className={styles.newAssessmentBtn} onClick={() => navigate('/admin/assessments/new')}>New Assessment</button>
            <button type="button" className={styles.iconBtn} aria-label="Notifications">🔔</button>
            <div className={styles.userAvatar} style={{ width: 36, height: 36, fontSize: 12 }}>OA</div>
            <div className={styles.toggleWrap}>
              <span>auto-refresh on</span>
              <span className={styles.toggle} role="switch" aria-checked="true" />
            </div>
          </div>
        </header>
        <div className={styles.content}>
          <Routes>
            <Route index element={<OrgDashboard />} />
            <Route path="assessments" element={<AssessmentsList />} />
            <Route path="assessments/new" element={<NewAssessment />} />
            <Route path="assessments/:id" element={<TestBuilder />} />
            <Route path="candidates" element={<Candidates />} />
            <Route path="questions" element={<QuestionBank />} />
            <Route path="questions/new" element={<NewQuestionWizard />} />
            <Route path="questions/:id/edit" element={<QuestionForm />} />
            <Route path="leaderboard" element={<LeaderboardList />} />
            <Route path="leaderboard/:testId" element={<TestLeaderboard />} />
            <Route path="settings" element={<Placeholder title="Settings" />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}
