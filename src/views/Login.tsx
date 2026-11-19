import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Sun, Moon, Monitor, Eye, EyeOff, ShieldAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme, type Theme } from "../context/ThemeContext";
import StudentSelfRegistrationModal from "../components/shared/StudentSelfRegistrationModal";
import ForgotPasswordModal from "../components/shared/ForgotPasswordModal";

const Login: React.FC = () => {
	const [studentId, setStudentId] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [error, setError] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const [themeSpinning, setThemeSpinning] = useState(false);
	const [showRegisterModal, setShowRegisterModal] = useState(false);
	const [showForgotModal, setShowForgotModal] = useState(false);

	const { login, user } = useAuth();
	const { theme, setTheme } = useTheme();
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

		await new Promise((resolve) => setTimeout(resolve, 800));

		try {
			const loggedInUser = await login(studentId, password);
			if (!loggedInUser) {
				setError("Invalid identifier or password.");
			}
		} catch (err: unknown) {
			const error = err as Error;
			setError(error?.message || "Invalid identifier or password.");
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<div className="min-h-screen bg-linear-to-br from-white via-blue-50 to-indigo-100 dark:from-gray-950 dark:via-gray-900 dark:to-primary-950/20 flex items-center justify-center p-4 sm:p-6 relative transition-colors duration-500 overflow-hidden">
			{/* Ambient background decorations */}
			<div className="fixed -top-48 -left-48 w-xl h-144 rounded-full bg-primary-900/5 dark:bg-primary-400/5 blur-3xl pointer-events-none" />
			<div className="fixed -bottom-48 -right-48 w-xl h-144 rounded-full bg-indigo-500/5 dark:bg-indigo-400/5 blur-3xl pointer-events-none" />

			{/* Theme Switcher — Top Right */}
			<div className="fixed top-4 right-4 md:top-6 md:right-6 z-50">
				<button
					onClick={() => {
						setThemeSpinning(true);
						const modes: Theme[] = ["light", "dark", "system"];
						const nextMode = modes[(modes.indexOf(theme) + 1) % modes.length];
						setTheme(nextMode);
					}}
					className="p-3 rounded-2xl bg-white/80 dark:bg-gray-800/80 backdrop-blur-md border border-gray-100 dark:border-gray-700 shadow-xl shadow-primary-900/5 text-primary-900 dark:text-primary-400 hover:scale-110 active:scale-95 transition-all duration-300"
					title={`Switch Theme (Current: ${theme.charAt(0).toUpperCase() + theme.slice(1)})`}
				>
					<span
						className={`block ${themeSpinning ? "theme-spin" : ""}`}
						onAnimationEnd={() => setThemeSpinning(false)}
					>
						{theme === "light" && <Sun size={20} />}
						{theme === "dark" && <Moon size={20} />}
						{theme === "system" && <Monitor size={20} />}
					</span>
				</button>
			</div>

			{/* Centered Login Container — Logo + Form together */}
			<div className="w-full max-w-md relative z-10">
				{/* Logo + Branding */}
				<div className="text-center mb-8">
					<div className="w-20 h-20 mx-auto mb-5 rounded-2xl bg-white dark:bg-gray-900 p-3.5 shadow-lg shadow-primary-900/10 border border-gray-100 dark:border-gray-800 flex items-center justify-center">
						<img
							src="/logo.png"
							alt="OMSC Sync"
							className="w-full h-full object-contain"
						/>
					</div>
					<h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
						OMSC{" "}
						<span className="text-primary-900 dark:text-primary-400">
							Sync
						</span>
					</h1>
					<p className="text-sm text-gray-500 dark:text-gray-400 mt-1.5 font-medium">
						Occidental Mindoro State College
					</p>
				</div>

				{/* Login Card */}
				<div className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl rounded-3xl shadow-2xl shadow-primary-900/10 border border-white/50 dark:border-gray-800/50 p-8">
					<div className="mb-6">
						<h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
							Welcome Back
						</h2>
						<p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
							Sign in to your account to continue
						</p>
					</div>

					<form onSubmit={handleSubmit} className="space-y-5">
						{/* Account Identifier */}
						<div>
							<label
								htmlFor="student-id"
								className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2"
							>
								ID
							</label>
							<input
								type="text"
								id="student-id"
								value={studentId}
								onChange={(e) => setStudentId(e.target.value)}
								placeholder="e.g. 903XXXXXX, ORG-..., ADM..."
								className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30 dark:focus:ring-primary-400/20 focus:border-primary-500 dark:focus:border-primary-400 transition-all duration-200"
								required
							/>
						</div>

						{/* Password */}
						<div>
							<label
								htmlFor="password"
								className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2"
							>
								Password
							</label>
							<div className="relative">
								<input
									type={showPassword ? "text" : "password"}
									id="password"
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									placeholder="Enter your password"
									className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30 dark:focus:ring-primary-400/20 focus:border-primary-500 dark:focus:border-primary-400 transition-all duration-200 pr-12"
									required
								/>
								<button
									type="button"
									onClick={() => setShowPassword(!showPassword)}
									className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
									tabIndex={-1}
								>
									{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
								</button>
							</div>
						</div>

						{/* Error alert */}
						{error && (
							<div
								className={`p-4 text-xs font-medium rounded-xl border backdrop-blur-sm ${
									error.toLowerCase().includes("physical") || error.toLowerCase().includes("pending")
										? "text-amber-800 dark:text-amber-300 bg-amber-50/90 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/50"
										: "text-red-800 dark:text-red-400 bg-red-50/80 dark:bg-red-900/20 border-red-200/80 dark:border-red-900/30"
								}`}
								role="alert"
							>
								<div className="flex items-start gap-2.5">
									{error.toLowerCase().includes("physical") || error.toLowerCase().includes("pending") ? (
										<ShieldAlert className="shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" size={16} />
									) : null}
									<div className="leading-relaxed">{error}</div>
								</div>
							</div>
						)}

						{/* Remember me + Forgot password */}
						<div className="flex items-center justify-between">
							<label className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 cursor-pointer select-none">
								<input
									type="checkbox"
									defaultChecked
									className="w-4 h-4 rounded border-gray-300 dark:border-gray-700 text-primary-900 focus:ring-primary-500/30 dark:bg-gray-800"
								/>
								Remember me
							</label>
							<button
								type="button"
								onClick={() => setShowForgotModal(true)}
								className="text-sm font-semibold text-primary-900 dark:text-primary-400 hover:text-primary-800 dark:hover:text-primary-300 transition"
							>
								Forgot password?
							</button>
						</div>

						{/* Sign In button */}
						<button
							type="submit"
							disabled={isLoading}
							className="w-full py-3.5 rounded-xl bg-linear-to-r from-primary-800 to-primary-900 hover:from-primary-900 hover:to-primary-950 dark:from-primary-700 dark:to-primary-800 dark:hover:from-primary-600 dark:hover:to-primary-700 text-white text-sm font-bold tracking-wide transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-primary-900/25 dark:shadow-black/20 active:scale-[0.98]"
						>
							{isLoading ? (
								<span className="flex items-center justify-center gap-2">
									<svg
										className="w-4 h-4 animate-spin"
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

					{/* Account request / Student registration note */}
					<div className="text-center mt-6 text-sm text-gray-500 dark:text-gray-400">
						Don't have an account?{" "}
						<button
							type="button"
							onClick={() => setShowRegisterModal(true)}
							className="font-bold text-primary-900 dark:text-primary-400 hover:underline cursor-pointer"
						>
							Apply / Register as Student
						</button>
					</div>
				</div>

				{/* Footer text */}
				<p className="text-center mt-6 text-[11px] font-medium text-gray-400 dark:text-gray-600">
                    Your account is protected
				</p>
			</div>

			{/* Forgot Password Modal (mounted only while open so each attempt starts fresh) */}
			{showForgotModal && (
				<ForgotPasswordModal show onClose={() => setShowForgotModal(false)} />
			)}

			{/* Student Online Self-Registration Modal */}
			<StudentSelfRegistrationModal
				show={showRegisterModal}
				onClose={() => setShowRegisterModal(false)}
				onSuccess={(newId) => {
					setStudentId(newId);
				}}
			/>
		</div>
	);
};

export default Login;
