import React, { useState } from "react";
import { Outlet } from "react-router-dom";
import AppNavbar from "../components/Navbar";
import AppSidebar from "../components/Sidebar";

const DashboardLayout: React.FC = () => {
	const [isCollapsed, setIsCollapsed] = useState(false);

	return (
		<div className="bg-gray-50 min-h-screen">
			<AppNavbar />
			<AppSidebar isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />
			<main
				className={`p-4 pt-20 transition-all duration-300 ${isCollapsed ? "sm:ml-20" : "sm:ml-64"}`}
			>
				<div className="p-4 mt-4">
					<Outlet />
				</div>
			</main>
			<footer
				className={`p-4 bg-white border-t border-gray-200 shadow md:flex md:items-center md:justify-between md:p-6 transition-all duration-300 ${isCollapsed ? "sm:pl-20" : "sm:pl-72"}`}
			>
				<span className="text-sm text-gray-500 sm:text-center">
					© 2026{" "}
					<a href="#" className="hover:underline">
						OMSC Sync™
					</a>
					. Occidental Mindoro State College.
				</span>
				<ul className="flex flex-wrap items-center mt-3 text-sm font-medium text-gray-500 sm:mt-0">
					<li>
						<a href="#" className="hover:underline me-4 md:me-6">
							Privacy Policy
						</a>
					</li>
					<li>
						<a href="#" className="hover:underline me-4 md:me-6">
							Terms of Service
						</a>
					</li>
					<li>
						<a href="#" className="hover:underline">
							Contact
						</a>
					</li>
				</ul>
			</footer>
		</div>
	);
};

export default DashboardLayout;
