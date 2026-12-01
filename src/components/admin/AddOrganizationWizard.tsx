import React, { useState } from "react";
import { Button, Label, TextInput, Select } from "flowbite-react";
import { UserPlus, Building2, Globe, AlertTriangle, Mail, RefreshCw, Copy, Check } from "lucide-react";
import { api } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import CustomModal from "../shared/CustomModal";

function generateInitialPassword(length = 10): string {
	const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
	let out = "";
	for (let i = 0; i < length; i += 1) {
		out += chars[Math.floor(Math.random() * chars.length)];
	}
	return out;
}

interface AddOrganizationWizardProps {
	show: boolean;
	onClose: () => void;
	onComplete?: () => void;
}

const AddOrganizationWizard: React.FC<AddOrganizationWizardProps> = ({ show, onClose, onComplete }) => {
	const toast = useToast();
	const [step, setStep] = useState(1);
	const [orgName, setOrgName] = useState("");
	const [orgCode, setOrgCode] = useState("");
	const [loginId, setLoginId] = useState("");
	const [email, setEmail] = useState("");
	const [category, setCategory] = useState("Academic Organization");
	const [password, setPassword] = useState(() => generateInitialPassword());
	const [copiedPwd, setCopiedPwd] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleClose = () => {
		setStep(1);
		setOrgName("");
		setOrgCode("");
		setLoginId("");
		setEmail("");
		setCategory("Academic Organization");
		setPassword(generateInitialPassword());
		setCopiedPwd(false);
		setError(null);
		onClose();
	};

	const nextStep = () => {
		if (!orgName.trim() || !orgCode.trim()) {
			setError("Organization name and identifier are required.");
			return;
		}
		setError(null);
		setStep(2);
	};

	const handleComplete = async () => {
		setSaving(true);
		setError(null);
		const finalCode = orgCode.trim().toUpperCase();
		const finalLoginId = loginId.trim() ? loginId.trim().toUpperCase() : `ORG-${finalCode}`;
		const finalPassword = password.trim() || generateInitialPassword();
		try {
			await api.organizations.create({
				orgName: orgName.trim(),
				orgCode: finalCode,
				category,
				loginId: finalLoginId,
				...(email.trim() ? { email: email.trim().toLowerCase() } : {}),
				password: finalPassword,
			});
			handleClose();
			toast.success("Organization Created", `${finalLoginId} created • Initial password: ${finalPassword}`);
			if (onComplete) onComplete();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not create the organization.");
		} finally {
			setSaving(false);
		}
	};

	const inputClass = "[&>div>input]:rounded-lg [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500";
	const selectClass = "[&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50/50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800/50 dark:[&>div>select]:border-gray-700 dark:[&>div>select]:text-gray-100";
	const labelClass = "text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1";

	return (
		<CustomModal 
			show={show} 
			onClose={handleClose} 
			title="Register New Group"
			subtitle={`Step ${step} of 2 • Organization Enrollment`}
			icon={UserPlus}
		>
			<div className="space-y-10">
				{/* Progress Indicator */}
				<div className="flex gap-2">
					<div className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${step >= 1 ? 'bg-primary-900' : 'bg-gray-100 dark:bg-gray-800'}`} />
					<div className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${step >= 2 ? 'bg-primary-900' : 'bg-gray-100 dark:bg-gray-800'}`} />
				</div>

				{error ? (
					<div className="flex items-center gap-3 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg px-5 py-4">
						<AlertTriangle size={18} />
						<p className="text-xs font-bold">{error}</p>
					</div>
				) : null}

				{step === 1 ? (
					<div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300 text-left">
						<div className="space-y-3">
							<Label className={labelClass}>Organization Name</Label>
							<div className="relative">
								<div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10 text-gray-400">
									<Building2 size={16} />
								</div>
								<TextInput 
									placeholder="e.g. OMSU Agora" 
									required 
									value={orgName}
									onChange={(e) => setOrgName(e.target.value)}
									className={`${inputClass} [&>div>input]:pl-11`} 
								/>
							</div>
						</div>
						<div className="space-y-3">
							<Label className={labelClass}>Organization Code</Label>
							<div className="relative">
								<div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10 text-gray-400">
									<Globe size={16} />
								</div>
								<TextInput
									placeholder="e.g. AGORA (used as login ID prefix: ORG-AGORA)"
									required
									value={orgCode}
									onChange={(e) => setOrgCode(e.target.value)}
									className={`${inputClass} [&>div>input]:pl-11`}
								/>
							</div>
							{orgCode.trim() ? (
								<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">
									Default Login ID: ORG-{orgCode.trim().toUpperCase()}
								</p>
							) : null}
						</div>
						<div className="space-y-3">
							<Label className={labelClass}>Username / Login ID (optional)</Label>
							<TextInput
								placeholder={`e.g. ORG-${orgCode.trim().toUpperCase() || "ENGLISH"}`}
								value={loginId}
								onChange={(e) => setLoginId(e.target.value)}
								className={inputClass}
							/>
						</div>
						<div className="space-y-3">
							<Label className={labelClass}>Organization Email</Label>
							<div className="relative">
								<div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10 text-gray-400">
									<Mail size={16} />
								</div>
								<TextInput
									type="email"
									placeholder="e.g. englishclub@omsc.edu.ph"
									value={email}
									onChange={(e) => setEmail(e.target.value)}
									className={`${inputClass} [&>div>input]:pl-11`}
								/>
							</div>
						</div>
					</div>
				) : (
					<div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300 text-left">
						<div className="space-y-3">
							<Label className={labelClass}>Organization Classification</Label>
							<Select 
								required 
								value={category}
								onChange={(e) => setCategory(e.target.value)}
								className={`${selectClass} [&>div>select]:pl-4`}
							>
								<option className="dark:bg-gray-900">Academic Organization</option>
								<option className="dark:bg-gray-900">Club</option>
								<option className="dark:bg-gray-900">Office</option>
							</Select>
						</div>
						<div className="space-y-3">
							<Label className={labelClass}>Auto-Generated Initial Password</Label>
							<div className="flex items-center gap-2">
								<div className="flex-1">
									<TextInput
										type="text"
										value={password}
										onChange={(e) => setPassword(e.target.value)}
										className={`${inputClass} [&>div>input]:font-mono`}
									/>
								</div>
								<button
									type="button"
									onClick={() => {
										setPassword(generateInitialPassword());
										setCopiedPwd(false);
									}}
									title="Regenerate initial password"
									className="p-3.5 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
								>
									<RefreshCw size={16} />
								</button>
								<button
									type="button"
									onClick={() => {
										void navigator.clipboard?.writeText(password);
										setCopiedPwd(true);
									}}
									title="Copy initial password"
									className="p-3.5 rounded-lg bg-primary-900/10 text-primary-900 dark:text-primary-400 hover:bg-primary-900/20 transition-colors"
								>
									{copiedPwd ? <Check size={16} /> : <Copy size={16} />}
								</button>
							</div>
							<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">
								Share this generated password with the organization officer.
							</p>
						</div>
					</div>
				)}

				<div className="flex justify-between items-center pt-4">
					{step > 1 ? (
						<button 
							onClick={() => setStep(1)} 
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
						{step === 1 ? (
							<Button 
								className="bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest px-8 shadow-lg shadow-primary-900/20"
								onClick={nextStep}
							>
								Next Step &rarr;
							</Button>
						) : (
							<Button 
								className="bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest px-8 shadow-lg shadow-primary-900/20"
								onClick={handleComplete}
								disabled={saving}
							>
								{saving ? "Creating..." : "Complete Setup"}
							</Button>
						)}
					</div>
				</div>
			</div>
		</CustomModal>
	);
};

export default AddOrganizationWizard;