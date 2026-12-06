import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { UserRole } from "../types/auth";

interface ProtectedRouteProps {
	allowedRoles?: UserRole[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles }) => {
	const { user, isLoading } = useAuth();

	if (isLoading) {
		return (
			<div className="flex items-center justify-center min-h-screen">
				<div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-900"></div>
			</div>
		);
	}

	if (!user) {
		return <Navigate to="/login" replace />;
	}

	if (allowedRoles && !allowedRoles.includes(user.role)) {
		// Redirect to their respective dashboard if they don't have access to this route
		const targets: Record<string, string> = {
			Admin: "/admin",
			SuperAdmin: "/admin",
			Student: "/student",
			Organization: "/org",
			Office: "/office",
		};
		return <Navigate to={targets[user.role] || "/"} replace />;
	}

	return <Outlet />;
};

export default ProtectedRoute;
