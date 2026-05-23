import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Login: React.FC = () => {
	const [accountId, setAccountId] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [isLoading, setIsLoading] = useState(false);

	const { login, user } = useAuth();
	const navigate = useNavigate();

	useEffect(() => {
		if (user) {
			const targets: Record<string, string> = {
				Admin: "/admin",
				SuperAdmin: "/admin",
				Student: "/student",
				Organization: "/org",
			};
			navigate(targets[user.role] || "/", { replace: true });
		}
	}, [user, navigate]);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError("");
		setIsLoading(true);

		// Simulate network delay
		await new Promise((resolve) => setTimeout(resolve, 800));

		const loggedInUser = login(accountId, password);
		if (!loggedInUser) {
			setError("Invalid account identifier or password.");
			setIsLoading(false);
		}
	};

	return (
		<div className="flex w-full min-h-screen bg-linear-to-br from-white via-gray-50 to-blue-50">
			{/* Left Panel — Branding & Illustration (hidden on mobile) */}
			<div className="hidden lg:flex w-1/2 min-h-screen items-center justify-center">
				<div className="text-center px-12 max-w-md">
					{/* Brand monogram - Bigger Logo */}
					<div className="w-60 h-60 mx-auto mb-8 flex items-center justify-center">
						<img
							src="/logo.png"
							alt="OMSC Sync Logo"
							className="w-full h-full object-contain drop-shadow-lg"
						/>
					</div>
					{/* Title */}
					<h1 className="text-4xl font-bold text-primary-900 mb-4">
						OMSC Sync
					</h1>
					{/* Tagline */}
					<p className="text-lg text-gray-600 leading-relaxed">
						Occidental Mindoro State College — Integrated data driven
						platform
					</p>
					{/* Decorative dots */}
					<div className="flex justify-center gap-3 mt-12">
						<span className="w-3 h-3 rounded-full bg-primary-900/30"></span>
						<span className="w-3 h-3 rounded-full bg-primary-900/60"></span>
						<span className="w-3 h-3 rounded-full bg-primary-900/30"></span>
					</div>
				</div>
			</div>

			{/* Right Panel — Login Form */}
			<div className="w-full lg:w-1/2 flex flex-col justify-center px-8 lg:px-16 xl:px-24">
				<div className="w-full max-w-md mx-auto">
					{/* Mobile logo + brand name (visible only on small screens) */}
					<div className="flex items-center gap-4 mb-12 lg:hidden">
						<div className="w-16 h-16 flex items-center justify-center shrink-0">
							<img
								src="/logo.png"
								alt="OMSC Sync Logo"
								className="w-full h-full object-contain"
							/>
						</div>
						<div>
							<h1 className="text-3xl font-bold text-primary-900">OMSC Sync</h1>
							<p className="text-sm text-gray-600">Campus Management</p>
						</div>
					</div>

					{/* Login Card */}
					<div className="bg-white rounded-3xl shadow-xl p-8 lg:p-10 border border-gray-100">
						{/* Welcome heading */}
						<h2 className="text-3xl font-bold text-gray-900 mb-2 text-center">
							Welcome Back
						</h2>
						<p className="text-base text-gray-600 mb-8 text-center">
							Sign in to your account to continue
						</p>

						{/* Login form */}
						<form onSubmit={handleSubmit} className="space-y-6">
							{/* Account Identifier */}
							<div>
								<label
									htmlFor="account-id"
									className="block text-sm font-semibold text-gray-900 mb-3"
								>
									Account Identifier
								</label>
								<input
									type="text"
									id="account-id"
									value={accountId}
									onChange={(e) => setAccountId(e.target.value)}
									placeholder="e.g. ST903ABC123"
									className="w-full px-5 py-3 rounded-xl border border-gray-200 bg-gray-50 text-base text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition"
									required
								/>
							</div>

							{/* Password */}
							<div>
								<label
									htmlFor="password"
									className="block text-sm font-semibold text-gray-900 mb-3"
								>
									Password
								</label>
								<input
									type="password"
									id="password"
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									placeholder="Enter your password"
									className="w-full px-5 py-3 rounded-xl border border-gray-200 bg-gray-50 text-base text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition"
									required
								/>
							</div>

							{/* Error alert */}
							{error && (
								<div
									className="p-4 text-sm text-red-800 rounded-xl bg-red-50 border border-red-200"
									role="alert"
								>
									{error}
								</div>
							)}

							{/* Remember me + Forgot password */}
							<div className="flex items-center justify-between">
								<label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
									<input
										type="checkbox"
										defaultChecked
										className="w-4 h-4 rounded border-gray-300 text-primary-900 focus:ring-primary-500"
									/>
									Remember me
								</label>
								<a
									href="#"
									className="text-sm font-medium text-primary-900 hover:text-primary-800 transition"
								>
									Forgot password?
								</a>
							</div>

							{/* Sign In button */}
							<button
								type="submit"
								disabled={isLoading}
								className="w-full py-3 rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-base font-semibold transition active:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed mt-8"
							>
								{isLoading ? (
									<span className="flex items-center justify-center">
										<svg
											className="w-5 h-5 animate-spin mr-2"
											fill="none"
											viewBox="0 0 24 24"
										>
											<circle
												className="opacity-25"
												cx="12"
												cy="12"
												r="10"
												stroke="currentColor"
												strokeWidth="4"
											/>
											<path
												className="opacity-75"
												fill="currentColor"
												d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
											/>
										</svg>
										Signing In...
									</span>
								) : (
									"Sign In"
								)}
							</button>
						</form>

						{/* Sign up link */}
						<p className="text-center mt-8 text-base text-gray-600">
							Don't have an account?{" "}
							<a
								href="#"
								className="font-medium text-primary-900 hover:text-primary-800 transition"
							>
								Sign up
							</a>
						</p>
					</div>

					{/* Footer text */}
					<p className="text-center mt-8 text-xs text-gray-500">
						Protected by enterprise-grade security
					</p>
				</div>
			</div>
		</div>
	);
};

export default Login;
