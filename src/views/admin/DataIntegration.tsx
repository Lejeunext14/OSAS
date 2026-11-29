import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import TablePagination, { usePagination } from "../../components/shared/TablePagination";
import { Card, Badge, Button, Alert } from "flowbite-react";
import {
	FileSpreadsheet,
	FileCode,
	Table as TableIcon,
	CheckCircle2,
	Database,
	History,
	FileText,
	Building2,
	UserCheck,
	Receipt,
	ShieldAlert,
	AlertCircle,
	Upload,
	Trash2,
	Download,
} from "lucide-react";
import { api, DataImportError, type AcademicTermRecord, type DataIntegrationValidationResponse, type DataIntegrationHistoryItem, type NameResolutionAction } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import CustomModal from "../../components/shared/CustomModal";
import GoogleSheetsModal from "../../components/admin/GoogleSheetsModal";

const DataIntegration: React.FC = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = location.state as {
    file?: File;
    termId?: string;
    autoValidate?: boolean;
  } | null;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const handoffRef = useRef<{ file: File; termId: string } | null>(
    routeState?.file && routeState.termId
      ? { file: routeState.file, termId: routeState.termId }
      : null
  );
  const handoffConsumedRef = useRef(false);
  const [showImportConfirm, setShowImportConfirm] = useState(false);
  const [templateDownloading, setTemplateDownloading] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [terms, setTerms] = useState<AcademicTermRecord[]>([]);
  const [targetTermId, setTargetTermId] = useState<string>("");
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [validationResult, setValidationResult] = useState<DataIntegrationValidationResponse | null>(null);
  const [showValidationModal, setShowValidationModal] = useState<boolean>(false);
  const [liveHistory, setLiveHistory] = useState<DataIntegrationHistoryItem[] | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [importIssues, setImportIssues] = useState<Array<{ rowNumber: number; schoolId: string; errors: string[] }> | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true); // default to skipping duplicates
  const [skipExisting, setSkipExisting] = useState(false);   // default to updating existing
  const [showSheetsModal, setShowSheetsModal] = useState(false);
  // Per-student decision for rows whose imported name differs from the DB record.
  // Defaults to FLAG_FOR_SAS_REVIEW (safest: it never mutates a profile).
  const [nameResolutions, setNameResolutions] = useState<Record<string, NameResolutionAction>>({});
  // Deletion modal state for Import History items (two-step confirmation)
  const [historyToDelete, setHistoryToDelete] = useState<DataIntegrationHistoryItem | null>(null);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState("");
  const [isDeletingHistory, setIsDeletingHistory] = useState(false);
  const { page: histPage, setPage: setHistPage, totalPages: histTotalPages, totalItems: histTotalItems, pageSize: histPageSize, paginatedItems: paginatedHistory } = usePagination(liveHistory ?? []);
  const { page: valPage, setPage: setValPage, totalPages: valTotalPages, totalItems: valTotalItems, pageSize: valPageSize, paginatedItems: paginatedValidation } = usePagination(validationResult?.records ?? []);

  const clearFeedback = () => {
    setErrorMessage(null);
    setImportIssues(null);
    setSuccessMessage(null);
  };

	const loadHistory = async () => {
		setHistoryLoading(true);
		setHistoryError(null);
		try {
			const data = await api.dataIntegration.getHistory();
			setLiveHistory(data);
		} catch (err) {
			setHistoryError(err instanceof Error ? err.message : "Could not load import history");
		} finally {
			setHistoryLoading(false);
		}
	};

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		loadHistory();
	}, []);

	useEffect(() => {
		const handoffTermId = handoffRef.current?.termId;
		api.terms.getAll()
			.then((list) => {
				setTerms(list);
				const active = list.find((term) => term.isActive);
				const preferred =
					handoffTermId && list.some((term) => term.id === handoffTermId)
						? handoffTermId
						: active?.id ?? list[0]?.id ?? "";
				setTargetTermId(preferred);
			})
			.catch((err) => {
				setErrorMessage(err instanceof Error ? err.message : "Could not load academic terms");
			});
	}, []);

	// A file handed over from Settings is validated once, after terms load. The
	// route state is cleared immediately so a refresh starts from a clean page.
	useEffect(() => {
		const handoff = handoffRef.current;
		if (!handoff || handoffConsumedRef.current || terms.length === 0) return;
		handoffConsumedRef.current = true;
		navigate(location.pathname, { replace: true, state: null });

		if (!terms.some((term) => term.id === handoff.termId)) {
			setErrorMessage("The semester selected for this upload is no longer available. Choose a semester and upload the file again.");
			return;
		}

		setTargetTermId(handoff.termId);
		setSelectedFileName(handoff.file.name);
		setErrorMessage(null);
		setImportIssues(null);
		setSuccessMessage(null);
		api.dataIntegration
			.validateFile(handoff.file)
			.then((valRes) => {
				setValidationResult(valRes);
				setShowValidationModal(true);
			})
			.catch((err) => {
				setShowValidationModal(false);
				setErrorMessage(err instanceof Error ? err.message : "Failed to validate spreadsheet file.");
			});
	}, [terms, navigate, location.pathname]);

	const formatTerm = (term: AcademicTermRecord) =>
		`${term.academicYear} ${term.term.replace('_SEMESTER', '').replace('FIRST', '1st Sem').replace('SECOND', '2nd Sem').replace('SUMMER', 'Summer')}`;

	const handleDownloadTemplate = async () => {
		setTemplateDownloading(true);
		try {
			await api.dataIntegration.downloadTemplate();
			toast.success("Template Downloaded", "student-import-template.xlsx");
		} catch (err) {
			toast.error("Download Failed", err instanceof Error ? err.message : "Could not download the template");
		} finally {
			setTemplateDownloading(false);
		}
	};

	const openDeleteModal = (item: DataIntegrationHistoryItem) => {
		setHistoryToDelete(item);
		setDeleteStep(1);
		setDeleteConfirmationText("");
	};

	const closeDeleteModal = () => {
		setHistoryToDelete(null);
		setDeleteStep(1);
		setDeleteConfirmationText("");
		setIsDeletingHistory(false);
	};

	const handleDeleteConfirm = async () => {
		if (!historyToDelete) return;
		if (deleteStep === 1) {
			setDeleteStep(2);
			return;
		}

		if (deleteConfirmationText.trim() !== "DELETE") {
			toast.error('You must type "DELETE" to confirm.');
			return;
		}

		setIsDeletingHistory(true);
		try {
			await api.dataIntegration.deleteHistory(historyToDelete.id);
			toast.success(`Import history record for "${historyToDelete.fileName}" was removed.`);
			closeDeleteModal();
			loadHistory();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : "Failed to delete import history record");
			setIsDeletingHistory(false);
		}
	};

	const requireTargetTerm = () => {
		if (targetTermId) return true;
		setErrorMessage("Select the academic term to import students into before choosing a file.");
		return false;
	};

	const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file || !requireTargetTerm()) return;

		setSelectedFileName(file.name);
		clearFeedback();
		try {
			const valRes = await api.dataIntegration.validateFile(file);
			setValidationResult(valRes);
			setShowValidationModal(true);
		} catch (err) {
			setShowValidationModal(false);
			setErrorMessage(err instanceof Error ? err.message : "Failed to validate spreadsheet file.");
		}
	};

	const handleSheetsRowsFetched = async (rawRows: Record<string, string>[], fileName: string) => {
		if (!requireTargetTerm()) return;
		setSelectedFileName(fileName);
		clearFeedback();
		try {
			const valRes = await api.dataIntegration.validate({ rawRows });
			setValidationResult({ ...valRes, fileName });
			setShowValidationModal(true);
		} catch (err) {
			setErrorMessage(err instanceof Error ? err.message : 'Failed to validate sheet data.');
		}
	};

const handleExecuteImport = () => {
  if (!validationResult) return;
  if (!requireTargetTerm()) return;
  setShowImportConfirm(true);
};

const executeImport = async () => {
  if (!validationResult) return;
  if (!requireTargetTerm()) return;
  setIsImporting(true);
  clearFeedback();

  // Keep a parallel list that maps each sent payload row back to its
  // original spreadsheet row number so server-side rejections can name
  // the exact spreadsheet rows to fix.

  const chosenActionFor = (schoolId: string): NameResolutionAction =>
    nameResolutions[schoolId] ?? "FLAG_FOR_SAS_REVIEW";

  // A name-mismatch row is importable once the admin picked a resolution that
  // changes/records a name (UPDATE_PROFILE_NAME or KEEP_BOTH_AS_ALIAS).
  const isImportable = (r: { isValid: boolean; hasNameDiscrepancy?: boolean; schoolId: string }) =>
    r.isValid || (!!r.hasNameDiscrepancy && chosenActionFor(r.schoolId) !== "FLAG_FOR_SAS_REVIEW");

  const payloadRows = validationResult.records
    .filter(isImportable)
    .map((r) => ({
      rowNumber: r.rowNumber,
      schoolId: r.schoolId,
      record: {
        schoolId: r.schoolId,
        firstName: r.firstName,
        lastName: r.lastName,
        course: r.course,
        yearLevel: r.yearLevel,
        section: r.section,
        department: r.department,
        campus: r.campus,
      },
    }));

  // Send the resolution for EVERY name-mismatch row (including flagged ones,
  // so the server can report flaggedCount and audit the decision).
  const resolutions = validationResult.records
    .filter((r) => r.hasNameDiscrepancy)
    .map((r) => ({
      schoolId: r.schoolId,
      action: chosenActionFor(r.schoolId),
      dbExistingName: r.dbExistingName,
      incomingName: `${r.firstName} ${r.lastName}`.trim(),
    }));

  // Filter records based on user selections for discrepancy resolution.
  // A row with an explicit non-flag name resolution always proceeds (the admin
  // made a per-row decision, so global "skip existing" must not override it).
  const filteredRecords = payloadRows.filter(record => {
    const resolution = validationResult.records.find(
      (r) => r.schoolId === record.record.schoolId && r.hasNameDiscrepancy
    );
    const explicitlyResolved = !!resolution && chosenActionFor(record.record.schoolId) !== "FLAG_FOR_SAS_REVIEW";

    // Skip duplicates if user selected to skip them
    if (skipDuplicates && validationResult.records.some((r, i) => 
      r.rowNumber === record.rowNumber && 
      validationResult.records.slice(0, i).some(prev => prev.schoolId === r.schoolId)
    )) {
      return false;
    }
    
    // Skip existing records if user selected to skip them
    if (!explicitlyResolved && skipExisting && record.record.schoolId && 
        validationResult.records.some(r => 
          r.schoolId === record.record.schoolId && 
          r.isExistingInDb
        )) {
      return false;
    }
    
    return true;
  });

  try {
    const validRecords = filteredRecords.map((p) => p.record);

    const res = await api.dataIntegration.executeImport({
      validRecords,
      fileName: selectedFileName || 'imported_students.csv',
      resolutions,
      termId: targetTermId,
    });

    setShowValidationModal(false);
    setValidationResult(null);
    setSuccessMessage(res.message || `Successfully imported ${res.importedCount} student records.`);
    loadHistory();
    const created = res.importedCount ?? 0;
    const updated = res.updatedCount ?? 0;
    const flagged = res.flaggedCount ?? 0;
    const flagNote = flagged > 0 ? ` · ${flagged} flagged for SAS review` : "";
    toast.success("Import Complete", created > 0 ? `${created} student(s) imported${flagNote}` : `${updated} student(s) updated${flagNote}`);
  } catch (err) {
    if (err instanceof DataImportError) {
      const issues = err.invalidRecords
        .map((issue) => {
          const original = payloadRows[issue.index];
          return {
            rowNumber: original?.rowNumber ?? issue.index,
            schoolId: issue.schoolId || original?.schoolId || "",
            errors: issue.errors,
          };
        })
        .filter((i) => i.schoolId);
      setImportIssues(issues);
      setErrorMessage(err.message);
    } else {
      setErrorMessage(err instanceof Error ? err.message : "Batch import execution failed.");
    }
  } finally {
    setIsImporting(false);
  }
};

	const importMethods = [
		{
			title: "Import Excel File",
			description: "Upload .xlsx files",
			icon: FileSpreadsheet,
			color: "text-green-600",
			bg: "bg-green-50",
		},
		{
			title: "Import CSV File",
			description: "Upload .csv files",
			icon: FileCode,
			color: "text-blue-600",
			bg: "bg-blue-50",
		},
		{
			title: "Google Sheets",
			description: "Connect to Google Sheets",
			icon: TableIcon,
			color: "text-primary-900",
			bg: "bg-primary-50",
		},
	];

	const dataTypes = [
		{
			title: "Student Records",
			fields: ["ID", "Name", "Course", "Year", "Email", "Contact"],
			icon: UserCheck,
		},
		{
			title: "Organization Members",
			fields: ["ID", "Org", "Position", "Date Joined"],
			icon: Building2,
		},
		{
			title: "Violation Records",
			fields: ["ID", "Type", "Desc", "Date", "Severity", "Status"],
			icon: ShieldAlert,
		},
		{
			title: "Submitted Documents",
			fields: ["ID", "Type", "Filename", "Date"],
			icon: FileText,
		},
		{
			title: "Receipt Records",
			fields: ["ID", "Receipt#", "Amount", "Date", "Org"],
			icon: Receipt,
		},
		{
			title: "Clearance Status",
			fields: ["ID", "Status", "Verified By", "Date"],
			icon: CheckCircle2,
		},
	];

	const importableCount = validationResult
		? validationResult.records.filter(
				(r) => r.isValid || (r.hasNameDiscrepancy && (nameResolutions[r.schoolId] ?? "FLAG_FOR_SAS_REVIEW") !== "FLAG_FOR_SAS_REVIEW")
			).length
		: 0;
	const targetTerm = terms.find((term) => term.id === targetTermId);

	return (
		<div className="space-y-12 animate-in fade-in duration-500">
			{/* Header */}
			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between text-left">
				<div>
					<h1 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
						Data Integration
					</h1>
					<p className="text-xs font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">
						Validate a student roster, choose its semester, and import.
					</p>
				</div>
				<Button
					type="button"
					color="light"
					onClick={handleDownloadTemplate}
					disabled={templateDownloading}
					className="rounded-lg uppercase text-[10px] font-black tracking-widest"
				>
					<Download size={16} className="mr-2" />
					{templateDownloading ? "Preparing..." : "Download Template"}
				</Button>
			</div>

			<Card className="border-none shadow-sm bg-white dark:bg-gray-900 p-2">
				<div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between p-4 text-left">
					<div className="space-y-2">
						<label htmlFor="import-term" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">
							Import students into
						</label>
						<p className="text-xs font-medium text-gray-500 dark:text-gray-400">
							Choose the semester first. Imported students are enrolled in this term.
						</p>
					</div>
					<select
						id="import-term"
						value={targetTermId}
						onChange={(e) => setTargetTermId(e.target.value)}
						className="h-12 min-w-64 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-900/10"
					>
						{terms.length === 0 ? (
							<option value="">No academic terms available</option>
						) : terms.map((term) => (
							<option key={term.id} value={term.id}>
								{formatTerm(term)}{term.isActive ? ' (Active)' : ''}
							</option>
						))}
					</select>
				</div>
				{terms.length === 0 ? (
					<Alert color="warning" className="mx-4 mb-4 rounded-lg">
						<span className="text-xs font-bold">Create an academic term in Settings before importing students.</span>
					</Alert>
				) : null}
			</Card>

			{/* Hidden File Input */}
			<input
				type="file"
				ref={fileInputRef}
				onChange={handleFileSelect}
				accept=".csv,.txt,.xlsx"
				className="hidden"
			/>

			{errorMessage && (
				<Alert
					color="failure"
					icon={AlertCircle}
					onDismiss={clearFeedback}
					className="rounded-lg shadow-sm"
				>
					<p className="text-sm font-black uppercase tracking-widest text-left">{errorMessage}</p>
					{importIssues && importIssues.length > 0 && (
						<ul className="mt-3 space-y-1.5 text-left max-h-56 overflow-y-auto">
							{importIssues.map((issue, i) => (
								<li key={i} className="text-xs font-mono text-red-700 dark:text-red-300 leading-relaxed">
									Row {issue.rowNumber} ({issue.schoolId}): {issue.errors.join("; ")}
								</li>
							))}
						</ul>
					)}
				</Alert>
			)}

			{successMessage && (
				<Alert
					color="success"
					icon={CheckCircle2}
					onDismiss={clearFeedback}
					className="rounded-lg shadow-sm"
				>
					<p className="text-sm font-black uppercase tracking-widest text-left">{successMessage}</p>
				</Alert>
			)}

			{/* Import Methods */}
			<div className="grid grid-cols-1 md:grid-cols-3 gap-6">
				{importMethods.map((method) => (
					<Card
						key={method.title}
						onClick={() => {
							if (method.title === 'Google Sheets') {
								setShowSheetsModal(true);
							} else {
								fileInputRef.current?.click();
							}
						}}
						className="border-none shadow-sm hover:shadow-md transition-all duration-300 group bg-white dark:bg-gray-900 cursor-pointer p-2 select-none"
					>
						<div className="flex items-center gap-6 p-2">
							<div
								className={`p-4 rounded-lg ${method.bg} dark:bg-primary-900/20 ${method.color} dark:text-primary-400 group-hover:scale-110 transition-transform`}
							>
								<method.icon size={32} />
							</div>
							<div className="text-left">
								<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
									{method.title}
								</p>
								<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
									{method.description}
								</p>
							</div>
						</div>
					</Card>
				))}
			</div>

			{/* Section Separator */}
			<hr className="border-gray-200 dark:border-gray-800" />

			{/* Import History */}
			<div className="space-y-6">
				<div className="flex items-center gap-3 text-left">
					<History className="text-gray-400" />
					<h2 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
						Import History
					</h2>
				</div>
				<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
					<div className="overflow-x-auto">
						<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
							<thead>
								<tr className="bg-gray-50/50 dark:bg-gray-800/50">
									<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Source File
									</th>
									<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Academic Term
									</th>
									<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Import Date
									</th>
									<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Imported / Updated
									</th>
									<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Status
									</th>
									<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-widest text-gray-400 text-right">
										Actions
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
								{historyError ? (
									<tr>
										<td colSpan={6} className="px-10 py-12">
											<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400">
												<AlertCircle size={20} />
												<p className="text-sm font-bold">{historyError}</p>
											</div>
										</td>
									</tr>
								) : historyLoading ? (
									<tr>
										<td colSpan={6} className="px-10 py-12 text-center">
											<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading Import History...</p>
										</td>
									</tr>
								) : !liveHistory || liveHistory.length === 0 ? (
									<tr>
										<td colSpan={6} className="px-10 py-24 text-center">
											<div className="flex flex-col items-center gap-4">
												<div className="p-6 rounded-full bg-gray-50 dark:bg-gray-800 text-gray-300 dark:text-gray-600">
													<History size={40} />
												</div>
												<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">No imports yet</p>
												<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Imported spreadsheets will appear here</p>
											</div>
										</td>
									</tr>
								) : paginatedHistory.map((row) => (
									<tr
										key={row.id}
										className="group hover:bg-gray-50/50 dark:hover:bg-gray-800/20 transition-colors"
									>
										<td className="whitespace-nowrap px-4 py-3 font-bold text-gray-900 dark:text-white">
											{row.fileName}
										</td>
										<td className="px-4 py-3 text-xs font-semibold text-gray-500">
											{row.term}
										</td>
										<td className="px-4 py-3 text-xs font-semibold text-gray-500">
											{new Date(row.date).toLocaleDateString()}
										</td>
										<td className="px-4 py-3 text-xs font-semibold text-gray-900 dark:text-white">
											{row.importedCount}{row.updatedCount ? ` / ${row.updatedCount}` : ""}
										</td>
										<td className="px-4 py-3">
											<Badge
												color="success"
												className="uppercase text-[10px] font-black tracking-widest rounded-full px-3 inline-block"
											>
												Success
											</Badge>
										</td>
										<td className="px-4 py-3 text-right whitespace-nowrap">
											<button
												type="button"
												onClick={() => openDeleteModal(row)}
												className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
												title={`Delete record for ${row.fileName}`}
											>
												<Trash2 size={14} />
												<span>Delete</span>
											</button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
					<TablePagination page={histPage} totalPages={histTotalPages} totalItems={histTotalItems} pageSize={histPageSize} onPageChange={setHistPage} />
				</Card>
			</div>

			{/* Supported Data Types */}
			<div className="space-y-6">
				<div className="flex items-center gap-3 text-left">
					<Database className="text-gray-400" />
					<h2 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
						Supported Data Types Reference
					</h2>
				</div>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
					{dataTypes.map((type) => (
						<Card
							key={type.title}
							className="border-none shadow-sm bg-white dark:bg-gray-900"
						>
							<div className="flex items-center gap-4 mb-4 text-left">
								<div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800 text-primary-900 dark:text-primary-400">
									<type.icon size={20} />
								</div>
								<h3 className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
									{type.title}
								</h3>
							</div>
							<div className="flex flex-wrap gap-2 text-left">
								{type.fields.map((field) => (
									<Badge
										key={field}
										color="gray"
										className="text-[9px] font-bold uppercase tracking-widest bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400"
									>
										{field}
									</Badge>
								))}
							</div>
						</Card>
					))}
				</div>
			</div>

			{/* Pre-Flight Validation Modal */}
			<CustomModal
				show={showValidationModal}
				onClose={() => setShowValidationModal(false)}
				maxWidth="max-w-5xl"
				title="Spreadsheet Pre-Flight Validation"
				subtitle={`${terms.find((term) => term.id === targetTermId) ? formatTerm(terms.find((term) => term.id === targetTermId)!) : 'Selected term'} · Pre-import scan for ${selectedFileName}`}
				icon={Upload}
			>
				{validationResult && (
					<div className="space-y-6 text-left">
						{/* Summary Stats */}
						<div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
							<div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
								<p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Total Rows</p>
								<p className="text-2xl font-black text-gray-900 dark:text-white mt-1">{validationResult.totalRecords}</p>
							</div>
							<div className="p-4 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-800">
								<p className="text-[10px] font-black uppercase tracking-widest text-green-700 dark:text-green-400">Valid Records</p>
								<p className="text-2xl font-black text-green-700 dark:text-green-400 mt-1">{validationResult.validCount}</p>
							</div>
							<div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800">
								<p className="text-[10px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-400">File Duplicates</p>
								<p className="text-2xl font-black text-amber-700 dark:text-amber-400 mt-1">{validationResult.duplicateCount}</p>
							</div>
							<div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800">
								<p className="text-[10px] font-black uppercase tracking-widest text-blue-700 dark:text-blue-400">To Be Updated</p>
								<p className="text-2xl font-black text-blue-700 dark:text-blue-400 mt-1">{validationResult.existingCount}</p>
							</div>
						</div>

						{/* Discrepancy Resolution */}
						{(validationResult.duplicateCount > 0 || validationResult.existingCount > 0 || validationResult.validCount < validationResult.totalRecords) && (
							<div className="mt-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
								<h3 className="text-lg font-bold text-red-800 dark:text-red-200 mb-2">
									Discrepancy Resolution
								</h3>
								<p className="mb-4 text-sm text-gray-600 dark:text-gray-400">
									Resolve the following discrepancies before importing to ensure data integrity.
								</p>
								<div className="space-y-4">
									{/* Resolution Controls */}
									<div className="bg-white dark:bg-gray-800 rounded-lg p-4 mb-4">
										<h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
											How to handle discrepancies
										</h4>
										<div className="space-y-3">
											{validationResult.duplicateCount > 0 && (
												<div className="flex items-center gap-3">
													<AlertCircle className="h-4 w-4 text-red-600" />
													<div className="flex-1">
														<p className="text-sm font-medium text-gray-700 dark:text-gray-300">
															{validationResult.duplicateCount} duplicate row(s) within the file
														</p>
														<p className="text-xs text-gray-500 dark:text-gray-400">
															Duplicates will be skipped during import
														</p>
													</div>
													<div className="flex-shrink-0">
														<label className="flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-300">
															<input
																type="checkbox"
																checked={skipDuplicates}
																onChange={(e) => setSkipDuplicates(e.target.checked)}
																className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
															/>
															Skip duplicates
														</label>
													</div>
												</div>
											)}
											{validationResult.existingCount > 0 && (
												<div className="flex items-center gap-3">
													<AlertCircle className="h-4 w-4 text-orange-600" />
													<div className="flex-1">
														<p className="text-sm font-medium text-gray-700 dark:text-gray-300">
															{validationResult.existingCount} record(s) already exist in the database
														</p>
														<p className="text-xs text-gray-500 dark:text-gray-400">
															Existing records will be updated with new data
														</p>
													</div>
													<div className="flex-shrink-0">
														<label className="flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-300">
															<input
																type="checkbox"
																checked={!skipExisting}
																onChange={(e) => setSkipExisting(!e.target.checked)}
																className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
															/>
															Update existing records
														</label>
													</div>
												</div>
											)}
										</div>
									</div>
									{/* Discrepancy Details */}
									<div className="space-y-3">
										{validationResult.duplicateCount > 0 && (
											<div className="flex items-center gap-3">
												<AlertCircle className="h-5 w-5 text-red-600" />
												<div>
													<p className="font-medium text-gray-700 dark:text-gray-300">
														{validationResult.duplicateCount} duplicate row(s) within the file
													</p>
													<Button
														size="xs"
														color="red"
														onClick={() => {
															toast.info("Duplicate resolution modal would open here");
														}}
													>
														Review Duplicates
													</Button>
												</div>
											</div>
										)}
										{validationResult.existingCount > 0 && (
											<div className="flex items-center gap-3">
												<AlertCircle className="h-5 w-5 text-orange-600" />
												<div>
													<p className="font-medium text-gray-700 dark:text-gray-300">
														{validationResult.existingCount} record(s) already exist in the database
													</p>
													<Button
														size="xs"
														color="orange"
														onClick={() => {
															toast.info("Update resolution modal would open here");
														}}
													>
														Review Updates
													</Button>
												</div>
											</div>
										)}
										{(validationResult.validCount < validationResult.totalRecords) && (
											<div className="flex items-center gap-3">
												<AlertCircle className="h-5 w-5 text-yellow-600" />
												<div>
													<p className="font-medium text-gray-700 dark:text-gray-300">
														{validationResult.totalRecords - validationResult.validCount} row(s) have validation errors
													</p>
													<Button
														size="xs"
														color="yellow"
														onClick={() => {
															toast.info("Error resolution modal would open here");
														}}
													>
														Fix Errors
													</Button>
												</div>
											</div>
										)}
									</div>

										{/* Name Discrepancy Quick Actions */}
										{validationResult.records.some((r) => r.hasNameDiscrepancy) && (
											<div className="mt-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg space-y-3">
												<h4 className="text-sm font-bold text-amber-800 dark:text-amber-200 uppercase tracking-wider">
													Name Discrepancies — pick an action per student
												</h4>
												<p className="text-xs text-gray-600 dark:text-gray-400">
													The file spells some existing students' names differently from the database. Choose how to handle each before importing.
												</p>
												{validationResult.records
													.filter((r) => r.hasNameDiscrepancy)
													.map((r) => {
														const picked = nameResolutions[r.schoolId] ?? "FLAG_FOR_SAS_REVIEW";
														const actions: Array<{ value: NameResolutionAction; label: string; hint: string }> = [
															{ value: "UPDATE_PROFILE_NAME", label: "Update Profile Name", hint: "Overwrite with the file's name" },
															{ value: "KEEP_BOTH_AS_ALIAS", label: "Keep Both as Alias", hint: "Keep DB name, add file name as alias" },
															{ value: "FLAG_FOR_SAS_REVIEW", label: "Flag for SAS Review", hint: "Skip import, note for SAS" },
														];
														return (
															<div
																key={r.schoolId}
																className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-amber-100 dark:border-amber-900/40 space-y-2.5"
															>
																<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
																	<span className="font-mono font-black text-gray-900 dark:text-white">{r.schoolId}</span>
																	<span className="text-gray-600 dark:text-gray-300">
																		DB: <span className="font-bold">{r.dbExistingName || "—"}</span>
																	</span>
																	<span className="text-gray-600 dark:text-gray-300">
																		File: <span className="font-bold">{r.firstName} {r.lastName}</span>
																	</span>
																	{typeof r.nameSimilarityScore === "number" && (
																		<span className="text-amber-700 dark:text-amber-400 font-bold">
																			{Math.round(r.nameSimilarityScore * 100)}% similar
																		</span>
																	)}
																</div>
																<div className="flex flex-wrap gap-2">
																	{actions.map((a) => {
																		const active = picked === a.value;
																		return (
																			<button
																				key={a.value}
																				type="button"
																				title={a.hint}
																				onClick={() => setNameResolutions((prev) => ({ ...prev, [r.schoolId]: a.value }))}
																				className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all cursor-pointer ${
																					active
																						? "bg-amber-900 text-white border-amber-900 shadow-md"
																						: "bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:bg-amber-50 dark:hover:bg-amber-900/20"
																				}`}
																			>
																				{a.label}
																			</button>
																		);
																	})}
																</div>
																{r.hasNameDiscrepancy && picked === "UPDATE_PROFILE_NAME" && (
																	<p className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-widest">
																		Old name will be kept as an alias.
																	</p>
																)}
															</div>
														);
													})}
											</div>
										)}
									</div>
								</div>
						)}

						{/* Validation Table Preview */}
						<div className="max-h-72 overflow-y-auto border border-gray-100 dark:border-gray-800 rounded-lg">
							<table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800 text-left">
								<thead className="bg-gray-50/80 dark:bg-gray-800/80 sticky top-0">
									<tr>
										<th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400">Row</th>
										<th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400">Student ID</th>
										<th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400">Name</th>
										<th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400">Program</th>
										<th className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400">Status</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-900 text-xs">
									{paginatedValidation.map((r, idx) => (
										<tr key={idx} className={r.isValid ? "hover:bg-gray-50/50" : "bg-red-50/30 dark:bg-red-950/20"}>
											<td className="px-4 py-3 font-mono text-gray-400">{r.rowNumber}</td>
											<td className="px-4 py-3 font-mono font-bold text-gray-900 dark:text-white">{r.schoolId || "—"}</td>
											<td className="px-4 py-3 font-medium text-gray-800 dark:text-gray-200">{r.firstName} {r.lastName}</td>
											<td className="px-4 py-3 font-medium text-gray-600 dark:text-gray-300">{r.course}</td>
											<td className="px-4 py-3">
												{r.isValid ? (
													r.isExistingInDb ? (
														<Badge color="info" size="xs">Update</Badge>
													) : (
														<Badge color="success" size="xs">Ready</Badge>
													)
												) : (
													<div className="flex items-center gap-1 text-red-600 text-[10px]">
														<AlertCircle size={12} />
														<span>{r.errors.join(", ")}</span>
													</div>
												)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
							<TablePagination page={valPage} totalPages={valTotalPages} totalItems={valTotalItems} pageSize={valPageSize} onPageChange={setValPage} />
						</div>

						{/* Action Buttons */}
						<div className="flex justify-between items-center pt-4 border-t border-gray-100 dark:border-gray-800">
							<p className="text-xs text-gray-500">
								{(() => {
									const mismatchRows = validationResult.records.filter((r) => r.hasNameDiscrepancy);
									const flagged = mismatchRows.filter((r) => (nameResolutions[r.schoolId] ?? "FLAG_FOR_SAS_REVIEW") === "FLAG_FOR_SAS_REVIEW").length;
									const importable = validationResult.records.filter((r) => r.isValid || (r.hasNameDiscrepancy && (nameResolutions[r.schoolId] ?? "FLAG_FOR_SAS_REVIEW") !== "FLAG_FOR_SAS_REVIEW")).length;
									return `${importable} of ${validationResult.totalRecords} records ready. New students will be created; existing students will be updated. ${flagged} name mismatch(es) will be flagged for SAS review.`;
								})()}
							</p>
							<div className="flex gap-4">
								<Button color="gray" onClick={() => setShowValidationModal(false)}>
									Cancel
								</Button>
								<Button
									disabled={isImporting || !validationResult.records.some((r) => r.isValid || (r.hasNameDiscrepancy && (nameResolutions[r.schoolId] ?? "FLAG_FOR_SAS_REVIEW") !== "FLAG_FOR_SAS_REVIEW"))}
									className="bg-primary-900 hover:bg-black"
									onClick={handleExecuteImport}
								>
									{isImporting ? "Importing to Database..." : "Import Records"}
								</Button>
							</div>
						</div>
					</div>
				)}
			</CustomModal>

			{/* Pre-import target semester confirmation */}
			<CustomModal
				show={showImportConfirm}
				onClose={() => setShowImportConfirm(false)}
				title="Confirm Target Semester"
				subtitle="Students will be enrolled in this term"
				icon={Database}
				iconColor="text-primary-900 dark:text-primary-400"
				maxWidth="max-w-md"
			>
				<div className="space-y-6 text-left">
					<div className="p-4 rounded-lg bg-primary-50 dark:bg-primary-900/20 border border-primary-100 dark:border-primary-900/40">
						<p className="text-sm font-semibold text-primary-900 dark:text-primary-200">
							Import {importableCount} student record{importableCount === 1 ? "" : "s"} into:
						</p>
						<p className="mt-2 text-lg font-black uppercase tracking-tight text-primary-900 dark:text-primary-100">
							{targetTerm ? formatTerm(targetTerm) : "No semester selected"}
						</p>
					</div>
					<p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
						This is the semester students will be enrolled in. To change it, cancel and select a different semester before importing.
					</p>
					<div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
						<Button color="gray" onClick={() => setShowImportConfirm(false)}>
							Cancel
						</Button>
						<Button
							className="bg-primary-900 hover:bg-black"
							disabled={!targetTerm || importableCount === 0}
							onClick={() => {
								setShowImportConfirm(false);
								void executeImport();
							}}
						>
							Confirm &amp; Import
						</Button>
					</div>
				</div>
			</CustomModal>

			<GoogleSheetsModal
				open={showSheetsModal}
				onClose={() => setShowSheetsModal(false)}
				onRowsFetched={handleSheetsRowsFetched}
			/>

			{/* Delete Import History Confirmation Modal */}
			<CustomModal
				show={!!historyToDelete}
				onClose={closeDeleteModal}
				title={deleteStep === 1 ? "Delete Import Record?" : "Final Confirmation"}
				subtitle={deleteStep === 1 ? "Step 1 of 2: Confirm Intent" : "Step 2 of 2: Type to Verify"}
				icon={Trash2}
				iconColor="text-red-600 dark:text-red-400"
				maxWidth="max-w-md"
			>
				{historyToDelete && (
					<div className="space-y-6 text-left">
						{deleteStep === 1 ? (
							<>
								<div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/50">
									<p className="text-sm font-semibold text-red-900 dark:text-red-200">
										Are you sure you want to remove this import history record?
									</p>
									<div className="mt-3 space-y-1.5 text-xs text-red-800/90 dark:text-red-300">
										<p><span className="font-bold">Source File:</span> {historyToDelete.fileName}</p>
										<p><span className="font-bold">Academic Term:</span> {historyToDelete.term}</p>
										<p><span className="font-bold">Import Date:</span> {new Date(historyToDelete.date).toLocaleDateString()}</p>
										<p><span className="font-bold">Imported / Updated:</span> {historyToDelete.importedCount} / {historyToDelete.updatedCount || 0}</p>
									</div>
								</div>
								<p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
									This will delete the import history entry from the audit records and remove any corresponding unlinked batch snapshots.
								</p>
								<div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
									<Button color="gray" onClick={closeDeleteModal}>
										Cancel
									</Button>
									<Button
										color="failure"
										onClick={handleDeleteConfirm}
										className="font-bold"
									>
										Confirm
									</Button>
								</div>
							</>
						) : (
							<>
								<div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
									<p className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider mb-2">
										Permanent Action Required
									</p>
									<p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
										To prevent accidental deletion of <span className="font-bold font-mono">"{historyToDelete.fileName}"</span>, please type <span className="font-black text-red-600 dark:text-red-400 uppercase font-mono">DELETE</span> below to proceed.
									</p>
								</div>
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-2">
										Verification Input
									</label>
									<input
										type="text"
										value={deleteConfirmationText}
										onChange={(e) => setDeleteConfirmationText(e.target.value)}
										placeholder='Type "DELETE" here'
										autoFocus
										className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm font-bold text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500 uppercase tracking-widest"
									/>
								</div>
								<div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
									<Button color="gray" onClick={closeDeleteModal} disabled={isDeletingHistory}>
										Cancel
									</Button>
									<Button
										color="failure"
										disabled={deleteConfirmationText.trim() !== "DELETE" || isDeletingHistory}
										onClick={handleDeleteConfirm}
										className="font-bold"
									>
										{isDeletingHistory ? "Deleting..." : "Permanently Delete"}
									</Button>
								</div>
							</>
						)}
					</div>
				)}
			</CustomModal>
		</div>
	);
};

export default DataIntegration;
