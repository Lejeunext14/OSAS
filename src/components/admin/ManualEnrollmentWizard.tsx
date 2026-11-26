import React, { useEffect, useState } from "react";
import { Button, Label, TextInput, Select } from "flowbite-react";
import { UserPlus, AlertTriangle } from "lucide-react";
import { COURSE_OPTIONS } from "../../constants/courses";
import CustomModal from "../shared/CustomModal";
import { api } from "../../services/api";
import { useToast } from "../../context/ToastContext";

interface ManualEnrollmentWizardProps {
	show: boolean;
	onClose: () => void;
	onComplete?: () => void;
}

const ManualEnrollmentWizard: React.FC<ManualEnrollmentWizardProps> = ({ show, onClose, onComplete }) => {
	const toast = useToast();
	const [enrollStep, setEnrollStep] = useState(1);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [sectionOptions, setSectionOptions] = useState<string[]>(["A", "B", "C", "D"]);
	const [formData, setFormData] = useState({
		firstName: "",
		lastName: "",
		studentId: "",
		program: "BSIT",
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

	const handleClose = () => {
		setEnrollStep(1);
		setError(null);
		onClose();
	};

	const handleComplete = async () => {
		if (!formData.studentId.trim() || !formData.firstName.trim() || !formData.lastName.trim()) {
			setError("First name, last name, and student number are required.");
			return;
		}
		if (!formData.password) {
			setError("A login password is required so the student can sign in.");
			return;
		}
		if (formData.password.length < 6) {
			setError("Password must be at least 6 characters.");
			return;
		}
		if (formData.password !== formData.confirmPassword) {
			setError("Passwords do not match.");
			return;
		}
		setIsSubmitting(true);
		setError(null);
		try {
			await api.students.create({
				schoolId: formData.studentId,
				firstName: formData.firstName,
				lastName: formData.lastName,
				course: formData.program,
				yearLevel: formData.yearLevel,
				section: formData.section,
				campus: formData.campus,
				password: formData.password,
			});
			handleClose();
			toast.success("Student Added — Pending ID Validation", `${formData.firstName} ${formData.lastName} (${formData.studentId}) must validate their physical ID for this semester. Login is ${formData.studentId} / ${formData.password}`);
			if (onComplete) onComplete();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not enroll the student.");
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<CustomModal
			show={show}
			onClose={handleClose}
			title="Add Student"
			subtitle={`Step ${enrollStep} of 2 • Enrollment Process`}
			icon={UserPlus}
		>
			<div className="space-y-10">
				{/* Progress Indicator */}
				<div className="flex gap-2">
					<div className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${enrollStep >= 1 ? 'bg-primary-900' : 'bg-gray-100 dark:bg-gray-800'}`} />
					<div className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${enrollStep >= 2 ? 'bg-primary-900' : 'bg-gray-100 dark:bg-gray-800'}`} />
				</div>

				{error ? (
					<div className="flex items-center gap-3 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg px-5 py-4">
						<AlertTriangle size={18} />
						<p className="text-xs font-bold">{error}</p>
					</div>
				) : null}

				{enrollStep === 1 ? (
					<div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
						<div className="grid grid-cols-2 gap-6 text-left">
							<div className="space-y-3">
								<Label htmlFor="firstName" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">
									First name
								</Label>
								<TextInput
									id="firstName"
									value={formData.firstName}
									onChange={(e) => handleChange("firstName", e.target.value)}
									placeholder="e.g. John"
									required
									className="[&>div>input]:rounded-lg [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500"
								/>
							</div>
							<div className="space-y-3">
								<Label htmlFor="lastName" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">
									Last Name
								</Label>
								<TextInput
									id="lastName"
									value={formData.lastName}
									onChange={(e) => handleChange("lastName", e.target.value)}
									placeholder="e.g. Doe"
									required
									className="[&>div>input]:rounded-lg [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500"
								/>
							</div>
						</div>
						<div className="space-y-3 text-left">
							<Label htmlFor="studentId" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">
								Student Number
							</Label>
							<TextInput
								id="studentId"
								value={formData.studentId}
								onChange={(e) => handleChange("studentId", e.target.value)}
								placeholder="e.g. 903111222"
								required
								className="[&>div>input]:rounded-lg [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500 font-mono"
							/>
						</div>
						<p className="text-[9px] font-medium text-gray-400 uppercase tracking-tight ml-1 text-left">
							Note: This student number will serve as the student's unique login ID.
						</p>
						<div className="grid grid-cols-2 gap-6">
							<div className="space-y-3">
								<Label htmlFor="password" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">
									Password
								</Label>
								<TextInput
									id="password"
									type="password"
									value={formData.password}
									onChange={(e) => handleChange("password", e.target.value)}
									placeholder="Minimum 6 characters"
									required
									autoComplete="new-password"
									className="[&>div>input]:rounded-lg [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500"
								/>
							</div>
							<div className="space-y-3">
								<Label htmlFor="confirmPassword" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">
									Confirm Password
								</Label>
								<TextInput
									id="confirmPassword"
									type="password"
									value={formData.confirmPassword}
									onChange={(e) => handleChange("confirmPassword", e.target.value)}
									placeholder="Repeat the password"
									required
									autoComplete="new-password"
									className="[&>div>input]:rounded-lg [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500"
								/>
							</div>
						</div>
						<p className="text-[9px] font-medium text-gray-400 uppercase tracking-tight ml-1 text-left">
							Give this password to the student — it is their initial login credential.
						</p>
					</div>
				) : (
					<div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
						<div className="space-y-3 text-left">
							<Label htmlFor="program" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1" >
								Academic Program
							</Label>
							<Select
								id="program"
								value={formData.program}
								onChange={(e) => handleChange("program", e.target.value)}
								required
								className="[&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50/50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800/50 dark:[&>div>select]:border-gray-700 dark:[&>div>select]:text-gray-100"
							>
								{COURSE_OPTIONS.map((c) => (
									<option key={c.code} value={c.code} className="dark:bg-gray-900">
										{c.name} ({c.code})
									</option>
								))}
							</Select>
						</div>
						<div className="space-y-3 text-left">
							<Label htmlFor="yearLevel" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1" >
								Year Level
							</Label>
							<Select
								id="yearLevel"
								value={formData.yearLevel}
								onChange={(e) => handleChange("yearLevel", e.target.value)}
								required
								className="[&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50/50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800/50 dark:[&>div>select]:border-gray-700 dark:[&>div>select]:text-gray-100"
							>
								<option className="dark:bg-gray-900">1st Year</option>
								<option className="dark:bg-gray-900">2nd Year</option>
								<option className="dark:bg-gray-900">3rd Year</option>
								<option className="dark:bg-gray-900">4th Year</option>
							</Select>
						</div>
						<div className="space-y-3 text-left">
							<Label htmlFor="section" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1" >
								Section
							</Label>
							<Select
								id="section"
								value={formData.section}
								onChange={(e) => handleChange("section", e.target.value)}
								required
								className="[&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50/50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800/50 dark:[&>div>select]:border-gray-700 dark:[&>div>select]:text-gray-100"
							>
								{sectionOptions.map((section) => (
									<option key={section} className="dark:bg-gray-900">{section}</option>
								))}
							</Select>
						</div>
						<div className="space-y-3 text-left">
							<Label htmlFor="campus" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1" >
								Campus
							</Label>
							<Select
								id="campus"
								value={formData.campus}
								onChange={(e) => handleChange("campus", e.target.value)}
								required
								className="[&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50/50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800/50 dark:[&>div>select]:border-gray-700 dark:[&>div>select]:text-gray-100"
							>
								<option className="dark:bg-gray-900">Mamburao</option>
								<option className="dark:bg-gray-900">San Jose</option>
								<option className="dark:bg-gray-900">Sablayan</option>
								<option className="dark:bg-gray-900">Lubang</option>
								<option className="dark:bg-gray-900">Murtha</option>
							</Select>
						</div>
					</div>
				)}

				<div className="flex justify-between items-center pt-4">
					{enrollStep > 1 ? (
						<button
							onClick={() => setEnrollStep(1)}
							className="text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
						>
							&larr; Back
						</button>
					) : (
						<div />
					)}
					<div className="flex gap-4">
						<Button
							color="gray"
							onClick={handleClose}
							className="rounded-lg border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest px-6"
						>
							Cancel
						</Button>
						{enrollStep === 1 ? (
							<Button
								className="bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest px-8 shadow-lg shadow-primary-900/20"
								onClick={() => setEnrollStep(2)}
							>
								Next Step &rarr;
							</Button>
						) : (
							<Button
								disabled={isSubmitting}
								className="bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest px-8 shadow-lg shadow-primary-900/20"
								onClick={handleComplete}
							>
								{isSubmitting ? "Creating record..." : "Create Student Record"}
							</Button>
						)}
					</div>
				</div>
			</div>
		</CustomModal>
	);
};

export default ManualEnrollmentWizard;
