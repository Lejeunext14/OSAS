import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";

const StudentDetail: React.FC = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-32">
             {/* Header with Back Button */}
             <div className="flex items-center gap-4">
                <button 
                    onClick={() => navigate("/admin/students")}
                    className="p-3 rounded-2xl bg-white dark:bg-gray-800 text-gray-500 hover:text-primary-900 transition-colors shadow-sm"
                >
                    <ChevronLeft size={20} />
                </button>
                <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Student Dossier</h1>
             </div>

             <div className="p-8 bg-white dark:bg-gray-900 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800">
                <p className="text-gray-500 dark:text-gray-400">Viewing details for student ID: <span className="font-bold text-gray-900 dark:text-white">{id}</span></p>
                <p className="mt-4 text-sm text-gray-400 uppercase tracking-widest font-bold">This is a placeholder for the Student Detail Resume view.</p>
             </div>
        </div>
    );
};

export default StudentDetail;
