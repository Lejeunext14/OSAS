import {
	BrowserRouter as Router,
	Routes,
	Route,
	Navigate,
} from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AuthLayout from "./layouts/authlayout";
import Login from "./views/Login";

// Admin Views
import AdminOverview from "./views/admin/Overview";
import StudentManagement from "./views/admin/StudentManagement";
import StudentDetail from "./views/admin/StudentDetail";
import OrgManagement from "./views/admin/OrgManagement";
import Report from "./views/admin/Report";
import DataIntegration from "./views/admin/DataIntegration";
import DatabaseBackup from "./views/admin/DatabaseBackup";
import Calendar from "./views/admin/Calendar";
import Analytics from "./views/admin/Analytics";
import AdminRequirements from "./views/admin/Requirements";
import OfficeHolds from "./views/admin/OfficeHolds";
import StudentDashboard from "./views/StudentDashboard";
import OrgDashboard from "./views/OrgDashboard";
import OrgStudents from "./views/org/Students";
import OrgRequirements from "./views/org/Requirements";
import OrgUploads from "./views/org/Uploads";
import OrgReports from "./views/org/Reports";
import OrgStudentDetail from "./views/org/StudentDetail";
import OfficeDashboard from "./views/office/OfficeDashboard";
import Profile from "./views/Profile";
import Settings from "./views/Settings";
import Contact from "./views/Contact";
import Notifications from "./views/Notifications";

function App() {
	return (
		<ThemeProvider>
			<ToastProvider>
				<AuthProvider>
				<Router>
					<Routes>
						<Route path="/login" element={<Login />} />

						{/* Protected Dashboard Routes */}
						<Route element={<ProtectedRoute />}>
							<Route element={<AuthLayout />}>
								{/* Admin Shared Routes */}
								<Route element={<ProtectedRoute allowedRoles={["Admin"]} />}>
									<Route path="/admin" element={<AdminOverview />} />
									<Route
										path="/admin/students"
										element={<StudentManagement />}
									/>
									<Route
										path="/admin/students/:id"
										element={<StudentDetail />}
									/>
									<Route
										path="/admin/organizations"
										element={<OrgManagement />}
									/>
									<Route path="/admin/report" element={<Report />} />
									<Route
										path="/admin/data-integration"
										element={<DataIntegration />}
									/>
									<Route
										path="/admin/database-backup"
										element={<DatabaseBackup />}
									/>
									<Route path="/admin/calendar" element={<Calendar />} />
									<Route path="/admin/analytics" element={<Analytics />} />
									<Route path="/admin/requirements" element={<AdminRequirements />} />
									<Route path="/admin/offices" element={<OfficeHolds />} />
									<Route path="/admin/settings" element={<Settings />} />
								</Route>

								{/* Student Routes */}
								<Route element={<ProtectedRoute allowedRoles={["Student"]} />}>
									<Route path="/student" element={<StudentDashboard />} />
									<Route path="/student/calendar" element={<Calendar />} />
								</Route>

								{/* Org Routes */}
								<Route
									element={<ProtectedRoute allowedRoles={["Organization"]} />}
								>
									<Route path="/org" element={<OrgDashboard />} />
									<Route path="/org/students" element={<OrgStudents />} />
									<Route
										path="/org/students/:id"
										element={<OrgStudentDetail />}
									/>
									<Route
										path="/org/requirements"
										element={<OrgRequirements />}
									/>
									<Route
										path="/org/uploads"
										element={<OrgUploads />}
									/>
									<Route path="/org/report" element={<OrgReports />} />
									<Route path="/org/calendar" element={<Calendar />} />
								</Route>

								{/* Office Focal Routes */}
								<Route element={<ProtectedRoute allowedRoles={["Office"]} />}>
									<Route path="/office" element={<OfficeDashboard />} />
									<Route path="/office/holds" element={<OfficeDashboard />} />
								</Route>

								{/* Common Protected Routes */}
								<Route path="/profile" element={<Profile />} />
								<Route path="/settings" element={<Settings />} />
								<Route path="/contact" element={<Contact />} />
								<Route path="/notifications" element={<Notifications />} />
							</Route>
						</Route>

						{/* Root redirect */}
						<Route path="/" element={<Navigate to="/login" replace />} />
						<Route path="*" element={<Navigate to="/" replace />} />
					</Routes>
				</Router>
				</AuthProvider>
			</ToastProvider>
		</ThemeProvider>
	);
}

export default App;
