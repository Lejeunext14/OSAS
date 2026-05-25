import React, { useState } from "react";
import { Button, Label, TextInput, Select } from "flowbite-react";
import { UserPlus, Building2, Globe } from "lucide-react";
import CustomModal from "../shared/CustomModal";

interface AddOrganizationWizardProps {
	show: boolean;
	onClose: () => void;
	onComplete?: () => void;
}

const AddOrganizationWizard: React.FC<AddOrganizationWizardProps> = ({ show, onClose, onComplete }) => {
	const [step, setStep] = useState(1);

	const handleClose = () => {
		setStep(1);
		onClose();
	};

	const handleComplete = () => {
		setStep(1);
		if (onComplete) onComplete();
	};

	const inputClass = "[&>div>input]:rounded-2xl [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500";
	const selectClass = "[&>div>select]:rounded-2xl [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50/50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800/50 dark:[&>div>select]:border-gray-700 dark:[&>div>select]:text-gray-100";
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

				{step === 1 ? (
					<div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300 text-left">
						<div className="space-y-3">
							<Label className={labelClass} >Organization Name</Label>
							<div className="relative">
								<div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10 text-gray-400">
									<Building2 size={16} />
								</div>
								<TextInput 
									placeholder="e.g. OMSC Agora" 
									required 
									className={`${inputClass} [&>div>input]:pl-11`} 
								/>
							</div>
						</div>
						<div className="space-y-3">
							<Label className={labelClass} >Account identifier</Label>
							<TextInput 
								placeholder="e.g. ORG-2026-AGORA" 
								required 
								className={inputClass} 
							/>
						</div>
					</div>
				) : (
					<div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300 text-left">
						<div className="space-y-3">
							<Label className={labelClass} >Organization Classification</Label>
							<div className="relative">
								<div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10 text-gray-400">
									<Globe size={16} />
								</div>
								<Select 
									required 
									className={`${selectClass} [&>div>select]:pl-11`}
								>
									<option className="dark:bg-gray-900">Student Government</option>
									<option className="dark:bg-gray-900">Academic Organization</option>
									<option className="dark:bg-gray-900">Religious Group</option>
									<option className="dark:bg-gray-900">Socio-Civic</option>
								</Select>
							</div>
						</div>
						<div className="space-y-3">
							<Label className={labelClass} >Access Privileges</Label>
							<Select 
								required 
								className={selectClass}
							>
								<option className="dark:bg-gray-900">Standard Access</option>
								<option className="dark:bg-gray-900">Elevated Access</option>
								<option className="dark:bg-gray-900">Supervisory Access</option>
							</Select>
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
							className="rounded-2xl border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest px-6"
						>
							Cancel
						</Button>
						{step === 1 ? (
							<Button 
								className="bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest px-8 shadow-lg shadow-primary-900/20"
								onClick={() => setStep(2)}
							>
								Next Step &rarr;
							</Button>
						) : (
							<Button 
								className="bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest px-8 shadow-lg shadow-primary-900/20"
								onClick={handleComplete}
							>
								Complete Setup
							</Button>
						)}
					</div>
				</div>
			</div>
		</CustomModal>
	);
};

export default AddOrganizationWizard;
