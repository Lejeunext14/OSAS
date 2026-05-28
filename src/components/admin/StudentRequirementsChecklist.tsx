import React, { useState } from "react";
import { Button } from "flowbite-react";
import { ClipboardCheck, GraduationCap, User, Check, X as XIcon } from "lucide-react";
import type { User as UserType } from "../../types/auth";
import CustomModal from "../shared/CustomModal";

interface Requirement {
	id: string;
	name: string;
	cleared: boolean;
}

interface StudentRequirementsChecklistProps {
	student: UserType | null;
	onClose: () => void;
	onUpdate?: (studentId: string, progress: number) => void;
}

const StudentRequirementsChecklist: React.FC<StudentRequirementsChecklistProps> = ({ student, onClose, onUpdate }) => {
	const [requirements, setRequirements] = useState<Requirement[]>([]);

	// Generate requirements based on program
	React.useEffect(() => {
		if (student) {
			const reqs: Requirement[] = [
				{ id: "ssg", name: "SSG (Student Government)", cleared: true },
			];

			const program = student.profile.course?.toUpperCase();

			if (program === "BSIT") {
				reqs.push({ id: "padc", name: "PADC (IT Organization)", cleared: false });
			} else if (program === "BSBA-OM") {
				reqs.push({ id: "om", name: "OM (Operations Management)", cleared: false });
			} else if (program === "BSBA-FM") {
				reqs.push({ id: "fm", name: "FM (Financial Management)", cleared: false });
			} else if (program === "BEED") {
				reqs.push({ id: "beed", name: "BEeD Organization", cleared: false });
			}

			// Standard Administrative Requirements
			reqs.push({ id: "violation", name: "Student Violation Records", cleared: true });
			reqs.push({ id: "lsc", name: "LSC (Library Student Council)", cleared: false });
			reqs.push({ id: "library", name: "Library Slip", cleared: false });
			reqs.push({ id: "requirements", name: "Student Requirements", cleared: false });

			// eslint-disable-next-line react-hooks/set-state-in-effect
			setRequirements(reqs);
		}
	}, [student]);

	const toggleRequirement = (id: string) => {
		setRequirements(prev => prev.map(req => 
			req.id === id ? { ...req, cleared: !req.cleared } : req
		));
	};

	const handleSave = () => {
		if (student && onUpdate) {
			const clearedCount = requirements.filter(r => r.cleared).length;
			const progress = Math.round((clearedCount / requirements.length) * 100);
			onUpdate(student.studentId!, progress);
		}
		onClose();
	};

	if (!student) return null;

	// Custom Switch to avoid library crashes
	const CustomSwitch = ({ checked, onChange }: { checked: boolean; onChange: () => void }) => (
		<button
			onClick={onChange}
			className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-900 focus:ring-offset-2 ${
				checked ? 'bg-primary-900' : 'bg-gray-200 dark:bg-gray-700'
			}`}
		>
			<span
				className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
					checked ? 'translate-x-5' : 'translate-x-0'
				}`}
			/>
		</button>
	);

	return (
		<CustomModal
			show={!!student}
			onClose={onClose}
			title="Verify Requirements"
			subtitle={`Reference: ${student.profile.schoolId || student.studentId}`}
			icon={ClipboardCheck}
		>
			<div className="space-y-10 text-left animate-in fade-in slide-in-from-bottom-4 duration-300">
				{/* Header Info */}
				<div className="p-6 rounded-3xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 flex items-center gap-6">
					<div className="h-16 w-16 rounded-2xl bg-primary-900 text-white flex items-center justify-center font-black text-xl shadow-lg shadow-primary-900/20">
						{student.profile.firstName?.[0]}{student.profile.lastName?.[0]}
					</div>
					<div>
						<p className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
							{student.profile.firstName} {student.profile.lastName}
						</p>
						<div className="flex items-center gap-3 mt-1">
							<span className="flex items-center gap-1.5 text-[10px] font-black text-primary-900 dark:text-primary-400 uppercase tracking-widest">
								<GraduationCap size={14} />
								{student.profile.course}
							</span>
							<span className="h-1 w-1 rounded-full bg-gray-300 dark:bg-gray-600" />
							<span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
								{student.studentId}
							</span>
						</div>
					</div>
				</div>

				{/* Requirements Table */}
				<div className="space-y-6">
					<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
						<User size={14} />
						Required Signatories
					</div>

					<div className="rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden">
						<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800">
							<thead className="bg-gray-50/50 dark:bg-gray-800/30">
								<tr>
									<th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Organization / Office</th>
									<th className="px-6 py-4 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest">Action</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
								{requirements.map((req) => (
									<tr key={req.id} className="group hover:bg-gray-50/50 dark:hover:bg-gray-800/20 transition-colors">
										<td className="px-6 py-5">
											<p className="text-sm font-bold text-gray-900 dark:text-gray-100">{req.name}</p>
											<div className="flex items-center gap-2 mt-1">
												<div className={`h-1.5 w-1.5 rounded-full ${req.cleared ? 'bg-green-500' : 'bg-amber-500'}`} />
												<p className={`text-[10px] font-black uppercase tracking-widest ${req.cleared ? 'text-green-500' : 'text-amber-500'}`}>
													{req.cleared ? 'Cleared' : 'Pending Signature'}
												</p>
											</div>
										</td>
										<td className="px-6 py-5 text-right">
											<div className="flex justify-end items-center gap-4">
												{req.cleared ? (
													<Check className="h-4 w-4 text-green-500 animate-in zoom-in duration-300" />
												) : (
													<XIcon className="h-4 w-4 text-gray-300 dark:text-gray-600 animate-in zoom-in duration-300" />
												)}
												<CustomSwitch
													checked={req.cleared}
													onChange={() => toggleRequirement(req.id)}
												/>
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</div>

				{/* Footer Info */}
				<div className="pt-6 border-t border-gray-50 dark:border-gray-800 flex justify-end gap-4">
					<Button color="gray" onClick={onClose} className="rounded-2xl border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest px-6">
						Dismiss
					</Button>
					<Button 
						className="bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest px-8 shadow-lg shadow-primary-900/20" 
						onClick={handleSave}
					>
						Save Updates
					</Button>
				</div>
			</div>
		</CustomModal>
	);
};

export default StudentRequirementsChecklist;
