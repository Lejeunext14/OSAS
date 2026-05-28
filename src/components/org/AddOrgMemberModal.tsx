import React, { useState, useMemo } from "react";
import { Button, Select } from "flowbite-react";
import { UserPlus, Search, Plus } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import { USER_REGISTRY } from "../../services/mockRegistry";
import type { User } from "../../types/auth";

interface AddOrgMemberModalProps {
	show: boolean;
	onClose: () => void;
	onAdd: (student: User) => void;
}

const AddOrgMemberModal: React.FC<AddOrgMemberModalProps> = ({ show, onClose, onAdd }) => {
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedCourse, setSelectedCourse] = useState("All Courses");

	const students = useMemo(() => {
		const normalizedSearch = searchTerm.toLowerCase();
		return USER_REGISTRY.filter((user) => {
			if (user.role !== "Student") return false;

			const fullName = `${user.profile.firstName ?? ""} ${user.profile.lastName ?? ""}`.toLowerCase();
			const matchesSearch =
				fullName.includes(normalizedSearch) ||
				(user.studentId?.toLowerCase().includes(normalizedSearch) ?? false) ||
				(user.profile.schoolId ?? "").toLowerCase().includes(normalizedSearch);
			
			const matchesCourse = selectedCourse === "All Courses" || user.profile.course === selectedCourse;

			return matchesSearch && matchesCourse;
		});
	}, [searchTerm, selectedCourse]);

	return (
		<CustomModal
			show={show}
			onClose={onClose}
			title="Add Organization Member"
			subtitle="Search and register existing students"
			icon={UserPlus}
		>
			<div className="space-y-8">
				{/* Search and Filter */}
				<div className="flex flex-col sm:flex-row gap-4">
					<div className="flex-1 relative">
						<div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
							<Search className="h-4 w-4 text-gray-400" />
						</div>
						<input
							type="text"
							className="block w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-gray-800 border-none rounded-2xl text-sm font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-primary-900/10 transition-all"
							placeholder="Search by name or ID..."
							value={searchTerm}
							onChange={(e) => setSearchTerm(e.target.value)}
						/>
					</div>
					<div className="sm:w-48">
						<Select
							value={selectedCourse}
							onChange={(e) => setSelectedCourse(e.target.value)}
							className="[&>div>select]:rounded-2xl [&>div>select]:border-none [&>div>select]:bg-gray-50 [&>div>select]:p-3 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:text-gray-100"
						>
							<option>All Courses</option>
							<option>BSIT</option>
							<option>BSBA-OM</option>
							<option>BSBA-FM</option>
							<option>BEeD</option>
						</Select>
					</div>
				</div>

				{/* Student List */}
				<div className="max-h-[400px] overflow-y-auto pr-2 space-y-3 custom-scrollbar">
					{students.map((student) => (
						<div 
							key={student.id}
							className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-transparent hover:border-primary-900/20 transition-all group"
						>
							<div className="flex items-center gap-4">
								<div className="h-10 w-10 rounded-xl bg-white dark:bg-gray-800 flex items-center justify-center text-gray-500 font-black text-xs shadow-sm">
									{student.profile.firstName?.[0]}{student.profile.lastName?.[0]}
								</div>
								<div className="text-left">
									<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
										{student.profile.firstName} {student.profile.lastName}
									</p>
									<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
										{student.profile.course} • {student.studentId}
									</p>
								</div>
							</div>
							<button 
								onClick={() => onAdd(student)}
								className="p-2 rounded-xl bg-primary-900 text-white hover:bg-black transition-all shadow-lg shadow-primary-900/10"
							>
								<Plus size={16} />
							</button>
						</div>
					))}
					{students.length === 0 && (
						<div className="py-12 text-center text-gray-400">
							<Search size={32} className="mx-auto mb-3 opacity-20" />
							<p className="text-xs font-bold uppercase tracking-widest">No matching students</p>
						</div>
					)}
				</div>

				<div className="pt-4 border-t border-gray-100 dark:border-gray-800">
					<Button
						color="gray"
						onClick={onClose}
						className="w-full rounded-2xl border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest h-12"
					>
						Close Selection
					</Button>
				</div>
			</div>
		</CustomModal>
	);
};

export default AddOrgMemberModal;
