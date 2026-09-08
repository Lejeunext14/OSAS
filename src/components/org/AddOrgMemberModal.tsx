import React, { useState, useEffect, useMemo } from "react";
import { Button } from "flowbite-react";
import { UserPlus, Search, Plus, Loader2, AlertTriangle } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import { api, type StudentListItem } from "../../services/api";
import { useToast } from "../../context/ToastContext";

interface AddOrgMemberModalProps {
	show: boolean;
	onClose: () => void;
	orgCode: string;
	onMemberAdded: () => void;
}

const AddOrgMemberModal: React.FC<AddOrgMemberModalProps> = ({ show, onClose, orgCode, onMemberAdded }) => {
	const toast = useToast();
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedCourse, setSelectedCourse] = useState("");
	const [students, setStudents] = useState<StudentListItem[]>([]);
	const [loading, setLoading] = useState(true);
	const [targetCourse, setTargetCourse] = useState<string | null>(null);
	const [addingUserId, setAddingUserId] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	// Fetch the org's targetCourse so the course filter can default to it.
	useEffect(() => {
		if (!show) return;
		let cancelled = false;
		const loadOrg = async () => {
			try {
				const org = (await api.organizations.getById(orgCode)) as { targetCourse?: string | null };
				if (!cancelled) {
					setTargetCourse(typeof org.targetCourse === "string" ? org.targetCourse : null);
					if (typeof org.targetCourse === "string") setSelectedCourse(org.targetCourse);
				}
			} catch (err) {
				console.warn("Failed to load org target course:", err);
				if (!cancelled) setTargetCourse(null);
			}
		};
		loadOrg();
		return () => {
			cancelled = true;
		};
	}, [show, orgCode]);

	// Debounced live roster search.
	useEffect(() => {
		if (!show) return;
		let cancelled = false;
		const timer = setTimeout(async () => {
			try {
				const params: Record<string, string> = {};
				if (searchTerm.trim()) params.search = searchTerm.trim();
				if (selectedCourse) params.course = selectedCourse;
				const res = await api.students.getAll(params);
				if (cancelled) return;
				setStudents(res);
				setError(null);
			} catch (err) {
				console.warn("Member search failed:", err);
				if (!cancelled) {
					setStudents([]);
					setError("Could not load students. Check your connection and try again.");
				}
			} finally {
				if (!cancelled) setLoading(false);
			}
		}, 300);
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [show, searchTerm, selectedCourse]);

	const courseOptions = useMemo(() => {
		const courses = new Set<string>();
		students.forEach((s) => {
			if (s.course) courses.add(s.course);
		});
		if (targetCourse) courses.add(targetCourse);
		return ["All Courses", ...Array.from(courses).sort()];
	}, [students, targetCourse]);

	const handleCourseChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
		const value = e.target.value;
		setSelectedCourse(value === "All Courses" ? "" : value);
	};

	const handleAdd = async (student: StudentListItem) => {
		if (addingUserId) return;
		setAddingUserId(student.id);
		setError(null);
		try {
			await api.organizations.addMember(orgCode, student.id);
			onMemberAdded();
			onClose();
			toast.success("Member Added", student.name);
		} catch (err) {
			console.warn("Add member failed:", err);
			setError("Could not add member. They may already be a member.");
			toast.error("Add Failed", "Could not add member to the organization");
		} finally {
			setAddingUserId(null);
		}
	};

	return (
		<CustomModal
			show={show}
			onClose={onClose}
			title="Add Organization Member"
			subtitle="Search the student roster and register a member"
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
						<select
							value={selectedCourse || "All Courses"}
							onChange={handleCourseChange}
							className="w-full py-3 px-3 rounded-2xl border-none bg-gray-50 dark:bg-gray-800 text-sm font-bold text-gray-900 dark:text-gray-100 cursor-pointer"
						>
							{courseOptions.map((course) => (
								<option key={course}>{course}</option>
							))}
						</select>
					</div>
				</div>

				{/* Student List */}
				<div className="max-h-[400px] overflow-y-auto pr-2 space-y-3 custom-scrollbar">
					{error && (
						<div className="flex items-center gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400">
							<AlertTriangle size={18} />
							<p className="text-xs font-bold">{error}</p>
						</div>
					)}

					{loading && students.length === 0 ? (
						<div className="py-12 text-center text-gray-400">
							<Loader2 size={32} className="mx-auto mb-3 animate-spin" />
							<p className="text-xs font-bold uppercase tracking-widest">Searching roster...</p>
						</div>
					) : students.length === 0 ? (
						<div className="py-12 text-center text-gray-400">
							<Search size={32} className="mx-auto mb-3 opacity-20" />
							<p className="text-xs font-bold uppercase tracking-widest">No matching students</p>
						</div>
					) : (
						students.map((student) => (
							<div
								key={student.id}
								className="flex items-center justify-between p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-transparent hover:border-primary-900/20 transition-all group"
							>
								<div className="flex items-center gap-4">
									<div className="h-10 w-10 rounded-xl bg-white dark:bg-gray-800 flex items-center justify-center text-gray-500 font-black text-xs shadow-sm">
										{student.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
									</div>
									<div className="text-left">
										<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
											{student.name}
										</p>
										<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
											{student.course} • {student.studentId}
										</p>
									</div>
								</div>
								<button
									onClick={() => handleAdd(student)}
									disabled={addingUserId === student.id}
									className="p-2 rounded-xl bg-primary-900 text-white hover:bg-black transition-all shadow-lg shadow-primary-900/10 disabled:opacity-50 disabled:cursor-wait"
									aria-label={`Add ${student.name}`}
								>
									{addingUserId === student.id ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
								</button>
							</div>
						))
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