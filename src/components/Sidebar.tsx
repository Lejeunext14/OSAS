import React from "react";
import { NavLink } from "react-router-dom";
import {
	LayoutDashboard,
	Users,
	Building2,
	Lock,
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

const AppSidebar: React.FC<AppSidebarProps> = ({
	isCollapsed,
	setIsCollapsed,
}) => {
	const { user } = useAuth();

	if (!user) return null;

	const isAdmin = user.role === "Admin" || user.role === "SuperAdmin";
	const isStudent = user.role === "Student";
	const isOrg = user.role === "Organization";

	const navItems = [
		...(isAdmin
			? [
					{ to: "/admin", icon: LayoutDashboard, label: "Dashboard" },
					{ to: "/admin/students", icon: Users, label: "Students" },
					{
						to: "/admin/organizations",
						icon: Building2,
						label: "Organizations",
					},
				]
			: []),
		...(isStudent
			? [{ to: "/student", icon: LayoutDashboard, label: "My Dashboard" }]
			: []),
		...(isOrg
			? [{ to: "/org", icon: LayoutDashboard, label: "Org Dashboard" }]
			: []),
		{ to: "/profile", icon: UserCircle, label: "Profile" },
		{ to: "/settings", icon: Settings, label: "Settings" },
	];

	return (
		<aside
			className={`fixed top-0 left-0 z-40 h-screen pt-20 transition-all duration-300 ease-in-out border-r border-gray-200 bg-white flex flex-col ${
				isCollapsed ? "w-20" : "w-64"
			}`}
		>
			<div className="flex-1 px-3 space-y-8 overflow-y-auto overflow-x-hidden">
				<nav className="space-y-1">
					{navItems.map((item, idx) => (
						<NavLink
							key={idx}
							to={item.to}
							className={({ isActive }) => `
                                flex items-center px-3 py-3 rounded-lg transition-all duration-200 group
                                ${
																	isActive
																		? "bg-primary-50 text-primary-700 font-medium"
																		: "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
																}
                            `}
						>
							<item.icon
								className={`h-6 w-6 shrink-0 ${isCollapsed ? "mx-auto" : "mr-3"} transition-colors`}
							/>
							{!isCollapsed && (
								<span className="text-sm whitespace-nowrap overflow-hidden transition-opacity duration-200">
									{item.label}
								</span>
							)}
							{/* Tooltip for collapsed state */}
							{isCollapsed && (
								<div className="absolute left-14 scale-0 group-hover:scale-100 transition-all duration-200 origin-left bg-gray-900 text-white text-xs rounded-md px-2 py-1 z-50 pointer-events-none whitespace-nowrap">
									{item.label}
								</div>
							)}
						</NavLink>
					))}
				</nav>

				<div className="pt-4 border-t border-gray-100 space-y-1">
					<div
						className={`flex items-center px-3 py-3 rounded-lg text-gray-400 cursor-not-allowed ${isCollapsed ? "justify-center" : ""}`}
					>
						<Lock
							className={`h-6 w-6 shrink-0 ${isCollapsed ? "mx-auto" : "mr-3"}`}
						/>
						{!isCollapsed && (
							<span className="text-sm">System Core (Locked)</span>
						)}
					</div>
				</div>
			</div>

			<div className="p-3 border-t border-gray-100">
				<button
					onClick={() => setIsCollapsed(!isCollapsed)}
					className="w-full flex items-center justify-center p-2 rounded-lg bg-gray-50 text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition-colors"
					title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
				>
					{isCollapsed ? (
						<ChevronRight size={20} />
					) : (
						<div className="flex items-center gap-2">
							<ChevronLeft size={20} />{" "}
							<span className="text-xs font-medium">Collapse</span>
						</div>
					)}
				</button>
			</div>
		</aside>
	);
};

export default AppSidebar;
