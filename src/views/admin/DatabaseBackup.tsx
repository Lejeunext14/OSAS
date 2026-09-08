import React, { useEffect, useState } from "react";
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
    CheckCircle2
} from "lucide-react";
import CustomModal from "../../components/shared/CustomModal";
import { api, type BackupRecordItem } from "../../services/api";
import { useToast } from "../../context/ToastContext";

const formatSize = (bytes: number): string => {
    if (!Number.isFinite(bytes) || bytes <= 0) return "—";
    return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${(bytes / 1024).toFixed(1)} KB`;
};

const formatDate = (iso: string): string => {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const shortChecksum = (checksum: string): string =>
    checksum ? `${checksum.slice(0, 32)}…` : "—";

const DatabaseBackup: React.FC = () => {
    const toast = useToast();
    const [records, setRecords] = useState<BackupRecordItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [showBackupModal, setShowBackupModal] = useState(false);
    const [showScheduleModal, setShowScheduleModal] = useState(false);
    const [showRestoreModal, setShowRestoreModal] = useState(false);
    const [isBackingUp, setIsBackingUp] = useState(false);
    const [backupError, setBackupError] = useState<string | null>(null);
    const [restoreTarget, setRestoreTarget] = useState<BackupRecordItem | null>(null);
    const [isRestoring, setIsRestoring] = useState(false);
    const [restoreError, setRestoreError] = useState<string | null>(null);
    const [restoreMessage, setRestoreMessage] = useState<string | null>(null);

    useEffect(() => {
        const loadRecords = async () => {
            setLoading(true);
            setLoadError(null);
            try {
                const list = await api.backups.list();
                setRecords(list);
            } catch (err) {
                setLoadError(err instanceof Error ? err.message : "Could not load backup history");
            } finally {
                setLoading(false);
            }
        };
        loadRecords();
    }, []);

    const refreshRecords = async () => {
        try {
            const list = await api.backups.list();
            setRecords(list);
        } catch (err) {
            setLoadError(err instanceof Error ? err.message : "Could not refresh backup history");
        }
    };

    const handleStartBackup = async () => {
        setIsBackingUp(true);
        setBackupError(null);
        try {
            await api.backups.createManual();
            await refreshRecords();
            setShowBackupModal(false);
            toast.success("Backup Created", "A new snapshot has been stored");
        } catch (err) {
            setBackupError(err instanceof Error ? err.message : "Backup failed");
            toast.error("Backup Failed", err instanceof Error ? err.message : "Backup failed");
        } finally {
            setIsBackingUp(false);
        }
    };

    const openRestoreModal = (record: BackupRecordItem) => {
        setRestoreTarget(record);
        setRestoreError(null);
        setRestoreMessage(null);
        setShowRestoreModal(true);
    };

    const handleRestore = async () => {
        if (!restoreTarget) return;
        setIsRestoring(true);
        setRestoreError(null);
        setRestoreMessage(null);
        try {
            const preflight = await api.backups.restore(restoreTarget.id, true);
            if (!preflight.verified) {
                setRestoreError(preflight.error || "Backup verification failed");
                return;
            }
            setRestoreError(null);
            const result = await api.backups.restore(restoreTarget.id, false);
            setRestoreMessage(result.message || "Database restored from backup");
            await refreshRecords();
            setShowRestoreModal(false);
            toast.success("Restore Complete", "Database restored from selected backup");
        } catch (err) {
            setRestoreError(err instanceof Error ? err.message : "Restore failed");
            toast.error("Restore Failed", err instanceof Error ? err.message : "Restore failed");
        } finally {
            setIsRestoring(false);
        }
    };

    const failedCount = records.filter((r) => r.status === "FAILED").length;
    const lastSuccess = records.find((r) => r.status === "SUCCESS");

    const stats = [
        { label: "Snapshots Stored", val: loading ? "…" : String(records.length), icon: ShieldCheck, color: "text-green-600", bg: "bg-green-50" },
        { label: "Failed Backups", val: loading ? "…" : String(failedCount), icon: HardDrive, color: "text-primary-900", bg: "bg-primary-50" },
        { label: "Last Successful", val: loading ? "…" : (lastSuccess ? formatDate(lastSuccess.createdAt).split(",")[0] : "None"), icon: Clock3, color: "text-amber-600", bg: "bg-amber-50" },
    ];

    return (
        <div className="space-y-12 animate-in fade-in duration-500">
            {/* Stats Overview */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {stats.map((stat) => (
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
                        onClick={() => {
                            const target = records.find((r) => r.status === "SUCCESS") ?? records[0];
                            if (target) openRestoreModal(target);
                        }}
                        disabled={records.length === 0}
                        className="p-10 text-left hover:bg-gray-50/50 dark:hover:bg-red-900/5 transition-all group disabled:opacity-40 disabled:cursor-not-allowed"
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

                {loadError ? (
                    <div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 px-6 py-5">
                        <AlertTriangle size={20} />
                        <p className="text-sm font-bold">{loadError}</p>
                    </div>
                ) : loading ? (
                    <p className="px-10 py-8 text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest text-left">Loading backups…</p>
                ) : records.length === 0 ? (
                    <p className="px-10 py-8 text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest text-left">No backups recorded yet.</p>
                ) : (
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
                                {records.map((bk) => (
                                    <tr key={bk.id} className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors">
                                        <td className="whitespace-nowrap px-10 py-6">
                                            <div className="flex items-center gap-4">
                                                <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all">
                                                    <Database size={16} />
                                                </div>
                                                <div>
                                                    <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{bk.filename}</p>
                                                    <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 font-mono mt-1">{shortChecksum(bk.checksum)}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="whitespace-nowrap px-10 py-6">
                                            <p className="text-sm font-bold text-gray-700 dark:text-gray-300">{formatDate(bk.createdAt)}</p>
                                        </td>
                                        <td className="whitespace-nowrap px-10 py-6">
                                            <div className="flex flex-col gap-1">
                                                <span className="text-[10px] font-black text-primary-900 dark:text-primary-400 uppercase tracking-widest">{bk.type} Mode</span>
                                                <span className="text-xs font-bold text-gray-400 dark:text-gray-500 tracking-tight">{formatSize(bk.fileSize)}</span>
                                            </div>
                                        </td>
                                        <td className="whitespace-nowrap px-10 py-6">
                                            <div className="flex items-center gap-2">
                                                <div className={`h-1.5 w-1.5 rounded-full ${bk.status === "SUCCESS" ? 'bg-green-500' : 'bg-red-500'}`} />
                                                <span className={`text-[10px] font-black uppercase tracking-widest ${bk.status === "SUCCESS" ? 'text-green-600' : 'text-red-600'}`}>
                                                    {bk.status === "SUCCESS" ? "Success" : "Failed"}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="whitespace-nowrap px-10 py-6 text-right">
                                            <button
                                                onClick={() => openRestoreModal(bk)}
                                                disabled={bk.status !== "SUCCESS"}
                                                className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 hover:bg-primary-900 dark:hover:bg-primary-400 group-hover:shadow-lg group-hover:text-white dark:group-hover:text-black transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                                                title="Restore this backup"
                                            >
                                                <RefreshCw size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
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
                    {backupError ? (
                        <div className="flex items-center gap-3 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/10 rounded-2xl px-5 py-4">
                            <AlertTriangle size={18} />
                            <p className="text-xs font-bold">{backupError}</p>
                        </div>
                    ) : null}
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
                        <Select className="[&>div>select]:rounded-2xl dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:border-gray-700 [&>div>select]:font-bold [&>div>select]:p-4" defaultValue="Daily at 4:00 AM">
                            <option>Daily at 4:00 AM</option>
                            <option>Weekly on Sundays</option>
                            <option>Monthly (1st Day)</option>
                        </Select>
                    </div>
                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 ml-1">Cleanup Rules</Label>
                        <Select className="[&>div>select]:rounded-2xl dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:border-gray-700 [&>div>select]:font-bold [&>div>select]:p-4" defaultValue="Keep last 30 backups">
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
                onClose={() => !isRestoring && setShowRestoreModal(false)}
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
                        <Label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 ml-1">Selected Backup</Label>
                        {restoreTarget ? (
                            <div className="p-6 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
                                <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{restoreTarget.filename}</p>
                                <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">
                                    {formatDate(restoreTarget.createdAt)} • {formatSize(restoreTarget.fileSize)}
                                </p>
                            </div>
                        ) : null}
                    </div>
                    {restoreError ? (
                        <div className="flex items-center gap-3 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/10 rounded-2xl px-5 py-4">
                            <AlertTriangle size={18} />
                            <p className="text-xs font-bold">{restoreError}</p>
                        </div>
                    ) : null}
                    {restoreMessage ? (
                        <div className="flex items-center gap-3 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/10 rounded-2xl px-5 py-4">
                            <CheckCircle2 size={18} />
                            <p className="text-xs font-bold">{restoreMessage}</p>
                        </div>
                    ) : null}
                    <div className="flex gap-4">
                        <Button 
                            color="gray" 
                            disabled={isRestoring}
                            onClick={() => setShowRestoreModal(false)} 
                            className="flex-1 rounded-2xl border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest h-14"
                        >
                            Abort
                        </Button>
                        <Button 
                            disabled={isRestoring || !restoreTarget}
                            className="flex-2 bg-red-600 hover:bg-red-700 rounded-2xl uppercase text-[10px] font-black tracking-widest shadow-lg shadow-red-900/20 h-14"
                            onClick={handleRestore}
                        >
                            {isRestoring ? "Verifying & Restoring..." : "Verify & Restore"}
                        </Button>
                    </div>
                </div>
            </CustomModal>
        </div>
    );
};

export default DatabaseBackup;