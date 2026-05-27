import React, { useState } from "react";
import { Card, Button, Label, Select } from "flowbite-react";
import { 
    Database, 
    ShieldCheck, 
    Upload,  
    History, 
    HardDrive,  
    AlertTriangle,
    Clock3,
    ArrowRight,
    RefreshCw,
    Download
} from "lucide-react";
import CustomModal from "../../components/shared/CustomModal";

interface BackupRecord {
    id: string;
    timestamp: string;
    size: string;
    type: "Auto" | "Manual";
    status: "Success" | "Failed";
    checksum: string;
}

const DatabaseBackup: React.FC = () => {
    const [showBackupModal, setShowBackupModal] = useState(false);
    const [showScheduleModal, setShowScheduleModal] = useState(false);
    const [showRestoreModal, setShowRestoreModal] = useState(false);
    const [isBackingUp, setIsBackingUp] = useState(false);
    const [history, setHistory] = useState<BackupRecord[]>([
        {
            id: "BK-20260525-001",
            timestamp: "Today, 4:00 AM",
            size: "124.5 MB",
            type: "Auto",
            status: "Success",
            checksum: "sha256:7f9a...3e1"
        },
        {
            id: "BK-20260524-001",
            timestamp: "Yesterday, 4:00 AM",
            size: "122.8 MB",
            type: "Auto",
            status: "Success",
            checksum: "sha256:4b2c...9d8"
        },
        {
            id: "BK-20260523-M01",
            timestamp: "May 23, 2:15 PM",
            size: "120.1 MB",
            type: "Manual",
            status: "Success",
            checksum: "sha256:a1b2...c3d"
        },
    ]);

    const handleStartBackup = () => {
        setIsBackingUp(true);
        setTimeout(() => {
            const newBackup: BackupRecord = {
                id: `BK-20260527-M${history.length + 1}`,
                timestamp: "Just now",
                size: "126.2 MB",
                type: "Manual",
                status: "Success",
                checksum: "sha256:e3b0...c4f"
            };
            setHistory([newBackup, ...history]);
            setIsBackingUp(false);
            setShowBackupModal(false);
        }, 2000);
    };

    return (
        <div className="space-y-12 animate-in fade-in duration-500">
            {/* Stats Overview */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {[
                    { label: "System Status", val: "Online", icon: ShieldCheck, color: "text-green-600", bg: "bg-green-50" },
                    { label: "Storage Used", val: "1.4 GB", icon: HardDrive, color: "text-primary-900", bg: "bg-primary-50" },
                    { label: "Last Backup", val: "4h ago", icon: Clock3, color: "text-amber-600", bg: "bg-amber-50" },
                ].map((stat) => (
                    <Card key={stat.label} className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900 cursor-pointer">
                        <div className="flex items-center justify-between">
                            <div className="text-left">
                                <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">{stat.label}</p>
                                <p className={`text-4xl font-black ${stat.color} dark:text-opacity-90 tracking-tighter uppercase`}>{stat.val}</p>
                            </div>
                            <div className={`p-4 rounded-2xl ${stat.bg} dark:bg-gray-800 group-hover:scale-110 transition-transform`}>
                                <stat.icon className={`h-7 w-7 ${stat.color}`} />
                            </div>
                        </div>
                    </Card>
                ))}
            </div>

            {/* Quick Actions Card */}
            <Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
                <div className="border-b border-gray-50 dark:border-gray-800 px-10 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-left">
                    <div className="text-left">
                        <h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase leading-none">Backup & Recovery</h2>
                        <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-3">Manage system data safety and restoration</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-50 dark:divide-gray-800">
                    {/* Backup Now */}
                    <button 
                        onClick={() => setShowBackupModal(true)}
                        className="p-10 text-left hover:bg-gray-50/50 dark:hover:bg-primary-900/5 transition-all group"
                    >
                        <div className="p-4 rounded-2xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 w-fit mb-6 group-hover:scale-110 transition-transform shadow-sm">
                            <Database size={24} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mb-2">Manual Backup</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-6">Create a safe copy of all system records right now.</p>
                        <div className="flex items-center gap-2 text-[10px] font-black text-primary-900 dark:text-primary-400 uppercase tracking-widest group-hover:gap-4 transition-all">
                            Start Now <ArrowRight size={14} />
                        </div>
                    </button>

                    {/* Schedule */}
                    <button 
                        onClick={() => setShowScheduleModal(true)}
                        className="p-10 text-left hover:bg-gray-50/50 dark:hover:bg-primary-900/5 transition-all group"
                    >
                        <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 w-fit mb-6 group-hover:scale-110 transition-transform shadow-sm">
                            <Clock3 size={24} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mb-2">Scheduled Backups</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-6">Set up automatic backups to keep data secure daily.</p>
                        <div className="flex items-center gap-2 text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest group-hover:gap-4 transition-all">
                            Configure <ArrowRight size={14} />
                        </div>
                    </button>

                    {/* Restore */}
                    <button 
                        onClick={() => setShowRestoreModal(true)}
                        className="p-10 text-left hover:bg-gray-50/50 dark:hover:bg-red-900/5 transition-all group"
                    >
                        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 w-fit mb-6 group-hover:scale-110 transition-transform shadow-sm">
                            <Upload size={24} />
                        </div>
                        <h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mb-2">Restore Data</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed mb-6">Restore system data from a previous backup if needed.</p>
                        <div className="flex items-center gap-2 text-[10px] font-black text-red-600 dark:text-red-400 uppercase tracking-widest group-hover:gap-4 transition-all">
                            Restore <ArrowRight size={14} />
                        </div>
                    </button>
                </div>
            </Card>

            {/* History Table */}
            <Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
                <div className="px-10 py-8 border-b border-gray-50 dark:border-gray-800 text-left">
                    <div className="flex items-center gap-3 mb-1">
                        <History size={18} className="text-primary-900 dark:text-primary-400" />
                        <h2 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Backup History</h2>
                    </div>
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">List of previous backups and their status</p>
                </div>

                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
                        <thead>
                            <tr className="bg-gray-50/50 dark:bg-gray-800/50">
                                <th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">ID / Reference</th>
                                <th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Timestamp</th>
                                <th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Details</th>
                                <th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Status</th>
                                <th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900 text-left">
                            {history.map((bk) => (
                                <tr key={bk.id} className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors">
                                    <td className="whitespace-nowrap px-10 py-6">
                                        <div className="flex items-center gap-4">
                                            <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all">
                                                <Database size={16} />
                                            </div>
                                            <div>
                                                <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{bk.id}</p>
                                                <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 font-mono mt-1">{bk.checksum}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="whitespace-nowrap px-10 py-6">
                                        <p className="text-sm font-bold text-gray-700 dark:text-gray-300">{bk.timestamp}</p>
                                    </td>
                                    <td className="whitespace-nowrap px-10 py-6">
                                        <div className="flex flex-col gap-1">
                                            <span className="text-[10px] font-black text-primary-900 dark:text-primary-400 uppercase tracking-widest">{bk.type} Mode</span>
                                            <span className="text-xs font-bold text-gray-400 dark:text-gray-500 tracking-tight">{bk.size}</span>
                                        </div>
                                    </td>
                                    <td className="whitespace-nowrap px-10 py-6">
                                        <div className="flex items-center gap-2">
                                            <div className={`h-1.5 w-1.5 rounded-full ${bk.status === "Success" ? 'bg-green-500' : 'bg-red-500'}`} />
                                            <span className={`text-[10px] font-black uppercase tracking-widest ${bk.status === "Success" ? 'text-green-600' : 'text-red-600'}`}>
                                                {bk.status}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="whitespace-nowrap px-10 py-6 text-right">
                                        <button className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 hover:bg-primary-900 dark:hover:bg-primary-400 group-hover:shadow-lg group-hover:text-white dark:group-hover:text-black transition-all">
                                            <Download size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Modals */}
            <CustomModal
                show={showBackupModal}
                onClose={() => !isBackingUp && setShowBackupModal(false)}
                title="System Backup"
                subtitle="Data Protection"
                icon={Database}
            >
                <div className="space-y-8 text-left">
                    <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
                        Starting a backup will save all student info, requirements status, and organization files.
                    </p>
                    <div className="p-6 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
                        <div className="flex items-center gap-4">
                            <div className={`p-3 rounded-xl bg-white dark:bg-gray-900 text-primary-900 dark:text-primary-400 ${isBackingUp ? 'animate-spin' : ''}`}>
                                <RefreshCw size={24} />
                            </div>
                            <div>
                                <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
                                    {isBackingUp ? "Saving Backup..." : "Ready to Backup"}
                                </p>
                                <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
                                    Target: Secure System Storage
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="flex gap-4">
                        <Button 
                            color="gray" 
                            disabled={isBackingUp}
                            onClick={() => setShowBackupModal(false)} 
                            className="flex-1 rounded-2xl border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest h-14"
                        >
                            Cancel
                        </Button>
                        <Button 
                            disabled={isBackingUp}
                            className="flex-2 bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest shadow-lg shadow-primary-900/20 h-14"
                            onClick={handleStartBackup}
                        >
                            {isBackingUp ? "Please wait..." : "Start Backup"}
                        </Button>
                    </div>
                </div>
            </CustomModal>

            <CustomModal
                show={showScheduleModal}
                onClose={() => setShowScheduleModal(false)}
                title="Automatic Backups"
                subtitle="Scheduled Protection"
                icon={Clock3}
            >
                <div className="space-y-8 text-left">
                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 ml-1">Frequency</Label>
                        <Select className="[&>div>select]:rounded-2xl dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:border-gray-700 [&>div>select]:font-bold [&>div>select]:p-4">
                            <option>Daily at 4:00 AM</option>
                            <option>Weekly on Sundays</option>
                            <option>Monthly (1st Day)</option>
                        </Select>
                    </div>
                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 ml-1">Cleanup Rules</Label>
                        <Select className="[&>div>select]:rounded-2xl dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:border-gray-700 [&>div>select]:font-bold [&>div>select]:p-4">
                            <option>Keep last 30 backups</option>
                            <option>Keep last 90 backups</option>
                            <option>Permanent Storage</option>
                        </Select>
                    </div>
                    <Button 
                        className="w-full bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest shadow-lg h-14"
                        onClick={() => setShowScheduleModal(false)}
                    >
                        Save Settings
                    </Button>
                </div>
            </CustomModal>

            <CustomModal
                show={showRestoreModal}
                onClose={() => setShowRestoreModal(false)}
                title="Restore Data"
                subtitle="CAUTION • Permanent Change"
                icon={Upload}
                iconColor="text-red-600"
            >
                <div className="space-y-8 text-left">
                    <div className="p-6 rounded-2xl bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 text-red-600">
                        <div className="flex items-center gap-4 mb-4">
                            <AlertTriangle size={24} />
                            <h4 className="font-black uppercase tracking-tight">Warning: Data Overwrite</h4>
                        </div>
                        <p className="text-sm leading-relaxed">
                            Restoring will replace all current data with the selected backup. This cannot be undone.
                        </p>
                    </div>
                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 ml-1">Select Backup</Label>
                        <Select className="[&>div>select]:rounded-2xl dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:border-gray-700 [&>div>select]:font-bold [&>div>select]:p-4">
                            {history.map(bk => (
                                <option key={bk.id}>{bk.id} ({bk.timestamp})</option>
                            ))}
                        </Select>
                    </div>
                    <div className="flex gap-4">
                        <Button 
                            color="gray" 
                            onClick={() => setShowRestoreModal(false)} 
                            className="flex-1 rounded-2xl border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest h-14"
                        >
                            Abort
                        </Button>
                        <Button 
                            className="flex-2 bg-red-600 hover:bg-red-700 rounded-2xl uppercase text-[10px] font-black tracking-widest shadow-lg shadow-red-900/20 h-14"
                            onClick={() => setShowRestoreModal(false)}
                        >
                            Verify & Restore
                        </Button>
                    </div>
                </div>
            </CustomModal>
        </div>
    );
};

export default DatabaseBackup;
