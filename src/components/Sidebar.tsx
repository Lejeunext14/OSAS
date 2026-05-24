import React from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
	LayoutDashboard,
	Users,
	Building2,
	ChevronDown,
	ClipboardCheck,
	ClipboardList,
	CreditCard,
	FileText,
	Upload,
	Settings,
	UserCircle,
	ChevronLeft,
	ChevronRight,
	Sun,
	Moon,
	Monitor,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme, type Theme } from "../context/ThemeContext";

interface AppSidebarProps {
	isCollapsed: boolean;
	setIsCollapsed: (collapsed: boolean) => void;
}

interface NavItem {
	to: string;
	icon: React.ElementType;
	label: string;
	isChild?: boolean;
}

const AppSidebar: React.FC<AppSidebarProps> = ({ isCollapsed, setIsCollapsed }) => {
	const { user, logout } = useAuth();
	const { theme, setTheme } = useTheme();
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

	const displayName = user.profile?.firstName || user.profile?.orgName || "User";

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
					{
						to: "/admin/clearance-monitoring",
						icon: ClipboardCheck,
						label: "Clearance Monitoring",
					},
					{ to: "/admin/report", icon: FileText, label: "Report" },
				]
			: []),
		...(isStudent
			? [
					{ to: "/student", icon: LayoutDashboard, label: "My Dashboard" },
					{ to: "/student/clearance", icon: ClipboardCheck, label: "Clearance" },
					{
						to: "/student/requirements-checklist",
						icon: ClipboardList,
						label: "Requirements Checklist",
					},
					{ to: "/student/my-payments", icon: CreditCard, label: "My Payments" },
				]
			: []),
		...(isOrg
			? [
					{ to: "/org", icon: LayoutDashboard, label: "Org Dashboard" },
					{ to: "/org/students", icon: Users, label: "Students" },
					{ to: "/org/requirements", icon: ClipboardList, label: "Requirements" },
					{
						to: "/org/uploads-submissions",
						icon: Upload,
						label: "Uploads & Submissions",
					},
					{ to: "/org/reports", icon: FileText, label: "Reports" },
				]
			: []),
		{ to: "/profile", icon: UserCircle, label: "Profile" },
		{ to: "/settings", icon: Settings, label: "Settings" },
	];

	const paymentSubItems: NavItem[] = [
		{
			to: "/student/my-payments/clearance-form",
			icon: FileText,
			label: "Clearance Form",
			isChild: true,
		},
		{
			to: "/student/my-payments/clubs/my-club",
			icon: Users,
			label: "Clubs / My Club",
			isChild: true,
		},
	];

	return (
		<aside
			className={`fixed top-0 left-0 z-40 h-screen transition-all duration-300 ease-in-out border-r border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex flex-col shadow-sm ${
				isCollapsed ? "w-20" : "w-64"
			}`}
		>
			{/* Logo Section */}
			<div
				className={`flex-shrink-0 transition-all duration-300 ${
					isCollapsed ? "px-2 py-6" : "px-6 py-8"
				}`}
			>
				<div
					className={`flex items-center ${
						isCollapsed ? "justify-center" : "gap-3"
					}`}
				>
					<div className="relative group">
						<div className="absolute -inset-1 bg-gradient-to-r from-primary-600 to-primary-900 rounded-xl blur opacity-25 group-hover:opacity-50 transition duration-300"></div>
						<img
							src="/logo.png"
							alt="OMSC Sync"
							className={`relative rounded-[100px] bg-white shadow-sm transition-all duration-300 ${
								isCollapsed ? "h-10 w-10 p-1" : "h-12 w-12 p-1.5"
							}`}
						/>
					</div>
					{!isCollapsed && (
						<div className="flex flex-col">
							<span className="text-xl font-black text-gray-900 dark:text-gray-100 tracking-tighter uppercase">
								OMSC <span className="text-primary-900 dark:text-primary-400">Sync</span>
							</span>
							<span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-none">
								Admin Portal
							</span>
						</div>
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
									}}
									className={({ isActive }) => {
										const itemActive = isActive || (isPaymentsItem && isPaymentsRoute);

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
							{isPaymentsItem && paymentsOpen && !isCollapsed && (
								<div className="mt-1 space-y-1 border-l-2 border-primary-100 dark:border-primary-900/30 ml-5 pl-3 mb-2">
									{paymentSubItems.map((subItem) => (
										<NavLink
											key={subItem.to}
											to={subItem.to}
											end
											aria-label={subItem.label}
											className={({ isActive }) => `
												flex items-center rounded-lg py-2 pl-4 pr-3 transition-all duration-200
												${
													isActive
														? "text-primary-900 dark:text-primary-400 font-bold bg-primary-50/50 dark:bg-primary-900/10"
														: "text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/50"
												}
											`}
										>
											<subItem.icon className="mr-3 h-3.5 w-3.5 shrink-0" />
											<span className="text-xs whitespace-nowrap">{subItem.label}</span>
										</NavLink>
									))}
									</div>
								)}
							</React.Fragment>
						);
					})}
				</nav>
			</div>

			{/* User Section */}
			<div className="p-4 space-y-4">
				{/* Theme Switcher */}
				<button
					onClick={() => {
						const modes: Theme[] = ["light", "dark", "system"];
						const nextMode = modes[(modes.indexOf(theme) + 1) % modes.length];
						setTheme(nextMode);
					}}
					className={`w-full flex items-center gap-3 p-3 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:text-primary-900 dark:hover:text-primary-400 transition-all duration-200 ${isCollapsed ? "justify-center" : ""}`}
					title={`Switch Theme (Current: ${theme.charAt(0).toUpperCase() + theme.slice(1)})`}
				>
					<div className="shrink-0">
						{theme === "light" && <Sun size={18} />}
						{theme === "dark" && <Moon size={18} />}
						{theme === "system" && <Monitor size={18} />}
					</div>
					{!isCollapsed && (
						<span className="text-[10px] font-black uppercase tracking-[0.2em]">
							Theme: <span className="text-gray-900 dark:text-gray-100 ml-1">{theme}</span>
						</span>
					)}
				</button>

				<div className={`rounded-2xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50 p-2 transition-all duration-300 ${isCollapsed ? "items-center" : ""}`}>
					<div className={`flex items-center ${isCollapsed ? "justify-center" : "gap-3 px-2 py-1"}`}>
						<div className="h-10 w-10 rounded-xl bg-primary-900 flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-inner">
							{getInitials(displayName)}
						</div>
						{!isCollapsed && (
							<div className="flex-1 min-w-0">
								<p className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate tracking-tight">{displayName}</p>
								<p className="text-[10px] font-medium text-gray-400 truncate uppercase tracking-widest">{user.role}</p>
							</div>
						)}
					</div>
					{!isCollapsed && (
						<button
							onClick={logout}
							className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-bold text-red-600 bg-white dark:bg-gray-800 border border-red-100 dark:border-red-900/30 hover:bg-red-50 dark:hover:bg-red-900/10 hover:border-red-200 rounded-xl transition-all duration-200"
						>
							Sign Out
						</button>
					)}
				</div>
			</div>

			{/* Collapse Button */}
			<div className="p-4 pt-0">
				<button
					type="button"
					onClick={() => setIsCollapsed(!isCollapsed)}
					className={`group flex h-10 items-center justify-center rounded-xl border border-gray-100 bg-white text-gray-400 shadow-sm transition-all duration-200 hover:border-primary-200 hover:bg-primary-50 hover:text-primary-900 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary-100 ${
						isCollapsed ? "mx-auto w-10" : "w-full"
					}`}
					aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
				>
					{isCollapsed ? (
						<ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
					) : (
						<div className="flex items-center gap-2">
							<ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
							<span className="text-[10px] font-black uppercase tracking-[0.2em]">Minimize</span>
						</div>
					)}
				</button>
			</div>
		</aside>
	);
};

export default AppSidebar;
