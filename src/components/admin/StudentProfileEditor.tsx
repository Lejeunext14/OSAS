import React, { useState, useEffect } from "react";
import { Label, TextInput, Button, Select } from "flowbite-react";
import { Edit, Save, ShieldCheck, GraduationCap, Hash, FileText, BadgeCheck, Mail, MapPin, Briefcase, ExternalLink, Building2 } from "lucide-react";
import type { User } from "../../types/auth";
import CustomModal from "../shared/CustomModal";

interface StudentProfileEditorProps {
	student: User | null;
	onClose: () => void;
	onSave?: (updatedStudent: User) => void;
}

const StudentProfileEditor: React.FC<StudentProfileEditorProps> = ({ student, onClose, onSave }) => {
	const [status, setStatus] = useState<string>("Active");

	// Sync internal status when student prop changes
	useEffect(() => {
		if (student?.profile.status) {
			// eslint-disable-next-line react-hooks/set-state-in-effect
			setStatus(student.profile.status);
		}
	}, [student]);

	if (!student) return null;

	const handleSave = () => {
		if (onSave) {
			onSave({
				...student,
				profile: {
					...student.profile,
					status
				}
			});
		}
		onClose();
	};

	const statusOptions = [
		{ label: "Active", color: "bg-green-500" },
		{ label: "Suspended", color: "bg-red-500" },
		{ label: "Dropped", color: "bg-gray-400" },
		{ label: "Pending", color: "bg-amber-500" }
	];

	const inputClass = "[&>div>input]:rounded-2xl [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500";
	const selectClass = "[&>div>select]:rounded-2xl [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50/50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800/50 dark:[&>div>select]:border-gray-700 dark:[&>div>select]:text-gray-100";
	const labelClass = "text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1";

	return (
		<CustomModal 
			show={!!student} 
			onClose={onClose} 
			title="Student Digital Identity"
			subtitle={`Reference ID: ${student.studentId}`}
			icon={Edit}
		>
			<div className="space-y-10 text-left animate-in fade-in slide-in-from-bottom-4 duration-300">
				{/* Portfolio-style Header */}
				<div className="p-8 rounded-4xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 flex flex-col md:flex-row items-center gap-8 relative overflow-hidden">
					<div className="absolute top-0 right-0 w-32 h-32 bg-primary-900/5 rounded-full -mr-16 -mt-16 blur-3xl" />
					
					<div className="relative">
						<div className="h-24 w-24 rounded-full bg-primary-900 flex items-center justify-center text-white text-3xl font-black shadow-xl border-4 border-white dark:border-gray-800">
							{student.profile.firstName?.[0]}{student.profile.lastName?.[0]}
						</div>
						<div className="absolute bottom-0 right-0 h-7 w-7 bg-green-500 border-2 border-white dark:border-gray-800 rounded-full flex items-center justify-center text-white shadow-md">
							<BadgeCheck size={14} />
						</div>
					</div>

					<div className="flex-1 text-center md:text-left space-y-1">
						<h3 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
							{student.profile.firstName} {student.profile.lastName}
						</h3>
						<p className="text-xs font-bold text-primary-900 dark:text-primary-400 uppercase tracking-widest">{student.profile.course} Candidate</p>
						<div className="flex flex-wrap justify-center md:justify-start gap-4 mt-3">
							<div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
								<Mail size={12} /> {student.profile.firstName?.toLowerCase()}@omsc.edu.ph
							</div>
							<div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
								<MapPin size={12} /> San Jose
							</div>
						</div>
					</div>
				</div>

				{/* Identity Section */}
				<div className="space-y-6">
					<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
						<ShieldCheck size={14} />
						Personal Info
					</div>
					<div className="grid grid-cols-2 gap-6">
						<div className="space-y-3">
							<Label className={labelClass} >First Name</Label>
							<TextInput 
								defaultValue={student.profile.firstName}
								className={inputClass} 
							/>
						</div>
						<div className="space-y-3">
							<Label className={labelClass} >Last Name</Label>
							<TextInput 
								defaultValue={student.profile.lastName}
								className={inputClass} 
							/>
						</div>
					</div>
				</div>

				{/* Academic Section */}
				<div className="space-y-6">
					<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
						<GraduationCap size={14} />
						Academic Details
					</div>
					<div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
						<div className="space-y-3">
							<Label className={labelClass} >School ID Number</Label>
							<div className="relative">
								<div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10 text-gray-400">
									<Hash size={14} />
								</div>
								<TextInput 
									defaultValue={student.profile.GTID}
									className={`${inputClass} [&>div>input]:pl-10 font-mono`} 
								/>
							</div>
						</div>
						<div className="space-y-3">
							<Label className={labelClass} >Academic Program</Label>
							<Select 
								defaultValue={student.profile.course}
								className={selectClass}
							>
								<option className="dark:bg-gray-900">BSIT</option>
								<option className="dark:bg-gray-900">BSBA-OM</option>
								<option className="dark:bg-gray-900">BSBA-FM</option>
								<option className="dark:bg-gray-900">BEeD</option>
							</Select>
						</div>
					</div>
				</div>

				{/* Portfolio Highlights Section (Matching Student Dashboard) */}
				<div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
					<div className="space-y-4">
						<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
							<ShieldCheck size={14} />
							Digital Bio
						</div>
						<div className="p-6 rounded-3xl bg-primary-50/50 dark:bg-primary-900/10 border border-primary-100 dark:border-primary-900/20">
							<p className="text-sm font-bold text-gray-700 dark:text-gray-300 leading-relaxed italic">
								"Dedicated {student.profile.course} student focused on technical community contribution."
							</p>
						</div>
					</div>
					<div className="space-y-4">
						<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
							<Briefcase size={14} />
							Campus Engagement
						</div>
						<div className="p-6 rounded-3xl bg-green-50/50 dark:bg-green-900/10 border border-green-100 dark:border-green-900/20">
							<div className="flex flex-wrap gap-2">
								<span className="px-3 py-1 rounded-lg bg-white dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-green-700 dark:text-green-400 border border-green-100 dark:border-green-900/30">Active</span>
								<span className="px-3 py-1 rounded-lg bg-white dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 border border-primary-100 dark:border-primary-900/30">Registered</span>
							</div>
							<p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-4 leading-none">2 Active Memberships</p>
						</div>
					</div>
				</div>

				{/* Organizations Section */}
				<div className="space-y-6">
					<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
						<Building2 size={14} />
						Campus Organizations
					</div>
					<div className="flex flex-wrap gap-4">
						<div className="flex items-center gap-3 px-6 py-4 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm transition-all group">
							<div className="h-8 w-8 rounded-lg bg-primary-900 flex items-center justify-center text-white text-[10px] font-black">SSG</div>
							<span className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300">Student Government</span>
						</div>
						{student.profile.course === 'BSIT' && (
							<div className="flex items-center gap-3 px-6 py-4 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm transition-all group">
								<div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white text-[10px] font-black">PADC</div>
								<span className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300">Programmers Association</span>
							</div>
						)}
						{student.profile.course === 'BSBA-OM' && (
							<div className="flex items-center gap-3 px-6 py-4 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm transition-all group">
								<div className="h-8 w-8 rounded-lg bg-green-600 flex items-center justify-center text-white text-[10px] font-black">OM</div>
								<span className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300">Operations Mgmt.</span>
							</div>
						)}
						<div className="flex items-center gap-3 px-6 py-4 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm transition-all group">
							<div className="h-8 w-8 rounded-lg bg-amber-600 flex items-center justify-center text-white text-[10px] font-black">SC</div>
							<span className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300">Science Club</span>
						</div>
					</div>
				</div>

				{/* Professional Assets Section */}
				<div className="space-y-6">
					<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
						<Briefcase size={14} />
						Professional Portfolio
					</div>
					<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
						<button className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 text-left hover:border-primary-900 transition-all group">
							<div className="flex items-center justify-between">
								<p className="text-[10px] font-black uppercase tracking-widest text-gray-400 group-hover:text-primary-900">Student Infograph</p>
								<ExternalLink size={12} className="text-gray-400 group-hover:text-primary-900" />
							</div>
							<p className="text-xs font-bold text-gray-600 dark:text-gray-300 mt-1">View visual profile</p>
						</button>
						<button className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 text-left hover:border-primary-900 transition-all group">
							<div className="flex items-center justify-between">
								<p className="text-[10px] font-black uppercase tracking-widest text-gray-400 group-hover:text-primary-900">Student Resume</p>
								<FileText size={12} className="text-gray-400 group-hover:text-primary-900" />
							</div>
							<p className="text-xs font-bold text-gray-600 dark:text-gray-300 mt-1">Download CV/Resume</p>
						</button>
					</div>
				</div>
				
				{/* Account Status Section */}
				<div className="space-y-6">
					<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
						<Edit size={14} />
						Account Status
					</div>
					<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
						{statusOptions.map((opt) => (
							<button
								key={opt.label}
								type="button"
								onClick={() => setStatus(opt.label)}
								className={`relative p-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 border group ${status === opt.label
										? "bg-white dark:bg-gray-800 border-primary-900 dark:border-primary-400 shadow-xl shadow-primary-900/10 ring-4 ring-primary-900/5 dark:ring-primary-400/5"
										: "bg-gray-50 dark:bg-gray-800/50 text-gray-400 dark:text-gray-500 border-transparent hover:border-gray-200 dark:hover:border-gray-700"
									}`}
							>
								<div className="flex flex-col items-center gap-3">
									<div className={`h-2 w-2 rounded-full ${opt.color} ${status === opt.label ? 'scale-125' : 'opacity-40 group-hover:opacity-100'} transition-all`} />
									<span className={status === opt.label ? "text-gray-900 dark:text-gray-100" : ""}>{opt.label}</span>
								</div>
							</button>
						))}
					</div>
				</div>

				{/* Action Footer */}
				<div className="pt-6 flex gap-4">
					<Button 
						color="gray" 
						onClick={onClose} 
						className="flex-1 rounded-2xl border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest transition-all hover:bg-gray-100 dark:hover:bg-gray-700"
					>
						Cancel
					</Button>
					<Button 
						className="flex-1 bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest shadow-lg shadow-primary-900/20 transition-all active:scale-95"
						onClick={handleSave}
					>
						<Save className="h-4 w-4 mr-2" />
						Update Profile
					</Button>
				</div>
			</div>
		</CustomModal>
	);
};

export default StudentProfileEditor;

