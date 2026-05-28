import {
	BrowserRouter as Router,
	Routes,
	Route,
	Navigate,
} from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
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
import StudentDashboard from "./views/StudentDashboard";
import StudentClearance from "./views/student/Clearance";
import OrgDashboard from "./views/OrgDashboard";
import OrgStudents from "./views/org/Students";
import OrgRequirements from "./views/org/Requirements";
import OrgUploadsSubmissions from "./views/org/UploadsSubmissions";
import OrgReports from "./views/org/Reports";
import OrgStudentDetail from "./views/org/StudentDetail";
// import Profile from "./views/Profile";
import Settings from "./views/Settings";
import Contact from "./views/Contact";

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
								</Route>

								{/* Student Routes */}
								<Route element={<ProtectedRoute allowedRoles={["Student"]} />}>
									<Route path="/student" element={<StudentDashboard />} />
									<Route
										path="/student/requirements"
										element={<StudentClearance />}
									/>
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
										path="/org/uploads-submissions"
										element={<OrgUploadsSubmissions />}
									/>
									<Route path="/org/report" element={<OrgReports />} />
									<Route path="/org/calendar" element={<Calendar />} />
								</Route>

								{/* Common Protected Routes */}
								{/* <Route path="/profile" element={<Profile />} /> */}
								<Route path="/settings" element={<Settings />} />
								<Route path="/contact" element={<Contact />} />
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
