import React, { useState } from "react";
import { KeyRound, ShieldCheck, CheckCircle2, ArrowRight, ArrowLeft } from "lucide-react";
import CustomModal from "./CustomModal";
import { api } from "../../services/api";

interface ForgotPasswordModalProps {
	show: boolean;
	onClose: () => void;
	initialEmail?: string;
}

type Step = "request" | "code" | "done";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ForgotPasswordModal: React.FC<ForgotPasswordModalProps> = ({ show, onClose, initialEmail = "" }) => {
	const [step, setStep] = useState<Step>("request");
	const [email, setEmail] = useState(initialEmail);
	const [code, setCode] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);

	const handleRequest = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);

		const trimmed = email.trim();
		if (!EMAIL_PATTERN.test(trimmed)) {
			setError("Enter the email address registered to your account.");
			return;
		}

		setIsSubmitting(true);
		try {
			await api.auth.forgotPassword(trimmed);
			setEmail(trimmed);
			setStep("code");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not send the reset code. Please try again.");
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleReset = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);

		if (!/^\d{6}$/.test(code.trim())) {
			setError("Enter the 6-digit code from your email.");
			return;
		}
		if (newPassword.length < 6) {
			setError("New password must be at least 6 characters long.");
			return;
		}
		if (newPassword !== confirmPassword) {
			setError("Passwords do not match.");
			return;
		}

		setIsSubmitting(true);
		try {
			await api.auth.resetPassword({ email: email.trim(), code: code.trim(), newPassword });
			setStep("done");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not reset your password. Please try again.");
		} finally {
			setIsSubmitting(false);
		}
	};

	const inputClass =
		"w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-3 text-sm text-gray-900 placeholder-gray-400 transition-all focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30 dark:border-gray-700 dark:bg-gray-800/50 dark:text-gray-100 dark:placeholder-gray-500 dark:focus:border-primary-400";
	const labelClass = "mb-2 block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400";

	return (
		<CustomModal
			show={show}
			onClose={onClose}
			title={step === "done" ? "Password Reset" : "Forgot Password"}
			subtitle={step === "done" ? "You can sign in again" : "Reset with a code sent to your email"}
			icon={step === "done" ? CheckCircle2 : KeyRound}
			maxWidth="max-w-md"
		>
			{step === "done" ? (
				<div className="space-y-6 py-2 text-left">
					<div className="space-y-3 rounded-3xl border border-green-200 bg-green-50 p-6 text-green-900 dark:border-green-900/40 dark:bg-green-950/20 dark:text-green-200">
						<p className="text-sm font-bold">Your password has been reset.</p>
						<p className="text-xs leading-relaxed">
							Sign in with your ID number and your new password. Any previous session on another device has been
							signed out.
						</p>
					</div>
					<button
						type="button"
						onClick={onClose}
						className="w-full rounded-xl bg-linear-to-r from-primary-800 to-primary-900 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary-900/25 transition-all hover:from-primary-900 hover:to-primary-950 active:scale-[0.98]"
					>
						Back to Sign In
					</button>
				</div>
			) : step === "request" ? (
				<form onSubmit={handleRequest} className="space-y-6 py-1 text-left">
					<div className="rounded-2xl border border-primary-100 bg-primary-50 p-5 text-xs leading-relaxed text-primary-900 dark:border-primary-900/30 dark:bg-primary-900/10 dark:text-primary-300">
						Enter the email address bound to your OMSCSync account. We will send a 6-digit code that expires in 15
						minutes.
					</div>

					<div>
						<label htmlFor="forgot-email" className={labelClass}>
							Account Email
						</label>
						<input
							id="forgot-email"
							type="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							placeholder="e.g. 903XXXXXX@omsc.edu.ph"
							className={inputClass}
							autoComplete="email"
						/>
					</div>

					{error && (
						<div className="rounded-xl border border-red-200/80 bg-red-50/80 p-4 text-xs font-medium text-red-800 dark:border-red-900/30 dark:bg-red-900/20 dark:text-red-400" role="alert">
							{error}
						</div>
					)}

					<button
						type="submit"
						disabled={isSubmitting}
						className="flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-primary-800 to-primary-900 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary-900/25 transition-all hover:from-primary-900 hover:to-primary-950 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
					>
						{isSubmitting ? "Sending code..." : "Send Reset Code"}
						{!isSubmitting && <ArrowRight size={16} />}
					</button>
				</form>
			) : (
				<form onSubmit={handleReset} className="space-y-5 py-1 text-left">
					<div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs leading-relaxed text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
						If <span className="font-black break-all">{email}</span> is registered to an account, a 6-digit code is
						on its way. Enter it below with your new password.
					</div>

					<div>
						<label htmlFor="reset-code" className={labelClass}>
							6-Digit Reset Code
						</label>
						<input
							id="reset-code"
							type="text"
							inputMode="numeric"
							maxLength={6}
							value={code}
							onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
							placeholder="000000"
							className={`${inputClass} text-center text-lg font-black tracking-[0.5em]`}
						/>
					</div>

					<div>
						<label htmlFor="reset-password" className={labelClass}>
							New Password
						</label>
						<input
							id="reset-password"
							type="password"
							value={newPassword}
							onChange={(e) => setNewPassword(e.target.value)}
							placeholder="At least 6 characters"
							className={inputClass}
							autoComplete="new-password"
						/>
					</div>

					<div>
						<label htmlFor="reset-confirm-password" className={labelClass}>
							Confirm New Password
						</label>
						<input
							id="reset-confirm-password"
							type="password"
							value={confirmPassword}
							onChange={(e) => setConfirmPassword(e.target.value)}
							placeholder="Re-enter new password"
							className={inputClass}
							autoComplete="new-password"
						/>
					</div>

					{error && (
						<div className="rounded-xl border border-red-200/80 bg-red-50/80 p-4 text-xs font-medium text-red-800 dark:border-red-900/30 dark:bg-red-900/20 dark:text-red-400" role="alert">
							{error}
						</div>
					)}

					<button
						type="submit"
						disabled={isSubmitting}
						className="flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-primary-800 to-primary-900 py-3.5 text-sm font-bold text-white shadow-lg shadow-primary-900/25 transition-all hover:from-primary-900 hover:to-primary-950 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
					>
						<ShieldCheck size={16} />
						{isSubmitting ? "Resetting..." : "Reset Password"}
					</button>

					<button
						type="button"
						onClick={() => {
							setStep("request");
							setError(null);
						}}
						className="flex w-full items-center justify-center gap-1.5 text-xs font-bold text-gray-500 transition hover:text-primary-900 dark:text-gray-400 dark:hover:text-primary-400"
					>
						<ArrowLeft size={14} /> Use a different email
					</button>
				</form>
			)}
		</CustomModal>
	);
};

export default ForgotPasswordModal;
