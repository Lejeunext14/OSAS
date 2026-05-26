import React, { useState } from "react";
import { Card } from "flowbite-react";
import { ClipboardList, Plus, Trash2, Edit3, ShieldAlert } from "lucide-react";
import AddRequirementModal, { type Requirement } from "../../components/org/AddRequirementModal";

const Requirements: React.FC = () => {
	const [reqs, setReqs] = useState<Requirement[]>([
		{ id: "1", name: "Membership form", type: "Document", description: "Required for student compliance review" },
		{ id: "2", name: "Proof of payment", type: "Payment Receipt", description: "Required for student compliance review" },
		{ id: "3", name: "Student ID copy", type: "Digital ID", description: "Required for student compliance review" },
		{ id: "4", name: "Event attendance confirmation", type: "Document", description: "Required for student compliance review" },
	]);

	const [showAddModal, setShowAddModal] = useState(false);
	const [editingReq, setEditingReq] = useState<Requirement | null>(null);

	const handleAddOrUpdate = (data: Omit<Requirement, 'id'>) => {
		if (editingReq) {
			setReqs(reqs.map(r => r.id === editingReq.id ? { ...r, ...data } : r));
		} else {
			const newReq: Requirement = {
				id: Math.random().toString(36).substr(2, 9),
				...data
			};
			setReqs([...reqs, newReq]);
		}
		setEditingReq(null);
	};

	const handleDelete = (id: string) => {
		setReqs(reqs.filter(r => r.id !== id));
	};

	const openEdit = (req: Requirement) => {
		setEditingReq(req);
		setShowAddModal(true);
	};

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
			{/* Action Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<ClipboardList size={160} />
				</div>

				<div className="relative z-10 flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
					<div className="flex items-center gap-6">
						<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
							<ClipboardList size={32} />
						</div>
						<div className="text-left">
							<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Requirements</h2>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Configure student compliance mandatory files</p>
						</div>
					</div>
					
					<div className="relative group">
						<div className="absolute -inset-0.5 bg-gradient-to-r from-primary-600 to-primary-900 rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
						<button
							type="button"
							onClick={() => { setEditingReq(null); setShowAddModal(true); }}
							className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700"
						>
							<Plus className="h-5 w-5" />
							Add New Requirement
						</button>
					</div>
				</div>

				<div className="mt-12 space-y-4 relative z-10">
					{reqs.map((requirement) => (
						<div 
							key={requirement.id} 
							className="flex flex-col sm:flex-row sm:items-center justify-between rounded-3xl border border-gray-50 dark:border-gray-800 bg-gray-50/30 dark:bg-gray-800/30 p-8 hover:border-primary-100 dark:hover:border-primary-800 hover:bg-white dark:hover:bg-gray-800 hover:shadow-sm transition-all duration-300 group"
						>
							<div className="flex items-center gap-8">
								<div className="p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-colors duration-300 shadow-sm">
									<div className="h-3 w-3 rounded-full bg-current" />
								</div>
								<div className="text-left">
									<div className="flex items-center gap-3 mb-1">
										<p className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{requirement.name}</p>
										<span className="px-2 py-0.5 rounded-lg bg-primary-50 dark:bg-primary-900/30 text-[9px] font-black uppercase text-primary-900 dark:text-primary-400 tracking-widest border border-primary-100 dark:border-primary-800">
											{requirement.type}
										</span>
									</div>
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">{requirement.description}</p>
								</div>
							</div>
							<div className="mt-6 sm:mt-0 flex gap-3">
								<button 
									onClick={() => openEdit(requirement)}
									className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 hover:border-primary-200 transition-all"
								>
									<Edit3 size={14} />
									Edit
								</button>
								<button 
									onClick={() => handleDelete(requirement.id)}
									className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-red-400 dark:text-red-500 hover:text-red-600 dark:hover:text-red-400 hover:border-red-100 dark:hover:border-red-900/30 transition-all"
								>
									<Trash2 size={14} />
									Delete
								</button>
							</div>
						</div>
					))}
					{reqs.length === 0 && (
						<div className="py-20 text-center border-2 border-dashed border-gray-100 dark:border-gray-800 rounded-[3rem]">
							<ShieldAlert size={48} className="mx-auto mb-4 text-gray-300" />
							<p className="text-lg font-black text-gray-400 uppercase tracking-tight">No Requirements Configured</p>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Start by adding a new mandatory file type</p>
						</div>
					)}
				</div>
			</Card>

			<AddRequirementModal 
				show={showAddModal} 
				onClose={() => { setShowAddModal(false); setEditingReq(null); }}
				onAdd={handleAddOrUpdate}
				editRequirement={editingReq}
			/>
		</div>
	);
};

export default Requirements;
