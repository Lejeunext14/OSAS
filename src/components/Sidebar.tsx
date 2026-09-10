import React from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
	LayoutDashboard,
	Users,
	Building2,
	ChevronDown,
	ClipboardList,
	FileText,
	Upload,
	Settings,
	ChevronLeft,
	ChevronRight,
	Sun,
	Moon,
	Monitor,
	Database,
	CalendarDays,
	BarChart3,
	LogOut,
	X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme, type Theme } from "../context/ThemeContext";

interface AppSidebarProps {
	isCollapsed: boolean;
	setIsCollapsed: (collapsed: boolean) => void;
	isMobile?: boolean;
	onCloseMobile?: () => void;
}

interface NavItem {
	to: string;
	icon: React.ElementType;
	label: string;
	isChild?: boolean;
}

const AppSidebar: React.FC<AppSidebarProps> = ({
	isCollapsed,
	setIsCollapsed,
	isMobile = false,
	onCloseMobile,
}) => {
	const { user, logout } = useAuth();
	const { theme, setTheme } = useTheme();
	const [themeSpinning, setThemeSpinning] = React.useState(false);
	const location = useLocation();
	const isPaymentsRoute = location.pathname.startsWith("/student/my-payments");
	const [paymentsOpen, setPaymentsOpen] = React.useState(isPaymentsRoute);

	React.useEffect(() => {
		if (isPaymentsRoute) {
			// eslint-disable-next-line react-hooks/set-state-in-effect
			setPaymentsOpen(true);
		}
	}, [isPaymentsRoute]);

	if (!user) return null;

	const isAdmin = user.role === "Admin" || user.role === "SuperAdmin";
	const isStudent = user.role === "Student";
	const isOrg = user.role === "Organization";

	const displayName =
		user.profile?.firstName || user.profile?.orgName || "User";

	const getInitials = (name: string) => {
		return name
			.split(" ")
			.map((n) => n[0])
			.join("")
			.toUpperCase()
			.substring(0, 2);
	};

	const navItems: NavItem[] = [
		...(isAdmin
			? [
					{ to: "/admin", icon: LayoutDashboard, label: "Dashboard" },
					{ to: "/admin/students", icon: Users, label: "Students" },
					{
						to: "/admin/organizations",
						icon: Building2,
						label: "Organizations",
					},
					{ to: "/admin/report", icon: FileText, label: "Report" },
					{
						to: "/admin/data-integration",
						icon: Upload,
						label: "Data Integration",
					},
					{
						to: "/admin/database-backup",
						icon: Database,
						label: "Database Backup",
					},
					{
						to: "/admin/calendar",
						icon: CalendarDays,
						label: "Calendar",
					},
					{
						to: "/admin/analytics",
						icon: BarChart3,
						label: "Clearance Analytics",
					},
{
						to: "/admin/analytics",
						icon: BarChart3,
						label: "Clearance Analytics",
					},
					{
						to: "/admin/settings",
						icon: Settings,
						label: "Settings",
					},
				]
			: []),
		...(isStudent
			? [
					{ to: "/student", icon: LayoutDashboard, label: "Dashboard" },
					{
						to: "/student/calendar",
						icon: CalendarDays,
						label: "Calendar",
					},
				]
			: []),
		...(isOrg
			? [
					{
						to: "/org",
						icon: LayoutDashboard,
						label: "Organization Dashboard",
					},
					{ to: "/org/students", icon: Users, label: "Students" },
					{
						to: "/org/requirements",
						icon: ClipboardList,
						label: "Requirements",
					},
					{
						to: "/org/uploads",
						icon: Upload,
						label: "Uploads",
					},
					{ to: "/org/report", icon: FileText, label: "Reports" },
					{ to: "/org/calendar", icon: CalendarDays, label: "Calendar" },
					]
					: []),
					// { to: "/profile", icon: UserCircle, label: "Profile" },
					...(isAdmin
						? []
						: [{ to: "/settings", icon: Settings, label: "Settings" }]),
					];
	return (
		<aside
			className={`${
				isMobile
					? "relative h-full w-full border-r-0"
					: `fixed top-0 left-0 z-40 h-screen ${isCollapsed ? "w-20" : "w-64"}`
			} transition-all duration-300 ease-in-out border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex flex-col shadow-sm`}
		>
			{/* Logo Section */}
			<div
				className={`shrink-0 transition-all duration-300 ${
					isCollapsed ? "px-2 py-6" : "px-6 py-8"
				}`}
			>
				<div
					className={`flex items-center ${
						isCollapsed ? "justify-center" : "gap-3"
					}`}
				>
					<div className="relative group">
						<div className="absolute -inset-1 bg-linear-to-r from-primary-600 to-primary-900 rounded-xl blur opacity-25 group-hover:opacity-50 transition duration-300"></div>
						<img
							src="/logo.png"
							alt="OMSC Sync"
							className={`relative rounded-[100px] bg-white shadow-sm transition-all duration-300 ${
								isCollapsed ? "h-10 w-10 p-1" : "h-12 w-12 p-1.5"
							}`}
						/>
					</div>
					{!isCollapsed && (
						<div className="flex flex-col flex-1 min-w-0">
							<span className="text-xl font-black text-gray-900 dark:text-gray-100 tracking-tighter uppercase">
								OMSC{" "}
								<span className="text-primary-900 dark:text-primary-400">
									Sync
								</span>
							</span>
							<span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-none">
								{isAdmin ? "Admin Portal" : isOrg ? "Org Portal" : "Student Portal"}
							</span>
						</div>
					)}
					{isMobile && onCloseMobile && (
						<button
							type="button"
							onClick={onCloseMobile}
							className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors ml-auto"
							aria-label="Close sidebar"
						>
							<X size={20} />
						</button>
					)}
				</div>
			</div>

			<div className="flex-1 px-3 overflow-y-auto overflow-x-hidden space-y-6 pt-4">
				<nav className="space-y-1">
					{navItems.map((item) => {
						const isPaymentsItem = item.to === "/student/my-payments";

						return (
							<React.Fragment key={item.to}>
								<NavLink
									to={item.to}
									end
									aria-label={item.label}
									onClick={() => {
										if (isPaymentsItem) {
											setPaymentsOpen((current) => !current);
										}
										if (isMobile && onCloseMobile) {
											onCloseMobile();
										}
									}}
									className={({ isActive }) => {
										const itemActive =
											isActive || (isPaymentsItem && isPaymentsRoute);

										return `
											flex items-center relative rounded-xl transition-all duration-200 group mb-1
										${
											itemActive
												? "bg-primary-900 text-white shadow-lg shadow-primary-900/20 font-semibold"
												: "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100"
										}
										${item.isChild ? "py-2 pl-8 pr-3" : "px-3 py-3"}
									`;
									}}
								>
									<item.icon
										className={`${item.isChild ? "h-4 w-4" : "h-5 w-5"} shrink-0 ${
											isCollapsed ? "mx-auto" : "mr-3"
										} transition-all duration-200 group-hover:scale-110`}
									/>
									{!isCollapsed && (
										<span
											className={`whitespace-nowrap overflow-hidden transition-opacity duration-200 text-sm`}
										>
											{item.label}
										</span>
									)}
									{isPaymentsItem && !isCollapsed && (
										<ChevronDown
											className={`ml-auto h-4 w-4 transition-transform ${
												paymentsOpen ? "rotate-180" : ""
											}`}
										/>
									)}
									{/* Tooltip for collapsed state */}
									{isCollapsed && (
										<div className="absolute left-full ml-4 scale-0 group-hover:scale-100 transition-all duration-200 origin-left bg-gray-900 dark:bg-black text-white text-[10px] font-bold uppercase tracking-wider rounded-lg px-3 py-2 z-50 pointer-events-none whitespace-nowrap shadow-xl">
											{item.label}
										</div>
									)}
								</NavLink>
							</React.Fragment>
						);
					})}
				</nav>
			</div>

			{/* Bottom Controls */}
			<div className="shrink-0 border-t border-gray-100 dark:border-gray-800 p-3 space-y-2">
				{/* Profile Section */}
				<div
					className={`flex items-center ${isCollapsed ? "justify-center" : "gap-3 px-1 py-1"}`}
				>
					<div className="relative shrink-0">
						<div className="h-9 w-9 rounded-xl bg-linear-to-br from-primary-700 to-primary-900 flex items-center justify-center text-white font-bold text-xs shadow-sm transition-transform duration-200 hover:scale-105">
							{getInitials(displayName)}
						</div>
						<span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-gray-900 bg-green-500" />
					</div>
					{!isCollapsed && (
						<div className="flex-1 min-w-0">
							<p className="text-xs font-bold text-gray-900 dark:text-gray-100 truncate tracking-tight">
								{displayName}
							</p>
							<p className="text-[9px] font-semibold text-gray-400 truncate uppercase tracking-widest">
								{user.role}
							</p>
						</div>
					)}
				</div>

				{/* Action Buttons Row */}
				<div
					className={`flex ${isCollapsed ? "flex-col items-center gap-1" : "gap-1"}`}
				>
					{/* Theme Toggle */}
					<button
						onClick={() => {
							setThemeSpinning(true);
							const modes: Theme[] = ["light", "dark", "system"];
							const nextMode =
								modes[(modes.indexOf(theme) + 1) % modes.length];
							setTheme(nextMode);
						}}
						className={`flex items-center justify-center rounded-lg transition-all duration-200 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-primary-900 dark:hover:text-primary-400 ${
							isCollapsed
								? "h-9 w-9"
								: "h-9 flex-1 gap-1.5"
						}`}
						title={`Theme: ${theme.charAt(0).toUpperCase() + theme.slice(1)}`}
					>
						<span
							className={`block ${themeSpinning ? "theme-spin" : ""}`}
							onAnimationEnd={() => setThemeSpinning(false)}
						>
							{theme === "light" && <Sun size={15} />}
							{theme === "dark" && <Moon size={15} />}
							{theme === "system" && <Monitor size={15} />}
						</span>
						{!isCollapsed && (
							<span className="text-[9px] font-bold uppercase tracking-wider">
								{theme}
							</span>
						)}
					</button>

					{/* Logout Button */}
					<button
						onClick={logout}
						className={`flex items-center justify-center rounded-lg transition-all duration-200 hover:bg-red-50 dark:hover:bg-red-900/10 text-gray-400 hover:text-red-600 ${
							isCollapsed ? "h-9 w-9" : "h-9 flex-1 gap-1.5"
						}`}
						title="Sign Out"
					>
						<LogOut size={15} />
						{!isCollapsed && (
							<span className="text-[9px] font-bold uppercase tracking-wider">
								Sign Out
							</span>
						)}
					</button>

					{/* Collapse Button */}
					{!isMobile && (
						<button
							onClick={() => setIsCollapsed(!isCollapsed)}
							className={`flex items-center justify-center rounded-lg transition-all duration-200 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 ${
								isCollapsed ? "h-9 w-9" : "h-9 flex-1 gap-1.5"
							}`}
							title={
								isCollapsed ? "Expand sidebar" : "Collapse sidebar"
							}
						>
							{isCollapsed ? (
								<ChevronRight size={15} />
							) : (
								<>
									<ChevronLeft size={15} />
									<span className="text-[9px] font-bold uppercase tracking-wider">
										Collapse
									</span>
								</>
							)}
						</button>
					)}
				</div>
			</div>
		</aside>
	);
};

export default AppSidebar;
