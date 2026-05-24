import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import AuthLayout from './layouts/authlayout';
import Login from './views/Login';

// Admin Views
import AdminOverview from './views/admin/Overview';
import StudentManagement from './views/admin/StudentManagement';
import OrgManagement from './views/admin/OrgManagement';
import ClearanceMonitoring from './views/admin/ClearanceMonitoring';
import Report from './views/admin/Report';
import StudentDashboard from './views/StudentDashboard';
import StudentClearance from './views/student/Clearance';
import RequirementsChecklist from './views/student/RequirementsChecklist';
import MyPayments from './views/student/MyPayments';
import ClearanceForm from './views/student/ClearanceForm';
import MyClub from './views/student/MyClub';
import OrgDashboard from './views/OrgDashboard';
import OrgStudents from './views/org/Students';
import OrgRequirements from './views/org/Requirements';
import OrgUploadsSubmissions from './views/org/UploadsSubmissions';
import OrgReports from './views/org/Reports';
import Profile from './views/Profile';
import Settings from './views/Settings';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          
          {/* Protected Dashboard Routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AuthLayout />}>
              
              {/* Admin Shared Routes */}
              <Route element={<ProtectedRoute allowedRoles={['Admin']} />}>
                <Route path="/admin" element={<AdminOverview />} />
                <Route path="/admin/students" element={<StudentManagement />} />
                <Route path="/admin/organizations" element={<OrgManagement />} />
                <Route path="/admin/clearance-monitoring" element={<ClearanceMonitoring />} />
                <Route path="/admin/report" element={<Report />} />
              </Route>

              {/* Student Routes */}
              <Route element={<ProtectedRoute allowedRoles={['Student']} />}>
                <Route path="/student" element={<StudentDashboard />} />
                <Route path="/student/clearance" element={<StudentClearance />} />
                <Route path="/student/requirements-checklist" element={<RequirementsChecklist />} />
                <Route path="/student/my-payments" element={<MyPayments />} />
                <Route path="/student/my-payments/clearance-form" element={<ClearanceForm />} />
                <Route path="/student/my-payments/clubs/my-club" element={<MyClub />} />
              </Route>

              {/* Org Routes */}
              <Route element={<ProtectedRoute allowedRoles={['Organization']} />}>
                <Route path="/org" element={<OrgDashboard />} />
                <Route path="/org/students" element={<OrgStudents />} />
                <Route path="/org/requirements" element={<OrgRequirements />} />
                <Route path="/org/uploads-submissions" element={<OrgUploadsSubmissions />} />
                <Route path="/org/reports" element={<OrgReports />} />
              </Route>

              {/* Common Protected Routes */}
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />

            </Route>
          </Route>

          {/* Root redirect */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
