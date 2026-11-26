import React, { useEffect, useState } from "react";
import { Label, TextInput, Select } from "flowbite-react";
import { UserPlus, ShieldAlert, CheckCircle2, IdCard, Calendar, GraduationCap, MapPin, KeyRound, AlertCircle, Mail, UserCheck } from "lucide-react";
import { COURSE_OPTIONS } from "../../constants/courses";
import CustomModal from "./CustomModal";
import { api } from "../../services/api";

interface StudentSelfRegistrationModalProps {
	show: boolean;
	onClose: () => void;
	onSuccess?: (studentId: string) => void;
}

const REGISTRATION_LIMITS = {
	schoolId: 32,
	name: 100,
	email: 254,
	password: 128,
} as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u;
const SCHOOL_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function isValidEmail(email: string): boolean {
	if (email.length === 0 || email.length > REGISTRATION_LIMITS.email) return false;
	if (!EMAIL_PATTERN.test(email)) return false;

	const [localPart, domain] = email.split("@");
	if (!localPart || localPart.length > 64 || localPart.startsWith(".") || localPart.endsWith(".")) {
		return false;
	}
	if (localPart.includes("..") || domain.length > 253) return false;

	const labels = domain.split(".");
	return labels.length >= 2 && labels.every((label) =>
		label.length > 0 &&
		label.length <= 63 &&
		!label.startsWith("-") &&
		!label.endsWith("-") &&
		/^[A-Za-z0-9-]+$/.test(label)
	);
}

function parseBirthdate(value: string): string | null {
	if (value.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

	const parsed = new Date(`${value}T00:00:00.000Z`);
	if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return null;

	const today = new Date();
	today.setUTCHours(0, 0, 0, 0);
	if (parsed > today || parsed.getUTCFullYear() < 1900) return null;
	return value;
}

export const StudentSelfRegistrationModal: React.FC<StudentSelfRegistrationModalProps> = ({
	show,
	onClose,
	onSuccess,
}) => {
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [successData, setSuccessData] = useState<{ schoolId: string; name: string; claimed: boolean } | null>(null);
	const [pendingMatch, setPendingMatch] = useState<{
		recordName: string;
		schoolId: string;
		payload: Parameters<typeof api.auth.registerStudent>[0];
	} | null>(null);
	const [confirmInput, setConfirmInput] = useState("");

	// Sections are configurable in Settings; fall back to the legacy A–D list if
	// the public config endpoint is unavailable.
	const [sectionOptions, setSectionOptions] = useState<string[]>(["A", "B", "C", "D"]);

	const [formData, setFormData] = useState({
		schoolId: "",
		firstName: "",
		lastName: "",
		email: "",
		birthdate: "",
		course: "BSIT",
		yearLevel: "1st Year",
		section: "A",
		campus: "Mamburao",
		password: "",
		confirmPassword: "",
	});

	useEffect(() => {
		if (!show) return;
		let active = true;
		api.settings
			.getSections()
			.then((list) => {
				if (!active) return;
				const names = list.filter((section) => section.isActive).map((section) => section.name);
				if (names.length === 0) return;
				setSectionOptions(names);
				setFormData((prev) => (names.includes(prev.section) ? prev : { ...prev, section: names[0] }));
			})
			.catch(() => {
				/* keep the fallback list */
			});
		return () => {
			active = false;
		};
	}, [show]);

	const handleChange = (field: string, value: string) => {
		setFormData((prev) => ({ ...prev, [field]: value }));
	};

	const handleReset = () => {
		setError(null);
		setSuccessData(null);
		setPendingMatch(null);
		setConfirmInput("");
		setFormData({
			schoolId: "",
			firstName: "",
			lastName: "",
			email: "",
			birthdate: "",
			course: "BSIT",
			yearLevel: "1st Year",
			section: sectionOptions[0] || "A",
			campus: "Mamburao",
			password: "",
			confirmPassword: "",
		});
	};

	const handleClose = () => {
		handleReset();
		onClose();
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);

		const schoolId = formData.schoolId.trim();
		const firstName = formData.firstName.trim();
		const lastName = formData.lastName.trim();
		const email = formData.email.trim().toLowerCase();

		if (!schoolId || !firstName || !lastName || !email) {
			setError("Student ID number, First Name, Last Name, and email are required.");
			return;
		}

		if (schoolId.length > REGISTRATION_LIMITS.schoolId) {
			setError(`Student ID must be at most ${REGISTRATION_LIMITS.schoolId} characters.`);
			return;
		}
		if (firstName.length > REGISTRATION_LIMITS.name || lastName.length > REGISTRATION_LIMITS.name) {
			setError(`First and last names must be at most ${REGISTRATION_LIMITS.name} characters.`);
			return;
		}
		if (!SCHOOL_ID_PATTERN.test(schoolId)) {
			setError("Student ID may contain only letters, numbers, dots, hyphens, and underscores.");
			return;
		}
		if (!NAME_PATTERN.test(firstName) || !NAME_PATTERN.test(lastName)) {
			setError("Names may contain only letters, spaces, periods, apostrophes, and hyphens.");
			return;
		}
		if (!isValidEmail(email)) {
			setError("Enter a valid email address, e.g. juan.delacruz@omsu.edu.ph.");
			return;
		}

		const birthdate = parseBirthdate(formData.birthdate);
		if (!birthdate) {
			setError("Enter a valid birthdate between 1900 and today. It must match your physical Student ID.");
			return;
		}

		if (!formData.password || formData.password.length < 6) {
			setError("Password must be at least 6 characters long.");
			return;
		}
		if (formData.password.length > REGISTRATION_LIMITS.password) {
			setError(`Password must be at most ${REGISTRATION_LIMITS.password} characters long.`);
			return;
		}

		if (formData.password !== formData.confirmPassword) {
			setError("Passwords do not match.");
			return;
		}

		const payload = {
			schoolId,
			firstName,
			lastName,
			email,
			birthdate,
			course: formData.course,
			yearLevel: formData.yearLevel,
			section: formData.section,
			campus: formData.campus,
			password: formData.password,
		};

		setIsSubmitting(true);
		try {
			const response = await api.auth.registerStudent(payload);

			// An existing record matched the ID and name — ask the applicant to
			// confirm they are that person before linking the account.
			if (response.requiresConfirmation) {
				setPendingMatch({
					recordName: response.recordName || `${firstName} ${lastName}`,
					schoolId: response.schoolId || schoolId,
					payload,
				});
				setConfirmInput("");
				return;
			}

			setSuccessData({
				schoolId,
				name: `${firstName} ${lastName}`,
				claimed: Boolean(response.claimedExistingRecord),
			});

			if (onSuccess) {
				onSuccess(schoolId);
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to register. Please check your connection and try again.");
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleConfirmExisting = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!pendingMatch) return;
		setError(null);

		const typedId = confirmInput.trim();
		if (typedId.toLowerCase() !== pendingMatch.schoolId.trim().toLowerCase()) {
			setError("Type your Student ID exactly as it appears on your student record to confirm.");
			return;
		}

		setIsSubmitting(true);
		try {
			await api.auth.registerStudent({
				...pendingMatch.payload,
				confirmExistingRecord: true,
				confirmSchoolId: typedId,
			});

			setSuccessData({
				schoolId: pendingMatch.schoolId,
				name: pendingMatch.recordName,
				claimed: true,
			});

			if (onSuccess) {
				onSuccess(pendingMatch.schoolId);
			}
			setPendingMatch(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to link your existing record. Please check your connection and try again.");
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<CustomModal
			show={show}
			onClose={handleClose}
			title={
				successData
					? "Registration Awaiting Verification"
					: pendingMatch
						? "Existing Student Record Found"
						: "Student Online Self-Registration"
			}
			subtitle={
				successData
					? "Action Required at Student Affairs Office"
					: pendingMatch
						? "Confirm Your Identity"
						: "Occidental Mindoro State University Student Portal"
			}
			icon={successData ? CheckCircle2 : pendingMatch ? UserCheck : UserPlus}
			maxWidth="max-w-2xl"
		>
			{successData ? (
				<div className="space-y-6 text-left py-2">
					<div className="p-6 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-amber-900 dark:text-amber-200 space-y-3">
						<div className="flex items-center gap-2">
							<AlertCircle className="text-amber-600 dark:text-amber-400 shrink-0" size={22} />
							<h4 className="text-base font-black uppercase tracking-tight">
								Account Status: Pending Physical Verification
							</h4>
						</div>
						<p className="text-xs font-medium leading-relaxed">
							Thank you, <span className="font-bold">{successData.name}</span> ({successData.schoolId}).{" "}
							{successData.claimed
								? "Your account has been linked to your existing student record."
								: "Your application has been encoded in the system."}
						</p>
						{successData.claimed && (
							<p className="text-[11px] font-medium leading-relaxed">
								Your name, course, and academic records were kept as already encoded by the university.
							</p>
						)}
						<div className="p-4 rounded-lg bg-white dark:bg-gray-800 border border-amber-200 dark:border-amber-800 text-xs space-y-2 text-gray-800 dark:text-gray-200">
							<p className="font-bold uppercase tracking-wider text-[10px] text-amber-700 dark:text-amber-400">
								Physical Verification Instructions:
							</p>
							<ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
								<li>Bring your <strong>valid physical Student ID card</strong> (or Certificate of Registration) to the <strong>Student Affairs and Services (SAS)</strong> office / Admin desk.</li>
								<li>The SAS Officer will verify that your encoded name spelling, birthdate, and student ID match your official institutional records.</li>
								<li>Once verified, the admin approves your account, and you will be able to log in to access your clearance checklist.</li>
							</ol>
						</div>
					</div>

					<div className="flex justify-end pt-2">
						<button
							type="button"
							onClick={handleClose}
							className="px-6 py-3 rounded-lg bg-primary-900 dark:bg-primary-500 text-white dark:text-gray-900 text-xs font-bold uppercase tracking-wider hover:opacity-95 transition"
						>
							Back to Sign In
						</button>
					</div>
				</div>
			) : pendingMatch ? (
				<form onSubmit={handleConfirmExisting} className="space-y-6 text-left">
					<div className="p-5 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 text-blue-900 dark:text-blue-300 space-y-3">
						<div className="flex items-center gap-2">
							<UserCheck className="text-blue-600 dark:text-blue-400 shrink-0" size={20} />
							<h4 className="text-sm font-black uppercase tracking-tight">
								We found a record matching your details
							</h4>
						</div>
						<p className="text-xs font-medium leading-relaxed">
							A student record already exists in the system for{" "}
							<span className="font-bold">{pendingMatch.recordName}</span> (Student ID{" "}
							<span className="font-bold">{pendingMatch.schoolId}</span>) with no online account yet.
						</p>
						<p className="text-xs font-bold">
							Is this you? Confirm by typing your Student ID below.
						</p>
					</div>

					{error && (
						<div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 text-red-700 dark:text-red-400 text-xs flex items-center gap-2">
							<AlertCircle size={16} className="shrink-0" />
							<span>{error}</span>
						</div>
					)}

					<div className="space-y-1">
						<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
							Type your Student ID to confirm <span className="text-red-500">*</span>
						</Label>
						<TextInput
							value={confirmInput}
							onChange={(e) => setConfirmInput(e.target.value)}
							placeholder={`Type ${pendingMatch.schoolId}`}
							maxLength={REGISTRATION_LIMITS.schoolId}
							autoComplete="off"
							required
						/>
						<span className="text-[10px] text-gray-400">
							Your account will still need physical verification at the SAS office.
						</span>
					</div>

					<div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
						<button
							type="button"
							disabled={isSubmitting}
							onClick={() => {
								setPendingMatch(null);
								setConfirmInput("");
								setError(
									"This record belongs to a different person. If your Student ID is correct, visit the SAS office so your record can be reviewed before registering."
								);
							}}
							className="px-5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
						>
							No, this is not me
						</button>
						<button
							type="submit"
							disabled={isSubmitting}
							className="px-6 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider bg-primary-900 dark:bg-primary-500 text-white dark:text-gray-900 hover:opacity-95 disabled:opacity-50 transition shadow-md"
						>
							{isSubmitting ? "Confirming..." : "Yes, This Is Me"}
						</button>
					</div>
				</form>
			) : (
				<form onSubmit={handleSubmit} className="space-y-6 text-left">
					{/* Important Advisory */}
					<div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 text-blue-900 dark:text-blue-300 text-xs flex items-start gap-3">
						<ShieldAlert size={18} className="shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
						<div>
							<p className="font-bold uppercase tracking-wider text-[10px]">Physical ID Verification Required</p>
							<p className="mt-0.5 text-[11px] opacity-90 leading-relaxed">
								Ensure your name spelling and birthdate match your physical Student ID. Your account will remain in <strong>Pending</strong> status until physically verified at the SAS office.
							</p>
						</div>
					</div>

					{error && (
						<div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 text-red-700 dark:text-red-400 text-xs flex items-center gap-2">
							<AlertCircle size={16} className="shrink-0" />
							<span>{error}</span>
						</div>
					)}

					{/* Personal Details */}
					<div className="space-y-4">
						<h5 className="text-[11px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 flex items-center gap-2">
							<IdCard size={14} /> Personal Identification
						</h5>

						<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
							<div className="space-y-1">
								<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
									Student ID / Number <span className="text-red-500">*</span>
								</Label>
								<TextInput
									placeholder="e.g. 2024-00123"
									value={formData.schoolId}
									onChange={(e) => handleChange("schoolId", e.target.value)}
									maxLength={REGISTRATION_LIMITS.schoolId}
									autoComplete="username"
									required
								/>
							</div>

							<div className="space-y-1">
								<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
									First Name <span className="text-red-500">*</span>
								</Label>
								<TextInput
									placeholder="e.g. Juan"
									value={formData.firstName}
									onChange={(e) => handleChange("firstName", e.target.value)}
									maxLength={REGISTRATION_LIMITS.name}
									autoComplete="given-name"
									required
								/>
							</div>

							<div className="space-y-1">
								<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
									Last Name <span className="text-red-500">*</span>
								</Label>
								<TextInput
									placeholder="e.g. Dela Cruz"
									value={formData.lastName}
									onChange={(e) => handleChange("lastName", e.target.value)}
									maxLength={REGISTRATION_LIMITS.name}
									autoComplete="family-name"
									required
								/>
							</div>
						</div>

						<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
							<div className="space-y-1">
								<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
									<Calendar size={12} /> Birthdate <span className="text-red-500">*</span>
								</Label>
								<TextInput
									type="date"
									value={formData.birthdate}
									onChange={(e) => handleChange("birthdate", e.target.value)}
									min="1900-01-01"
									max={new Date().toISOString().slice(0, 10)}
									autoComplete="bday"
									required
								/>
								<span className="text-[10px] text-gray-400">Must match your physical student ID</span>
							</div>

							<div className="space-y-1">
								<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
									<MapPin size={12} /> Campus
								</Label>
								<Select
									value={formData.campus}
									onChange={(e) => handleChange("campus", e.target.value)}
								>
									<option value="Mamburao">Mamburao Campus</option>
								</Select>
							</div>
						</div>
					</div>

					{/* Academic Program */}
					<div className="space-y-4 pt-2 border-t border-gray-100 dark:border-gray-800">
						<h5 className="text-[11px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 flex items-center gap-2">
							<GraduationCap size={14} /> Academic Placement
						</h5>

						<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
							<div className="space-y-1 md:col-span-1">
								<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
									Program / Course <span className="text-red-500">*</span>
								</Label>
								<Select
									value={formData.course}
									onChange={(e) => handleChange("course", e.target.value)}
								>
									{COURSE_OPTIONS.map((c) => (
										<option key={c.code} value={c.code}>
											{c.code} - {c.name}
										</option>
									))}
								</Select>
							</div>

							<div className="space-y-1">
								<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
									Year Level
								</Label>
								<Select
									value={formData.yearLevel}
									onChange={(e) => handleChange("yearLevel", e.target.value)}
								>
									<option value="1st Year">1st Year</option>
									<option value="2nd Year">2nd Year</option>
									<option value="3rd Year">3rd Year</option>
									<option value="4th Year">4th Year</option>
								</Select>
							</div>

							<div className="space-y-1">
								<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
									Section
								</Label>
								<Select
									value={formData.section}
									onChange={(e) => handleChange("section", e.target.value)}
								>
									{sectionOptions.map((section) => (
										<option key={section} value={section}>
											Section {section}
										</option>
									))}
								</Select>
							</div>
						</div>
					</div>

					{/* Security Credentials */}
					<div className="space-y-4 pt-2 border-t border-gray-100 dark:border-gray-800">
						<h5 className="text-[11px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 flex items-center gap-2">
							<KeyRound size={14} /> Account Credentials
						</h5>

						<div className="space-y-1">
							<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
								<Mail size={12} /> Email Address <span className="text-red-500">*</span>
							</Label>
							<TextInput
								type="email"
								placeholder="e.g. juan.delacruz@omsu.edu.ph"
								value={formData.email}
								onChange={(e) => handleChange("email", e.target.value)}
								maxLength={REGISTRATION_LIMITS.email}
								autoComplete="email"
								autoCapitalize="none"
								spellCheck={false}
								required
							/>
							<span className="text-[10px] text-gray-400">
								Used for password reset codes and official account notices.
							</span>
						</div>

						<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
							<div className="space-y-1">
								<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
									Create Password <span className="text-red-500">*</span>
								</Label>
								<TextInput
									type="password"
									placeholder="Minimum 6 characters"
									value={formData.password}
									onChange={(e) => handleChange("password", e.target.value)}
									minLength={6}
									maxLength={REGISTRATION_LIMITS.password}
									autoComplete="new-password"
									required
								/>
							</div>

							<div className="space-y-1">
								<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
									Confirm Password <span className="text-red-500">*</span>
								</Label>
								<TextInput
									type="password"
									placeholder="Repeat password"
									value={formData.confirmPassword}
									onChange={(e) => handleChange("confirmPassword", e.target.value)}
									minLength={6}
									maxLength={REGISTRATION_LIMITS.password}
									autoComplete="new-password"
									required
								/>
							</div>
						</div>
					</div>

					{/* Actions */}
					<div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
						<button
							type="button"
							onClick={handleClose}
							disabled={isSubmitting}
							className="px-5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={isSubmitting}
							className="px-6 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider bg-primary-900 dark:bg-primary-500 text-white dark:text-gray-900 hover:opacity-95 disabled:opacity-50 transition shadow-md"
						>
							{isSubmitting ? "Submitting Application..." : "Submit Registration"}
						</button>
					</div>
				</form>
			)}
		</CustomModal>
	);
};

export default StudentSelfRegistrationModal;
