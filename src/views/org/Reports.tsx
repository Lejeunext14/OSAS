import React, { useState, useEffect } from "react";
import { 
    FileBarChart,
    Activity,
    ShieldCheck,
} from "lucide-react";
import { Card, Button } from "flowbite-react";
import { api, type AcademicTermRecord } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { readStoredOrgTermScope, storeOrgTermScope } from "../../utils/termScope";
import PieChart from "../../components/shared/PieChart";
import ExportConfigModal from "../../components/org/ExportConfigModal";

const formatTermLabel = (t: { academicYear: string; term: string }) =>
    `${t.academicYear} ${t.term.replace('_SEMESTER', '').replace('FIRST', '1st Sem').replace('SECOND', '2nd Sem').replace('SUMMER', 'Summer')}`;

const Reports: React.FC = () => {
    const { user: currentUser } = useAuth();
    const orgCode = currentUser?.profile.orgCode || "";

    const [complianceData, setComplianceData] = useState<
        Array<{ label: string; value: number; color: string }>
    >([
        { label: "Fully Compliant", value: 65, color: "#065f46" },
        { label: "Missing Some", value: 25, color: "#d97706" },
        { label: "No Records", value: 10, color: "#991b1b" },
    ]);

    const [orgAnalytics, setOrgAnalytics] = useState<
        | {
            totalViolations: number;
            majorViolations: number;
            minorViolations: number;
            activeViolations: number;
        }
        | null
    >(null);

    const [loading, setLoading] = useState(true);
    const [termsList, setTermsList] = useState<AcademicTermRecord[]>([]);
    // '' = active term (server default), otherwise a specific term id.
    const [selectedTermId, setSelectedTermId] = useState<string>(() => readStoredOrgTermScope());
    const [complianceTermLabel, setComplianceTermLabel] = useState<string>("");

    useEffect(() => {
        api.terms.getAll()
            .then((terms) => {
                setTermsList(terms);
                // A remembered semester that no longer exists falls back to the active one.
                if (selectedTermId && !terms.some((t) => t.id === selectedTermId)) {
                    setSelectedTermId("");
                    storeOrgTermScope("");
                }
            })
            .catch(() => { /* non-critical */ });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- validate the remembered scope once, when terms arrive
    }, []);

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            if (!orgCode) {
                setLoading(false);
                return;
            }
            try {
                const termParams = selectedTermId ? { termId: selectedTermId } : undefined;
                const [summary, analytics] = await Promise.all([
                    api.organizations.getOrgReportSummary(orgCode, termParams),
                    api.organizations.getOrgReportAnalytics(orgCode),
                ]);
                if (!cancelled) {
                    setComplianceData([
                        { label: "Fully Compliant", value: summary.clearedCount, color: "#065f46" },
                        { label: "Missing Some", value: summary.pendingCount, color: "#d97706" },
                        {
                            label: "No Records",
                            value: Math.max(
                                0,
                                summary.totalStudents - summary.clearedCount - summary.pendingCount
                            ),
                            color: "#991b1b",
                        },
                    ]);
                    setOrgAnalytics(analytics);
                    setComplianceTermLabel(summary.activeTerm);
                }
            } catch (err) {
                console.warn("Failed to load org reports:", err);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        load();
        return () => {
            cancelled = true;
        };
    }, [orgCode, selectedTermId]);

    const [showExportModal, setShowExportModal] = useState(false);

    const handleExportSheets = () => {
        setShowExportModal(true);
    };

    const handleGeneratePDF = () => {
        alert("Generate PDF clicked - under development");
    };

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-32">
            <Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
                <div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
                    <FileBarChart size={160} />
                </div>

                <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8 text-left">
                    <div className="flex items-center gap-6">
                        <div className="p-4 rounded-lg bg-primary-900/5 dark:bg-primary-400/10 text-primary-900 dark:text-primary-400">
                            <FileBarChart size={32} />
                        </div>
                        <div>
                            <h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
                                Reports Center
                            </h2>
                            <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
                                Institutional analytics and compliance monitoring
                            </p>
                        </div>
                    </div>					<div className="flex flex-wrap items-center gap-4">
						{termsList.length > 0 && (
							<select
								aria-label="Reports semester scope"
								value={selectedTermId}
								onChange={(e) => {
									setSelectedTermId(e.target.value);
									storeOrgTermScope(e.target.value);
								}}
								className="h-12 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 px-5 focus:ring-2 focus:ring-primary-900/10 cursor-pointer"
							>
								<option value="">
									{(() => {
										const active = termsList.find((t) => t.isActive);
										return active ? `Current term — ${formatTermLabel(active)}` : 'Current term';
									})()}
								</option>
								{termsList.filter((t) => !t.isActive).map((t) => (
									<option key={t.id} value={t.id}>{formatTermLabel(t)}</option>
								))}
							</select>
						)}
						<Button
							onClick={handleExportSheets}
                            disabled={loading}
                            color="gray"
                            className="rounded-lg border-gray-100 dark:border-gray-800 uppercase text-[10px] font-black tracking-widest h-12"
                        >
                            <FileBarChart className="h-4 w-4 mr-2" />
                            Export Sheets
                        </Button>
                        <Button
                            onClick={handleGeneratePDF}
                            disabled={loading}
                            className="bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest h-12 shadow-xl shadow-primary-900/20"
                        >
                            <FileBarChart className="h-4 w-4 mr-2" />
                            Generate PDF
                        </Button>
                    </div>
                </div>
            </Card>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
                <div className="xl:col-span-2 space-y-10">
                    <Card className="border-none shadow-sm p-10 bg-white dark:bg-gray-900 rounded-xl">
                        <div className="flex items-center justify-between mb-12 text-left">
                            <div>
                                <h3 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight">
                                    Requirements Compliance
                                </h3>								<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
									Real-time member status distribution
									{complianceTermLabel && <span className="text-primary-900 dark:text-primary-400 ml-2">• {complianceTermLabel}</span>}
								</p>
                            </div>
                            <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
                                <Activity size={14} className="text-green-500" />
                                <span className="text-[10px] font-black text-gray-900 dark:text-gray-100 uppercase tracking-widest">
                                    Live Data
                                </span>
                            </div>
                        </div>

                        <div className="py-6">
                            <PieChart data={complianceData} size={280} />
                        </div>
                    </Card>


                </div>

                <div className="space-y-10">
                    <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 rounded-xl text-left">
                        <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em] mb-8">
                            Performance KPIs
                        </h3>
                        <div className="space-y-10">
                            <div className="relative">
                                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">
                                    Total Students
                                </p>
                                <p
                                    className={
                                        orgAnalytics &&
                                        orgAnalytics.totalViolations > 0
                                            ? "text-2xl font-black text-red-600 dark:text-red-400 tracking-tighter"
                                            : "text-2xl font-black text-primary-900 dark:text-white tracking-tighter"
                                    }
                                >
                                    {orgAnalytics
                                        ? orgAnalytics.totalViolations + " violations"
                                        : "142"}
                                </p>
                                <div className="absolute top-0 right-0 h-10 w-1 bg-gray-100 dark:bg-gray-800 rounded-full" />
                            </div>
                            <div className="relative">
                                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">
                                    Major Violations
                                </p>
                                <p
                                    className="text-2xl font-black text-red-600 dark:text-red-400 tracking-tighter">
                                    {orgAnalytics?.majorViolations || 0}
                                </p>
                                <div className="absolute top-0 right-0 h-10 w-1 bg-gray-100 dark:bg-gray-800 rounded-full" />
                            </div>
                            <div className="relative">
                                <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">
                                    Active Violations
                                </p>
                                <p
                                    className="text-2xl font-black text-amber-600 dark:text-amber-400 tracking-tighter">
                                    {orgAnalytics?.activeViolations || 0}
                                </p>
                                <div className="absolute top-0 right-0 h-10 w-1 bg-gray-100 dark:bg-gray-800 rounded-full" />
                            </div>
                        </div>
                    </Card>

                    <Card className="border-none shadow-sm bg-primary-900 dark:bg-primary-950 p-8 rounded-xl text-left relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-8 opacity-10 text-white pointer-events-none">
                            <FileBarChart size={80} />
                        </div>
                        <div className="relative z-10 space-y-4">
                            <div className="flex items-center gap-2 text-[10px] font-black text-primary-200 uppercase tracking-[0.2em]">
                                <ShieldCheck size={12} />
                                Institutional Sync
                            </div>
                            <p className="text-xs font-bold text-white leading-relaxed opacity-90">
                                All reports are verified against the registrar's official master list. Compliance data is synchronized every 15 minutes.
                            </p>
                        </div>
                    </Card>
                </div>
            </div>

            <ExportConfigModal
                show={showExportModal}
                onClose={() => setShowExportModal(false)}
                reportName={orgCode || ""}
            />
        </div>
    );
};

export default Reports;