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
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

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
	const location = useLocation();
	const isPaymentsRoute = location.pathname.startsWith("/student/my-payments");
	const [paymentsOpen, setPaymentsOpen] = React.useState(isPaymentsRoute);

	React.useEffect(() => {
		if (isPaymentsRoute) {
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
			className={`fixed top-0 left-0 z-40 h-screen transition-all duration-300 ease-in-out border-r border-gray-200 bg-white flex flex-col ${
				isCollapsed ? "w-20" : "w-64"
			}`}
		>
			{/* Logo Section */}
			<div
				className={`border-b border-gray-100 flex-shrink-0 ${
					isCollapsed ? "text-center" : "bg-gradient-to-b from-white to-gray-50"
				}`}
			>
				<div
					className={`flex flex-col items-center justify-center ${
						isCollapsed ? "py-4" : "px-3 py-4 gap-2"
					}`}
				>
					<img
						src="/logo.png"
						alt="OMSC Sync"
						className={`rounded-lg/ ${isCollapsed ? "h-10 w-10" : "h-32 w-32"}`}
					/>
					{!isCollapsed && (
						<>
							<span className="text-lg font-bold text-gray-800">OMSC Sync</span>
							<span className="text-xs text-gray-500">OMSC Portal</span>
						</>
					)}
				</div>
			</div>

			<div className="flex-1 px-3 overflow-y-auto overflow-x-hidden">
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
											flex items-center relative rounded-lg transition-all duration-200 group
										${
											itemActive
												? "border-l-4 border-primary-700 bg-primary-50 text-primary-700 font-medium"
												: "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
										}
										${item.isChild ? "py-2 pl-8 pr-3" : "px-3 py-3"}
									`;
									}}
									>
										<item.icon
											className={`${item.isChild ? "h-4 w-4" : "h-6 w-6"} shrink-0 ${
												isCollapsed ? "mx-auto" : "mr-3"
											} transition-all duration-200 hover:scale-105`}
										/>
										{!isCollapsed && (
											<span
												className={`whitespace-nowrap overflow-hidden transition-opacity duration-200 ${
													item.isChild ? "text-xs" : "text-sm"
												}`}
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
										<div className="absolute left-full ml-2 scale-0 group-hover:scale-100 transition-all duration-200 origin-left bg-gray-900 text-white text-xs rounded-md px-2 py-1 z-50 pointer-events-none whitespace-nowrap">
											{item.label}
										</div>
									)}
								</NavLink>
							{isPaymentsItem && paymentsOpen && !isCollapsed && (
								<div className="mt-1 space-y-1 border-l border-gray-100 pl-3">
									{paymentSubItems.map((subItem) => (
										<NavLink
											key={subItem.to}
											to={subItem.to}
											end
											aria-label={subItem.label}
											className={({ isActive }) => `
												flex items-center rounded-lg py-2 pl-5 pr-3 transition-colors
												${
													isActive
														? "bg-primary-50 text-primary-700 font-medium"
														: "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
												}
											`}
										>
											<subItem.icon className="mr-3 h-4 w-4 shrink-0" />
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
			<div className="border-t border-gray-100">
				<div className="px-3 py-3">
					<div className={`flex items-center ${isCollapsed ? "justify-center" : "gap-3"}`}>
						<div className="h-8 w-8 rounded-full bg-primary-900 flex items-center justify-center text-white font-bold text-xs shrink-0">
							{getInitials(displayName)}
						</div>
						{!isCollapsed && (
							<div className="flex-1 min-w-0">
								<p className="text-sm font-semibold text-gray-900 truncate">{displayName}</p>
								<p className="text-xs text-gray-500 truncate">{user.accountId}</p>
							</div>
						)}
					</div>
					{!isCollapsed && (
						<button
							onClick={logout}
							className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
						>
							Sign Out
						</button>
					)}
				</div>
			</div>

			{/* Collapse Button */}
			<div className="border-t border-gray-100 p-3">
				<button
					type="button"
					onClick={() => setIsCollapsed(!isCollapsed)}
					className={`group flex h-10 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:bg-primary-50 hover:text-primary-900 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary-300 focus:ring-offset-2 ${
						isCollapsed ? "mx-auto w-10" : "w-full"
					}`}
					aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
					title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
				>
					{isCollapsed ? (
						<ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
					) : (
						<ChevronLeft className="h-5 w-5 transition-transform group-hover:-translate-x-0.5" />
					)}
				</button>
			</div>
		</aside>
	);
};

export default AppSidebar;
