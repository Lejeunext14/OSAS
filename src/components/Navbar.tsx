import React from "react";
import {
	Navbar,
	NavbarBrand,
	Dropdown,
	DropdownHeader,
	DropdownItem,
	DropdownDivider,
} from "flowbite-react";
import { useAuth } from "../context/AuthContext";

const AppNavbar: React.FC = () => {
	const { user, logout } = useAuth();

	if (!user) return null;

	const getInitials = (name?: string) => {
		if (!name) return "U";
		return name
			.split(" ")
			.map((n) => n[0])
			.join("")
			.toUpperCase()
			.substring(0, 2);
	};

	const displayName = user.profile.firstName || user.profile.orgName || "User";

	return (
		<Navbar
			fluid
			border
			className="fixed top-0 z-50 w-full bg-white border-b border-gray-200 py-3"
		>
			<NavbarBrand href="/">
				<div className="flex items-center gap-2">
					<img
						src="/logo.png"
						alt="OMSC Sync"
						className="h-8 w-8 rounded-lg object-cover"
					/>
					<span className="self-center text-xl font-bold sm:text-2xl whitespace-nowrap text-primary-900">
						OMSC Sync
					</span>
				</div>
			</NavbarBrand>
			<div className="flex md:order-2">
				<Dropdown
					arrowIcon={false}
					inline
					label={
						<div className="w-8 h-8 rounded-full bg-primary-900 flex items-center justify-center text-white font-bold text-xs cursor-pointer focus:ring-4 focus:ring-gray-300">
							{getInitials(displayName)}
						</div>
					}
				>
					<DropdownHeader>
						<span className="block text-sm font-semibold">{displayName}</span>
						<span className="block truncate text-xs font-medium text-gray-500">
							{user.accountId}
						</span>
					</DropdownHeader>
					<DropdownItem href="/admin">Dashboard</DropdownItem>
					<DropdownItem href="/settings">Settings</DropdownItem>
					<DropdownDivider />
					<DropdownItem onClick={logout} className="text-red-600">
						Sign out
					</DropdownItem>
				</Dropdown>
			</div>
		</Navbar>
	);
};

export default AppNavbar;
