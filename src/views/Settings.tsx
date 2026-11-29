import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, Button, Label, TextInput } from 'flowbite-react';
import { 
  Lock, 
  Bell, 
  Download, 
  Sun, 
  Moon, 
  Monitor, 
  ShieldCheck, 
  Smartphone,
  Eye,
  EyeOff,
  FileText,
  ChevronRight,
  CalendarDays,
  Building2,
  ClipboardList,
  Users,
  ArrowRight,
  Trash2,
  AlertTriangle,
  Edit3,
  GraduationCap,
  Layers,
  ArrowUp,
  ArrowDown,
  Upload,
  FileSpreadsheet,
  Plus
} from 'lucide-react';
import { useTheme, type Theme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, type AcademicTermRecord } from '../services/api';
import { invalidateAcademicConfig } from '../hooks/useAcademicConfig';
import CustomModal from '../components/shared/CustomModal';
import CspViolationsPanel from '../components/admin/CspViolationsPanel';
import { pushNotifications } from '../services/pushNotification.service';


type YearLevelRow = { id: string; name: string; order: number; isActive: boolean };

const sortYearLevels = (list: YearLevelRow[]) =>
  [...list].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

const Settings: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  
  const isAdmin = user?.role === 'Admin' || user?.role === 'SuperAdmin';
  const isOrg = user?.role === 'Organization';
  const isImportAdmin = user?.role === 'Admin';
  
  // Tab State
  const [activeTab, setActiveTab] = useState<string>(() =>
    isAdmin ? 'system' : isOrg ? 'organization' : 'appearance'
  );

  // Form States
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const notifsStorageKey = user ? `osas_notifs_${user.id}` : 'osas_notifs';
  const [notifs, setNotifs] = useState(() => {
    try {
      const saved = localStorage.getItem(notifsStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return {
      email: true,
      browser: false,
      security: true,
      updates: false,
    };
  });

  const handleToggleNotif = async (key: string) => {
    if (key === 'browser' && !notifs.browser) {
      if (!pushNotifications.supported) {
        toast.error('Not Supported', 'Push notifications are not supported on this browser/device.');
        return;
      }
      try {
        const permission = await pushNotifications.requestPermission();
        if (permission !== 'granted') {
          toast.warning('Permission Denied', 'Please allow notifications in your browser/system settings to receive push alerts.');
          return;
        }
        await pushNotifications.send('OSAS Alerts Enabled', {
          body: 'You will now receive notifications for clearance updates and urgent reviews.',
        });
      } catch (err) {
        toast.error('Notification Error', err instanceof Error ? err.message : 'Could not enable push notifications.');
        return;
      }
    }

    setNotifs((prev: typeof notifs) => {
      const updated = { ...prev, [key]: !prev[key as keyof typeof prev] };
      try {
        localStorage.setItem(notifsStorageKey, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
    toast.success('Preferences Updated', 'Notification preferences saved.');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (!currentPasswordInput || !newPasswordInput) {
      setPasswordError('Please fill in both current and new password.');
      return;
    }

    if (newPasswordInput.length < 6) {
      setPasswordError('New password must be at least 6 characters long.');
      return;
    }

    if (newPasswordInput !== confirmPasswordInput) {
      setPasswordError('New password and confirm password do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      await api.auth.changePassword(currentPasswordInput, newPasswordInput);
      setCurrentPasswordInput('');
      setNewPasswordInput('');
      setConfirmPasswordInput('');
      toast.success('Password Updated', 'Your password has been changed successfully.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to update password');
    } finally {
      setSavingPassword(false);
    }
  };

  // Academic Term State (Admin / System Management)
  const [terms, setTerms] = useState<AcademicTermRecord[]>([]);
  const [selectedTermId, setSelectedTermId] = useState<string | null>(null);
  const [termsLoading, setTermsLoading] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [termsMessage, setTermsMessage] = useState<string | null>(null);
  const [activating, setActivating] = useState(false);

  // Term create/edit form
  const [editTerm, setEditTerm] = useState<{
    id: string | null;
    academicYear: string;
    term: string;
    startDate: string;
    endDate: string;
  }>({ id: null, academicYear: '', term: '', startDate: '', endDate: '' });
  const [savingTerm, setSavingTerm] = useState(false);

  // Generate full year
  const [generateYear, setGenerateYear] = useState('');
  const [generatingYear, setGeneratingYear] = useState(false);

  // Term Action Confirmation Modal (UPDATE / DELETE)
  const [termConfirmModal, setTermConfirmModal] = useState<{
    show: boolean;
    action: 'UPDATE' | 'DELETE' | null;
    term: AcademicTermRecord | null;
    confirmInput: string;
    loading: boolean;
  }>({
    show: false,
    action: null,
    term: null,
    confirmInput: '',
    loading: false,
  });

  const activeTerm = terms.find((t) => t.isActive) ?? null;

  // Student import template state. This is separate from `selectedTermId` so
  // preparing an upload never changes the globally active term.
  const [importTermId, setImportTermId] = useState<string | null>(null);
  const [templateDownloading, setTemplateDownloading] = useState(false);
  const [showAddSemester, setShowAddSemester] = useState(false);
  const [semesterForm, setSemesterForm] = useState({
    academicYear: '',
    term: 'FIRST_SEMESTER',
  });
  const [creatingSemester, setCreatingSemester] = useState(false);
  const templateInputRef = useRef<HTMLInputElement>(null);

  // Derive the selection instead of syncing it in an effect: an explicit pick
  // wins, otherwise fall back to the active term (or the first available one).
  const effectiveImportTermId =
    importTermId && terms.some((term) => term.id === importTermId)
      ? importTermId
      : activeTerm?.id ?? terms[0]?.id ?? null;

  const handleDownloadImportTemplate = async () => {
    setTemplateDownloading(true);
    try {
      await api.dataIntegration.downloadTemplate();
      toast.success('Template Downloaded', 'student-import-template.xlsx');
    } catch (err) {
      toast.error('Download Failed', err instanceof Error ? err.message : 'Could not download the template');
    } finally {
      setTemplateDownloading(false);
    }
  };

  const handleCreateImportSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    const academicYear = semesterForm.academicYear.trim();
    if (!/^\d{4}-\d{4}$/.test(academicYear)) {
      toast.error('Invalid Academic Year', 'Use the format YYYY-YYYY, e.g. 2026-2027.');
      return;
    }

    setCreatingSemester(true);
    try {
      const created = await api.terms.create({ academicYear, term: semesterForm.term });
      const list = await api.terms.getAll();
      setTerms(list);
      setImportTermId(created.id);
      setShowAddSemester(false);
      setSemesterForm({ academicYear: '', term: 'FIRST_SEMESTER' });
      toast.success('Semester Created', `${created.academicYear} — ${termLabel(created.term)}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not create the semester';
      if (/already exists/i.test(message)) {
        try {
          const list = await api.terms.getAll();
          setTerms(list);
          const existing = list.find(
            (term) => term.academicYear === academicYear && term.term === semesterForm.term
          );
          if (existing) {
            setImportTermId(existing.id);
            setShowAddSemester(false);
            setSemesterForm({ academicYear: '', term: 'FIRST_SEMESTER' });
            toast.info('Semester Already Exists', 'Selected the existing semester for this import.');
            return;
          }
        } catch {
          // Fall through to the original error toast.
        }
      }
      toast.error('Create Failed', message);
    } finally {
      setCreatingSemester(false);
    }
  };

  const handleImportFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.(xlsx|csv)$/i.test(file.name)) {
      toast.error('Unsupported File', 'Upload the generated .xlsx template or a .csv file.');
      return;
    }
    if (!effectiveImportTermId) {
      toast.error('Select a Semester', 'Choose a target semester before uploading students.');
      return;
    }
    navigate('/admin/data-integration', {
      state: { file, termId: effectiveImportTermId, autoValidate: true },
    });
  };

  // Academic Programs State (Admin / System Management)
  const [programs, setPrograms] = useState<Array<{ id: string; code: string; name: string; isActive: boolean }>>([]);
  const [programsLoading, setProgramsLoading] = useState(false);
  const [programForm, setProgramForm] = useState<{ code: string; name: string }>({ code: '', name: '' });
  const [editingProgramId, setEditingProgramId] = useState<string | null>(null);
  const [savingProgram, setSavingProgram] = useState(false);

  const fetchPrograms = async () => {
    setProgramsLoading(true);
    try {
      const list = await api.settings.getPrograms();
      setPrograms(list);
    } catch (err) {
      console.warn('Could not load programs:', err);
    } finally {
      setProgramsLoading(false);
    }
  };

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = programForm.code.trim().toUpperCase();
    const name = programForm.name.trim();
    if (!code || !name) {
      toast.error('Missing Fields', 'Both program code and name are required.');
      return;
    }
    setSavingProgram(true);
    try {
      if (editingProgramId) {
        await api.settings.updateProgram(editingProgramId, { code, name });
        toast.success('Program Updated', `${code} — ${name}`);
      } else {
        await api.settings.createProgram({ code, name });
        toast.success('Program Added', `${code} — ${name}`);
      }
      setProgramForm({ code: '', name: '' });
      setEditingProgramId(null);
      await fetchPrograms();
      invalidateAcademicConfig();
    } catch (err) {
      toast.error('Save Failed', err instanceof Error ? err.message : 'Could not save program');
    } finally {
      setSavingProgram(false);
    }
  };

  const handleToggleProgramActive = async (prog: { id: string; code: string; isActive: boolean }) => {
    try {
      await api.settings.updateProgram(prog.id, { isActive: !prog.isActive });
      toast.success('Program Updated', `${prog.code} marked ${!prog.isActive ? 'active' : 'inactive'}`);
      await fetchPrograms();
      invalidateAcademicConfig();
    } catch (err) {
      toast.error('Update Failed', err instanceof Error ? err.message : 'Could not update program');
    }
  };

  const handleDeleteProgram = async (prog: { id: string; code: string; name: string }) => {
    if (!window.confirm(`Delete program "${prog.code} — ${prog.name}"?`)) return;
    try {
      await api.settings.deleteProgram(prog.id);
      toast.success('Program Deleted', prog.code);
      if (editingProgramId === prog.id) {
        setEditingProgramId(null);
        setProgramForm({ code: '', name: '' });
      }
      await fetchPrograms();
      invalidateAcademicConfig();
    } catch (err) {
      toast.error('Delete Failed', err instanceof Error ? err.message : 'Could not delete program');
    }
  };

  // Sections & Academic Years State (Admin / System Management)
  const [sections, setSections] = useState<Array<{ id: string; name: string; isActive: boolean }>>([]);
  const [sectionsLoading, setSectionsLoading] = useState(false);
  const [sectionName, setSectionName] = useState('');
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [savingSection, setSavingSection] = useState(false);

  const [academicYears, setAcademicYears] = useState<Array<{ id: string; year: string; isActive: boolean }>>([]);
  const [academicYearsLoading, setAcademicYearsLoading] = useState(false);
  const [academicYearValue, setAcademicYearValue] = useState('');
  const [editingAcademicYearId, setEditingAcademicYearId] = useState<string | null>(null);
  const [savingAcademicYear, setSavingAcademicYear] = useState(false);

  const [yearLevels, setYearLevels] = useState<YearLevelRow[]>([]);
  const [yearLevelsLoading, setYearLevelsLoading] = useState(false);
  const [yearLevelName, setYearLevelName] = useState('');
  const [editingYearLevelId, setEditingYearLevelId] = useState<string | null>(null);
  const [savingYearLevel, setSavingYearLevel] = useState(false);

  const fetchSections = async () => {
    setSectionsLoading(true);
    try {
      setSections(await api.settings.getSections());
    } catch (err) {
      console.warn('Could not load sections:', err);
    } finally {
      setSectionsLoading(false);
    }
  };

  const fetchAcademicYears = async () => {
    setAcademicYearsLoading(true);
    try {
      setAcademicYears(await api.settings.getAcademicYears());
    } catch (err) {
      console.warn('Could not load academic years:', err);
    } finally {
      setAcademicYearsLoading(false);
    }
  };

  const fetchYearLevels = async () => {
    setYearLevelsLoading(true);
    try {
      setYearLevels(sortYearLevels(await api.settings.getYearLevels()));
    } catch (err) {
      console.warn('Could not load year levels:', err);
    } finally {
      setYearLevelsLoading(false);
    }
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = sectionName.trim().toUpperCase();
    if (!name) {
      toast.error('Missing Field', 'A section name is required.');
      return;
    }
    setSavingSection(true);
    try {
      if (editingSectionId) {
        await api.settings.updateSection(editingSectionId, { name });
        toast.success('Section Updated', name);
      } else {
        await api.settings.createSection({ name });
        toast.success('Section Added', name);
      }
      setSectionName('');
      setEditingSectionId(null);
      await fetchSections();
      invalidateAcademicConfig();
    } catch (err) {
      toast.error('Save Failed', err instanceof Error ? err.message : 'Could not save section');
    } finally {
      setSavingSection(false);
    }
  };

  const handleToggleSectionActive = async (section: { id: string; name: string; isActive: boolean }) => {
    try {
      await api.settings.updateSection(section.id, { isActive: !section.isActive });
      toast.success('Section Updated', `${section.name} marked ${!section.isActive ? 'active' : 'inactive'}`);
      await fetchSections();
      invalidateAcademicConfig();
    } catch (err) {
      toast.error('Update Failed', err instanceof Error ? err.message : 'Could not update section');
    }
  };

  const handleDeleteSection = async (section: { id: string; name: string }) => {
    if (!window.confirm(`Delete section "${section.name}"?`)) return;
    try {
      await api.settings.deleteSection(section.id);
      toast.success('Section Deleted', section.name);
      if (editingSectionId === section.id) {
        setEditingSectionId(null);
        setSectionName('');
      }
      await fetchSections();
      invalidateAcademicConfig();
    } catch (err) {
      toast.error('Delete Failed', err instanceof Error ? err.message : 'Could not delete section');
    }
  };

  const handleSaveAcademicYear = async (e: React.FormEvent) => {
    e.preventDefault();
    const year = academicYearValue.trim();
    if (!/^\d{4}-\d{4}$/.test(year)) {
      toast.error('Invalid Format', 'Academic year must look like 2026-2027.');
      return;
    }
    setSavingAcademicYear(true);
    try {
      if (editingAcademicYearId) {
        await api.settings.updateAcademicYear(editingAcademicYearId, { year });
        toast.success('Academic Year Updated', year);
      } else {
        await api.settings.createAcademicYear({ year });
        toast.success('Academic Year Added', year);
      }
      setAcademicYearValue('');
      setEditingAcademicYearId(null);
      await fetchAcademicYears();
    } catch (err) {
      toast.error('Save Failed', err instanceof Error ? err.message : 'Could not save academic year');
    } finally {
      setSavingAcademicYear(false);
    }
  };

  const handleToggleAcademicYearActive = async (entry: { id: string; year: string; isActive: boolean }) => {
    try {
      await api.settings.updateAcademicYear(entry.id, { isActive: !entry.isActive });
      toast.success('Academic Year Updated', `${entry.year} marked ${!entry.isActive ? 'active' : 'inactive'}`);
      await fetchAcademicYears();
    } catch (err) {
      toast.error('Update Failed', err instanceof Error ? err.message : 'Could not update academic year');
    }
  };

  const handleDeleteAcademicYear = async (entry: { id: string; year: string }) => {
    if (!window.confirm(`Delete academic year "${entry.year}"?`)) return;
    try {
      await api.settings.deleteAcademicYear(entry.id);
      toast.success('Academic Year Deleted', entry.year);
      if (editingAcademicYearId === entry.id) {
        setEditingAcademicYearId(null);
        setAcademicYearValue('');
      }
      await fetchAcademicYears();
    } catch (err) {
      toast.error('Delete Failed', err instanceof Error ? err.message : 'Could not delete academic year');
    }
  };

  const handleSaveYearLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = yearLevelName.trim();
    if (!name) {
      toast.error('Missing Field', 'A year level name is required.');
      return;
    }
    setSavingYearLevel(true);
    try {
      if (editingYearLevelId) {
        await api.settings.updateYearLevel(editingYearLevelId, { name });
        toast.success('Year Level Updated', name);
      } else {
        await api.settings.createYearLevel({ name });
        toast.success('Year Level Added', name);
      }
      setYearLevelName('');
      setEditingYearLevelId(null);
      await fetchYearLevels();
      invalidateAcademicConfig();
    } catch (err) {
      toast.error('Save Failed', err instanceof Error ? err.message : 'Could not save year level');
    } finally {
      setSavingYearLevel(false);
    }
  };

  const handleToggleYearLevelActive = async (level: YearLevelRow) => {
    try {
      await api.settings.updateYearLevel(level.id, { isActive: !level.isActive });
      toast.success('Year Level Updated', `${level.name} marked ${!level.isActive ? 'active' : 'inactive'}`);
      await fetchYearLevels();
      invalidateAcademicConfig();
    } catch (err) {
      toast.error('Update Failed', err instanceof Error ? err.message : 'Could not update year level');
    }
  };

  const handleMoveYearLevel = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= yearLevels.length) return;
    const reordered = [...yearLevels];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    try {
      await Promise.all(
        reordered.map((level, position) =>
          level.order === position + 1
            ? Promise.resolve()
            : api.settings.updateYearLevel(level.id, { order: position + 1 })
        )
      );
      setYearLevels(reordered.map((level, position) => ({ ...level, order: position + 1 })));
      invalidateAcademicConfig();
    } catch (err) {
      toast.error('Reorder Failed', err instanceof Error ? err.message : 'Could not reorder year levels');
      await fetchYearLevels();
    }
  };

  const handleDeleteYearLevel = async (level: YearLevelRow) => {
    if (!window.confirm(`Delete year level "${level.name}"?`)) return;
    try {
      await api.settings.deleteYearLevel(level.id);
      toast.success('Year Level Deleted', level.name);
      if (editingYearLevelId === level.id) {
        setEditingYearLevelId(null);
        setYearLevelName('');
      }
      await fetchYearLevels();
      invalidateAcademicConfig();
    } catch (err) {
      toast.error('Delete Failed', err instanceof Error ? err.message : 'Could not delete year level');
    }
  };

  useEffect(() => {
    if (!isAdmin || activeTab !== 'system') return;
    const load = async () => {
      setTermsLoading(true);
      setTermsError(null);
      try {
        const [termList, programList, sectionList, yearList, levelList] = await Promise.all([
          api.terms.getAll(),
          api.settings.getPrograms(),
          api.settings.getSections(),
          api.settings.getAcademicYears(),
          api.settings.getYearLevels(),
        ]);
        setTerms(termList);
        setPrograms(programList);
        setSections(sectionList);
        setAcademicYears(yearList);
        setYearLevels(sortYearLevels(levelList));
        const current = termList.find((t) => t.isActive);
        setSelectedTermId(current ? current.id : (termList[0]?.id ?? null));
      } catch (err) {
        setTermsError(err instanceof Error ? err.message : 'Could not load platform settings');
      } finally {
        setTermsLoading(false);
      }
    };
    load();
  }, [isAdmin, activeTab]);

  const refreshTerms = async () => {
    try {
      const list = await api.terms.getAll();
      setTerms(list);
      const current = list.find((t) => t.isActive);
      setSelectedTermId(current ? current.id : (list[0]?.id ?? null));
    } catch (err) {
      setTermsError(err instanceof Error ? err.message : 'Could not load academic terms');
    }
  };

  const handleUpdateGlobalTerm = async () => {
    const term = terms.find((t) => t.id === selectedTermId);
    if (!term) return;
    const confirmed = window.confirm(
      `Activate ${term.academicYear} ${term.term.replaceAll('_', ' ').toLowerCase()} as the global term? Clearance progress thresholds will reset for all students.`
    );
    if (!confirmed) return;
    setActivating(true);
    setTermsError(null);
    setTermsMessage(null);
    try {
      const updated = await api.terms.activate(term.id);
      await refreshTerms();
      setTermsMessage(`Active term updated to ${updated.academicYear} ${updated.term.replaceAll('_', ' ').toLowerCase()}`);
      toast.success('Active Term Updated', `${updated.academicYear} ${updated.term.replaceAll('_', ' ').toLowerCase()}`);
    } catch (err) {
      setTermsError(err instanceof Error ? err.message : 'Could not update the global term');
    } finally {
      setActivating(false);
    }
  };

  const formatTermLabel = (term: { academicYear: string; term: string }): string =>
    `${term.academicYear} — ${term.term.replaceAll('_', ' ').toLowerCase()}`;

  const termLabel = (t: string): string => t.replaceAll('_', ' ').toLowerCase();

  const MONTH_OPTIONS = [
    { value: '01', label: 'January' },
    { value: '02', label: 'February' },
    { value: '03', label: 'March' },
    { value: '04', label: 'April' },
    { value: '05', label: 'May' },
    { value: '06', label: 'June' },
    { value: '07', label: 'July' },
    { value: '08', label: 'August' },
    { value: '09', label: 'September' },
    { value: '10', label: 'October' },
    { value: '11', label: 'November' },
    { value: '12', label: 'December' },
  ];

  const startEditingTerm = (term: AcademicTermRecord) => {
    const startStr = term.startDate ? new Date(term.startDate).toISOString() : '';
    const endStr = term.endDate ? new Date(term.endDate).toISOString() : '';
    setEditTerm({
      id: term.id,
      academicYear: term.academicYear,
      term: term.term,
      startDate: startStr ? startStr.slice(5, 7) : '',
      endDate: endStr ? endStr.slice(5, 7) : '',
    });
  };

  const resetTermForm = () => {
    setEditTerm({ id: null, academicYear: '', term: '', startDate: '', endDate: '' });
  };

  const handleSaveTerm = async () => {
    if (!editTerm.academicYear || !editTerm.term) {
      setTermsError('Academic year and semester are required.');
      return;
    }

    if (editTerm.id) {
      const termToUpdate = terms.find((t) => t.id === editTerm.id);
      if (termToUpdate) {
        setTermConfirmModal({
          show: true,
          action: 'UPDATE',
          term: termToUpdate,
          confirmInput: '',
          loading: false,
        });
        return;
      }
    }

    await executeSaveTerm();
  };

  const executeSaveTerm = async () => {
    const [startYearStr, endYearStr] = editTerm.academicYear.split('-').map((s) => s.trim());
    const startYearNum = parseInt(startYearStr || '', 10) || new Date().getFullYear();
    const endYearNum = parseInt(endYearStr || '', 10) || (startYearNum + 1);

    let startDate: Date | undefined;
    let endDate: Date | undefined;

    if (editTerm.startDate) {
      const monthNum = parseInt(editTerm.startDate, 10);
      const yearForStart = monthNum >= 8 ? startYearNum : endYearNum;
      startDate = new Date(Date.UTC(yearForStart, monthNum - 1, 1));
    }

    if (editTerm.endDate) {
      const monthNum = parseInt(editTerm.endDate, 10);
      const yearForEnd = monthNum >= 8 ? startYearNum : endYearNum;
      const lastDay = new Date(Date.UTC(yearForEnd, monthNum, 0)).getUTCDate();
      endDate = new Date(Date.UTC(yearForEnd, monthNum - 1, lastDay, 23, 59, 59));
    }

    setSavingTerm(true);
    setTermsError(null);
    setTermsMessage(null);
    try {
      if (editTerm.id) {
        const updated = await api.terms.update(editTerm.id, {
          academicYear: editTerm.academicYear,
          term: editTerm.term,
          startDate,
          endDate,
        });
        setTermsMessage(`Term updated: ${updated.academicYear} ${termLabel(updated.term)}`);
        toast.success('Term Updated', `${updated.academicYear} ${termLabel(updated.term)}`);
      } else {
        const created = await api.terms.create({
          academicYear: editTerm.academicYear,
          term: editTerm.term,
          startDate,
          endDate,
        });
        setTermsMessage(`Term added: ${created.academicYear} ${termLabel(created.term)}`);
        toast.success('Term Added', `${created.academicYear} ${termLabel(created.term)}`);
      }
      resetTermForm();
      await refreshTerms();
    } catch (err) {
      setTermsError(err instanceof Error ? err.message : 'Failed to save academic term');
    } finally {
      setSavingTerm(false);
    }
  };

  const handleDeleteTermPrompt = (term: AcademicTermRecord) => {
    if (term.isActive) {
      setTermsError('Cannot delete the currently active term. Activate a different term first.');
      return;
    }
    setTermConfirmModal({
      show: true,
      action: 'DELETE',
      term,
      confirmInput: '',
      loading: false,
    });
  };

  const handleConfirmTermAction = async () => {
    if (!termConfirmModal.action || !termConfirmModal.term) return;

    if (termConfirmModal.action === 'UPDATE') {
      if (termConfirmModal.confirmInput.trim().toUpperCase() !== 'UPDATE') {
        return;
      }
      setTermConfirmModal((prev) => ({ ...prev, loading: true }));
      setTermConfirmModal({ show: false, action: null, term: null, confirmInput: '', loading: false });
      await executeSaveTerm();
    } else if (termConfirmModal.action === 'DELETE') {
      if (termConfirmModal.confirmInput.trim().toUpperCase() !== 'DELETE') {
        return;
      }
      setTermConfirmModal((prev) => ({ ...prev, loading: true }));
      try {
        await api.terms.delete(termConfirmModal.term.id);
        toast.success('Term Deleted', `${termConfirmModal.term.academicYear} ${termLabel(termConfirmModal.term.term)}`);
        setTermsMessage(`Deleted term ${termConfirmModal.term.academicYear} ${termLabel(termConfirmModal.term.term)}`);
        if (editTerm.id === termConfirmModal.term.id) {
          resetTermForm();
        }
        await refreshTerms();
      } catch (err) {
        setTermsError(err instanceof Error ? err.message : 'Failed to delete academic term');
      } finally {
        setTermConfirmModal({ show: false, action: null, term: null, confirmInput: '', loading: false });
      }
    }
  };

  const handleGenerateYear = async () => {
    if (!/^\d{4}-\d{4}$/.test(generateYear)) {
      setTermsError('Academic year must be formatted like 2026-2027');
      return;
    }
    setGeneratingYear(true);
    setTermsError(null);
    setTermsMessage(null);
    try {
      const res = await api.terms.generateYear(generateYear);
      setTermsMessage(`Generated ${res.created} term(s) for ${generateYear}`);
      toast.success('Year Generated', `${res.created} term(s) created for ${generateYear}`);
      setGenerateYear('');
      await refreshTerms();
    } catch (err) {
      setTermsError(err instanceof Error ? err.message : 'Failed to generate academic year');
    } finally {
      setGeneratingYear(false);
    }
  };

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

  const labelClass = "text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 ml-1";
  const inputClass = "[&>div>input]:rounded-lg [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500";

  const menuItems = [
    { id: 'appearance', label: 'Appearance', icon: Sun },
    { id: 'security', label: 'Security', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'privacy', label: 'Privacy & Data', icon: ShieldCheck },
  ];

  // Add Organization-only menu item
  if (isOrg) {
    menuItems.unshift({
      id: 'organization',
      label: 'Organization',
      icon: Building2,
    });
  }

  // Add Admin-only menu items
  if (isAdmin) {
    menuItems.push(
      {
        id: 'system',
        label: 'System Management',
        icon: Monitor,
      }
    );
  }

  const renderContent = () => {
    switch (activeTab) {

      case 'organization':
        return <OrgSettingsTab />;

      case 'system':
        return (
          <div className="space-y-8 animate-in slide-in-from-right-4 duration-500 text-left">
            <div className="space-y-1">
              <h3 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">System Management</h3>
              <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Global platform configuration and academic term control</p>
            </div>

            <datalist id="academic-year-options">
              {academicYears.filter((entry) => entry.isActive).map((entry) => (
                <option key={entry.id} value={entry.year} />
              ))}
            </datalist>

            {isImportAdmin && (
              <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
                <div className="flex items-center gap-3 mb-8">
                  <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                    <FileSpreadsheet size={24} />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Student Data Template &amp; Import</h2>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">
                      Download the roster template, then upload it into the semester you choose.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <Label className={labelClass}>Target Semester</Label>
                    <select
                      value={effectiveImportTermId ?? ''}
                      disabled={termsLoading || terms.length === 0}
                      onChange={(e) => setImportTermId(e.target.value)}
                      className="w-full rounded-lg border-none bg-gray-50/50 p-4 text-sm font-bold dark:bg-gray-800/50 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {terms.length === 0 ? (
                        <option value="">
                          {termsLoading ? 'Loading semesters...' : 'No semesters available'}
                        </option>
                      ) : (
                        terms.map((term) => (
                          <option key={term.id} value={term.id}>
                            {formatTermLabel(term)}{term.isActive ? '  (Active)' : ''}
                          </option>
                        ))
                      )}
                    </select>

                    <button
                      type="button"
                      onClick={() => setShowAddSemester((open) => !open)}
                      className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 hover:underline"
                    >
                      <Plus size={14} />
                      {showAddSemester ? 'Hide semester form' : 'Add semester'}
                    </button>

                    {termsError && (
                      <p className="text-xs font-bold text-red-600 dark:text-red-400">{termsError}</p>
                    )}
                    {!termsLoading && terms.length === 0 && !termsError && (
                      <p className="text-xs font-bold text-amber-600 dark:text-amber-400">
                        Create a semester before importing students.
                      </p>
                    )}

                    {showAddSemester && (
                      <form
                        onSubmit={handleCreateImportSemester}
                        className="space-y-4 rounded-xl border border-gray-100 dark:border-gray-800 p-4"
                      >
                        <div className="space-y-2">
                          <Label className={labelClass}>Academic Year</Label>
                          <input
                            type="text"
                            list="academic-year-options"
                            placeholder="e.g. 2026-2027"
                            value={semesterForm.academicYear}
                            onChange={(e) => setSemesterForm({ ...semesterForm, academicYear: e.target.value })}
                            className="w-full rounded-lg border-gray-100 bg-gray-50/50 p-3 text-sm font-bold dark:border-gray-700 dark:bg-gray-800/50 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className={labelClass}>Semester</Label>
                          <select
                            value={semesterForm.term}
                            onChange={(e) => setSemesterForm({ ...semesterForm, term: e.target.value })}
                            className="w-full rounded-lg border-none bg-gray-50/50 p-3 text-sm font-bold dark:bg-gray-800/50 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10"
                          >
                            <option value="FIRST_SEMESTER">First Semester</option>
                            <option value="SECOND_SEMESTER">Second Semester</option>
                            <option value="SUMMER">Summer</option>
                          </select>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="submit"
                            size="sm"
                            disabled={creatingSemester}
                            className="bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest"
                          >
                            {creatingSemester ? 'Creating...' : 'Create Semester'}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            color="light"
                            onClick={() => setShowAddSemester(false)}
                            className="rounded-lg uppercase text-[10px] font-black tracking-widest"
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>

                  <div className="space-y-3">
                    <Label className={labelClass}>Template &amp; Upload</Label>
                    <Button
                      type="button"
                      color="light"
                      onClick={handleDownloadImportTemplate}
                      disabled={templateDownloading}
                      className="w-full rounded-lg uppercase text-[10px] font-black tracking-widest"
                    >
                      <Download size={16} className="mr-2" />
                      {templateDownloading ? 'Preparing...' : 'Download Excel Template'}
                    </Button>

                    <Button
                      type="button"
                      onClick={() => templateInputRef.current?.click()}
                      disabled={termsLoading || !effectiveImportTermId}
                      className="w-full bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest"
                    >
                      <Upload size={16} className="mr-2" />
                      Upload Filled Template
                    </Button>
                    <input
                      ref={templateInputRef}
                      type="file"
                      accept=".xlsx,.csv"
                      className="hidden"
                      onChange={handleImportFileSelected}
                    />
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 leading-relaxed">
                      Upload opens Data Integration with this semester preselected. Review the rows and confirm the target semester before importing.
                    </p>
                  </div>
                </div>
              </Card>
            )}

            <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
              <div className="flex items-center gap-3 mb-10">
                <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                  <CalendarDays size={24} />
                </div>
                <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Active Academic Term</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                <div className="space-y-8">
                  <div className="space-y-3">
                    <Label className={labelClass}>Academic Period</Label>
                    <select
                      value={selectedTermId ?? ''}
                      disabled={termsLoading || terms.length === 0}
                      onChange={(e) => setSelectedTermId(e.target.value)}
                      className="w-full rounded-lg border-none bg-gray-50/50 p-4 text-sm font-bold dark:bg-gray-800/50 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {terms.length === 0 ? (
                        <option value="">{termsLoading ? 'Loading terms...' : 'No terms available'}</option>
                      ) : (
                        terms.map((t) => (
                          <option key={t.id} value={t.id}>
                            {formatTermLabel(t)}{t.isActive ? '  (Active)' : ''}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                <div className="space-y-8">
                  <div className="space-y-3">
                    <Label className={labelClass}>Currently Active</Label>
                    {termsLoading ? (
                      <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Loading…</p>
                    ) : activeTerm ? (
                      <p className="p-4 rounded-lg bg-green-50 dark:bg-green-900/10 text-sm font-black text-green-700 dark:text-green-400 uppercase tracking-tight">
                        {formatTermLabel(activeTerm)}
                      </p>
                    ) : (
                      <p className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800 text-sm font-bold text-gray-400 uppercase tracking-widest">
                        No active term configured
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {termsError || termsMessage ? (
                <div className="mt-8">
                  {termsError ? (
                    <p className="text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-wider">{termsError}</p>
                  ) : null}
                  {termsMessage ? (
                    <p className="text-xs font-bold text-green-600 dark:text-green-400 uppercase tracking-wider">{termsMessage}</p>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-12 pt-8 border-t border-gray-100 dark:border-gray-800">
                <div className="flex flex-col sm:flex-row gap-6 sm:items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-2.5 w-2.5 rounded-full bg-green-500 animate-pulse shadow-lg shadow-green-500/20" />
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">System is live with current configuration</p>
                  </div>
                  <Button
                    className="bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest h-14 px-12 shadow-xl shadow-primary-900/20 transition-all active:scale-95"
                    onClick={handleUpdateGlobalTerm}
                    disabled={activating || !selectedTermId}
                  >
                    {activating ? 'Updating...' : 'Update Global Term'}
                  </Button>
                </div>
                <p className="mt-6 text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">
                  Auto term sync runs on server startup — the active term advances automatically when its end date passes.
                </p>
              </div>
            </Card>

            <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
              <div className="flex items-center gap-3 mb-10">
                <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                  <CalendarDays size={24} />
                </div>
                <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
                  {editTerm.id ? 'Edit Academic Term' : 'Add Academic Term'}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <Label className={labelClass}>Academic Year</Label>
                  <input
                    type="text"
                    list="academic-year-options"
                    placeholder="e.g. 2026-2027"
                    value={editTerm.academicYear}
                    onChange={(e) => setEditTerm({ ...editTerm, academicYear: e.target.value })}
                    className="w-full rounded-lg border-gray-100 bg-gray-50/50 p-4 text-sm font-bold dark:border-gray-700 dark:bg-gray-800/50 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10"
                  />
                </div>
                <div className="space-y-3">
                  <Label className={labelClass}>Semester</Label>
                  <select
                    value={editTerm.term}
                    onChange={(e) => setEditTerm({ ...editTerm, term: e.target.value })}
                    className="w-full rounded-lg border-none bg-gray-50/50 p-4 text-sm font-bold dark:bg-gray-800/50 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer"
                  >
                    <option value="">Select semester</option>
                    <option value="FIRST_SEMESTER">1st Semester</option>
                    <option value="SECOND_SEMESTER">2nd Semester</option>
                    <option value="SUMMER">Summer</option>
                  </select>
                </div>
                <div className="space-y-3">
                  <Label className={labelClass}>Start Month</Label>
                  <select
                    value={editTerm.startDate}
                    onChange={(e) => setEditTerm({ ...editTerm, startDate: e.target.value })}
                    className="w-full text-center text-center-last rounded-lg border-none bg-gray-50/50 p-4 text-sm font-bold dark:bg-gray-800/50 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer"
                  >
                    <option value="">Select start month</option>
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-3">
                  <Label className={labelClass}>End Month</Label>
                  <select
                    value={editTerm.endDate}
                    onChange={(e) => setEditTerm({ ...editTerm, endDate: e.target.value })}
                    className="w-full text-center text-center-last rounded-lg border-none bg-gray-50/50 p-4 text-sm font-bold dark:bg-gray-800/50 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer"
                  >
                    <option value="">Select end month</option>
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-8 flex flex-col sm:flex-row gap-4">
                <Button
                  className="bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest h-12 px-8 shadow-xl shadow-primary-900/20 transition-all active:scale-95"
                  onClick={handleSaveTerm}
                  disabled={savingTerm}
                >
                  {savingTerm ? 'Saving...' : editTerm.id ? 'Save Changes' : 'Add Term'}
                </Button>
                {editTerm.id ? (
                  <Button
                    color="gray"
                    className="rounded-lg uppercase text-[10px] font-black tracking-widest h-12 px-8 border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700 transition-all active:scale-95"
                    onClick={resetTermForm}
                  >
                    Cancel Edit
                  </Button>
                ) : null}
              </div>
            </Card>

            <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
              <div className="flex items-center gap-3 mb-8">
                <CalendarDays className="h-5 w-5 text-primary-900 dark:text-primary-400" />
                <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Generate Full Year</h2>
              </div>
              <div className="flex flex-col sm:flex-row gap-6 sm:items-end">
                <div className="space-y-3 flex-1">
                  <Label className={labelClass}>Academic Year</Label>
                  <input
                    type="text"
                    list="academic-year-options"
                    placeholder="e.g. 2026-2027"
                    value={generateYear}
                    onChange={(e) => setGenerateYear(e.target.value)}
                    className="w-full rounded-lg border-gray-100 bg-gray-50/50 p-4 text-sm font-bold dark:border-gray-700 dark:bg-gray-800/50 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10"
                  />
                </div>
                <Button
                  className="bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest h-12 px-8 shadow-xl shadow-primary-900/20 transition-all active:scale-95"
                  onClick={handleGenerateYear}
                  disabled={generatingYear}
                >
                  {generatingYear ? 'Generating...' : 'Generate All 3 Terms'}
                </Button>
              </div>
              <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">
                Creates 1st Semester, 2nd Semester, and Summer for the given year using the default calendar. Then edit each term's months above.
              </p>
            </Card>

            <Card className="border-none shadow-sm p-8 bg-primary-900 dark:bg-primary-950 text-left relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10 text-white pointer-events-none">
                    <ShieldCheck size={120} />
                </div>
                <div className="relative z-10 space-y-4">
                    <div className="flex items-center gap-2 text-[10px] font-black text-primary-200 uppercase tracking-[0.2em]">
                        <ShieldCheck size={14} />
                        Administrative Security
                    </div>
                    <p className="text-xs font-bold text-white leading-relaxed opacity-90 max-w-lg">
                        Updating the active academic term is a global action. This will reset clearance progress thresholds and update deadline calculations for all departments and students across the platform.
                    </p>
                </div>
            </Card>

            <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
              <div className="flex items-center gap-3 mb-8">
                <FileText className="h-5 w-5 text-gray-400" />
                <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Term Archives</h2>
              </div>
              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {termsLoading ? (
                  <p className="py-6 text-xs font-bold text-gray-400 uppercase tracking-widest">Loading…</p>
                ) : terms.length === 0 ? (
                  <p className="py-6 text-xs font-bold text-gray-400 uppercase tracking-widest">No terms yet. Add one above or generate a full year.</p>
                ) : (
                  terms.map((sem) => (
                    <div key={sem.id} className="py-6 flex items-center justify-between first:pt-0 last:pb-0 group">
                      <div>
                        <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight group-hover:text-primary-900 transition-colors">
                          {sem.academicYear} {termLabel(sem.term)}{sem.isActive ? '  ✓ Active' : ''}
                        </p>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                          {new Date(sem.startDate).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} — {new Date(sem.endDate).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="xs"
                          color="gray"
                          onClick={() => startEditingTerm(sem)}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700 transition-all"
                        >
                          Edit
                        </Button>
                        <Button
                          size="xs"
                          color="failure"
                          onClick={() => handleDeleteTermPrompt(sem)}
                          disabled={sem.isActive}
                          title={sem.isActive ? 'Cannot delete active term' : 'Delete term'}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-900/20 dark:hover:bg-red-900/40 dark:text-red-400 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <Trash2 size={12} className="mr-1" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Academic Programs Configuration */}
            <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                  <GraduationCap size={24} />
                </div>
                <div>
                  <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
                    Academic Programs
                  </h2>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
                    Configure degree programs available across student directory filters and forms
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveProgram} className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-6 pb-6 border-b border-gray-100 dark:border-gray-800 items-end">
                <div className="sm:col-span-3 space-y-1.5">
                  <Label className={labelClass}>Program Code</Label>
                  <input
                    type="text"
                    placeholder="e.g. BSIT"
                    value={programForm.code}
                    onChange={(e) => setProgramForm((prev) => ({ ...prev, code: e.target.value }))}
                    className="w-full h-11 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 px-3 text-sm font-bold uppercase text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10"
                  />
                </div>
                <div className="sm:col-span-6 space-y-1.5">
                  <Label className={labelClass}>Program Name</Label>
                  <input
                    type="text"
                    placeholder="e.g. Bachelor of Science in Information Technology"
                    value={programForm.name}
                    onChange={(e) => setProgramForm((prev) => ({ ...prev, name: e.target.value }))}
                    className="w-full h-11 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 px-3 text-sm font-semibold text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10"
                  />
                </div>
                <div className="sm:col-span-3 flex gap-2">
                  <Button
                    type="submit"
                    disabled={savingProgram}
                    className="flex-1 bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest h-11"
                  >
                    {savingProgram ? 'Saving...' : editingProgramId ? 'Update' : 'Add Program'}
                  </Button>
                  {editingProgramId && (
                    <Button
                      type="button"
                      color="gray"
                      onClick={() => {
                        setEditingProgramId(null);
                        setProgramForm({ code: '', name: '' });
                      }}
                      className="rounded-lg uppercase text-[10px] font-black tracking-widest h-11"
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>

              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {programsLoading ? (
                  <p className="py-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Loading programs…</p>
                ) : programs.length === 0 ? (
                  <p className="py-4 text-xs font-bold text-gray-400 uppercase tracking-widest">No programs configured.</p>
                ) : (
                  programs.map((prog) => (
                    <div key={prog.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-3 text-left">
                        <span className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-800 text-xs font-black uppercase tracking-wider text-gray-800 dark:text-gray-200 font-mono">
                          {prog.code}
                        </span>
                        <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                          {prog.name}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                          prog.isActive
                            ? 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400'
                            : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                        }`}>
                          {prog.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="xs"
                          color="gray"
                          onClick={() => handleToggleProgramActive(prog)}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
                        >
                          {prog.isActive ? 'Disable' : 'Enable'}
                        </Button>
                        <Button
                          size="xs"
                          color="gray"
                          onClick={() => {
                            setEditingProgramId(prog.id);
                            setProgramForm({ code: prog.code, name: prog.name });
                          }}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
                        >
                          <Edit3 size={12} className="mr-1" />
                          Edit
                        </Button>
                        <Button
                          size="xs"
                          color="failure"
                          onClick={() => handleDeleteProgram(prog)}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-900/20 dark:hover:bg-red-900/40 dark:text-red-400"
                        >
                          <Trash2 size={12} className="mr-1" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Sections Configuration */}
            <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                  <Layers size={24} />
                </div>
                <div>
                  <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
                    Sections
                  </h2>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
                    Class sections offered in student forms and roster filters
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveSection} className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-6 pb-6 border-b border-gray-100 dark:border-gray-800 items-end">
                <div className="sm:col-span-4 space-y-1.5">
                  <Label className={labelClass}>Section Name</Label>
                  <input
                    type="text"
                    placeholder="e.g. A"
                    maxLength={16}
                    value={sectionName}
                    onChange={(e) => setSectionName(e.target.value)}
                    className="w-full h-11 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 px-3 text-sm font-bold uppercase text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10"
                  />
                </div>
                <div className="sm:col-span-4 flex gap-2">
                  <Button
                    type="submit"
                    disabled={savingSection}
                    className="flex-1 bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest h-11"
                  >
                    {savingSection ? 'Saving...' : editingSectionId ? 'Update' : 'Add Section'}
                  </Button>
                  {editingSectionId && (
                    <Button
                      type="button"
                      color="gray"
                      onClick={() => {
                        setEditingSectionId(null);
                        setSectionName('');
                      }}
                      className="rounded-lg uppercase text-[10px] font-black tracking-widest h-11"
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>

              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {sectionsLoading ? (
                  <p className="py-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Loading sections…</p>
                ) : sections.length === 0 ? (
                  <p className="py-4 text-xs font-bold text-gray-400 uppercase tracking-widest">No sections configured.</p>
                ) : (
                  sections.map((section) => (
                    <div key={section.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-3 text-left">
                        <span className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-800 text-xs font-black uppercase tracking-wider text-gray-800 dark:text-gray-200 font-mono">
                          {section.name}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                          section.isActive
                            ? 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400'
                            : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                        }`}>
                          {section.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="xs"
                          color="gray"
                          onClick={() => handleToggleSectionActive(section)}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
                        >
                          {section.isActive ? 'Disable' : 'Enable'}
                        </Button>
                        <Button
                          size="xs"
                          color="gray"
                          onClick={() => {
                            setEditingSectionId(section.id);
                            setSectionName(section.name);
                          }}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
                        >
                          <Edit3 size={12} className="mr-1" />
                          Edit
                        </Button>
                        <Button
                          size="xs"
                          color="failure"
                          onClick={() => handleDeleteSection(section)}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-900/20 dark:hover:bg-red-900/40 dark:text-red-400"
                        >
                          <Trash2 size={12} className="mr-1" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Year Levels Configuration */}
            <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                  <GraduationCap size={24} />
                </div>
                <div>
                  <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
                    Year Levels
                  </h2>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
                    Year levels offered in student forms, filters, and imports, in display order
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveYearLevel} className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-6 pb-6 border-b border-gray-100 dark:border-gray-800 items-end">
                <div className="sm:col-span-4 space-y-1.5">
                  <Label className={labelClass}>Year Level Name</Label>
                  <input
                    type="text"
                    placeholder="e.g. 1st Year"
                    maxLength={32}
                    value={yearLevelName}
                    onChange={(e) => setYearLevelName(e.target.value)}
                    className="w-full h-11 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 px-3 text-sm font-bold text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10"
                  />
                </div>
                <div className="sm:col-span-4 flex gap-2">
                  <Button
                    type="submit"
                    disabled={savingYearLevel}
                    className="flex-1 bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest h-11"
                  >
                    {savingYearLevel ? 'Saving...' : editingYearLevelId ? 'Update' : 'Add Year Level'}
                  </Button>
                  {editingYearLevelId && (
                    <Button
                      type="button"
                      color="gray"
                      onClick={() => {
                        setEditingYearLevelId(null);
                        setYearLevelName('');
                      }}
                      className="rounded-lg uppercase text-[10px] font-black tracking-widest h-11"
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>

              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {yearLevelsLoading ? (
                  <p className="py-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Loading year levels…</p>
                ) : yearLevels.length === 0 ? (
                  <p className="py-4 text-xs font-bold text-gray-400 uppercase tracking-widest">No year levels configured.</p>
                ) : (
                  yearLevels.map((level, index) => (
                    <div key={level.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-3 text-left">
                        <span className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-800 text-xs font-black uppercase tracking-wider text-gray-800 dark:text-gray-200 font-mono">
                          {level.name}
                        </span>
                        <span className="text-[9px] font-black uppercase tracking-wider text-gray-400">
                          Order {index + 1}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                          level.isActive
                            ? 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400'
                            : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                        }`}>
                          {level.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="xs"
                          color="gray"
                          disabled={index === 0}
                          onClick={() => handleMoveYearLevel(index, -1)}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
                          title={`Move ${level.name} up`}
                        >
                          <ArrowUp size={12} />
                        </Button>
                        <Button
                          size="xs"
                          color="gray"
                          disabled={index === yearLevels.length - 1}
                          onClick={() => handleMoveYearLevel(index, 1)}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
                          title={`Move ${level.name} down`}
                        >
                          <ArrowDown size={12} />
                        </Button>
                        <Button
                          size="xs"
                          color="gray"
                          onClick={() => handleToggleYearLevelActive(level)}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
                        >
                          {level.isActive ? 'Disable' : 'Enable'}
                        </Button>
                        <Button
                          size="xs"
                          color="gray"
                          onClick={() => {
                            setEditingYearLevelId(level.id);
                            setYearLevelName(level.name);
                          }}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
                        >
                          <Edit3 size={12} className="mr-1" />
                          Edit
                        </Button>
                        <Button
                          size="xs"
                          color="failure"
                          onClick={() => handleDeleteYearLevel(level)}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-900/20 dark:hover:bg-red-900/40 dark:text-red-400"
                        >
                          <Trash2 size={12} className="mr-1" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Academic Years Configuration */}
            <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                  <CalendarDays size={24} />
                </div>
                <div>
                  <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
                    Academic Years
                  </h2>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
                    School years offered when creating and editing academic terms
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveAcademicYear} className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-6 pb-6 border-b border-gray-100 dark:border-gray-800 items-end">
                <div className="sm:col-span-4 space-y-1.5">
                  <Label className={labelClass}>Academic Year</Label>
                  <input
                    type="text"
                    placeholder="e.g. 2026-2027"
                    maxLength={9}
                    value={academicYearValue}
                    onChange={(e) => setAcademicYearValue(e.target.value)}
                    className="w-full h-11 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 px-3 text-sm font-bold text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10"
                  />
                </div>
                <div className="sm:col-span-4 flex gap-2">
                  <Button
                    type="submit"
                    disabled={savingAcademicYear}
                    className="flex-1 bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest h-11"
                  >
                    {savingAcademicYear ? 'Saving...' : editingAcademicYearId ? 'Update' : 'Add Year'}
                  </Button>
                  {editingAcademicYearId && (
                    <Button
                      type="button"
                      color="gray"
                      onClick={() => {
                        setEditingAcademicYearId(null);
                        setAcademicYearValue('');
                      }}
                      className="rounded-lg uppercase text-[10px] font-black tracking-widest h-11"
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>

              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {academicYearsLoading ? (
                  <p className="py-4 text-xs font-bold text-gray-400 uppercase tracking-widest">Loading academic years…</p>
                ) : academicYears.length === 0 ? (
                  <p className="py-4 text-xs font-bold text-gray-400 uppercase tracking-widest">No academic years configured.</p>
                ) : (
                  academicYears.map((entry) => (
                    <div key={entry.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-3 text-left">
                        <span className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-gray-800 text-xs font-black tracking-wider text-gray-800 dark:text-gray-200 font-mono">
                          {entry.year}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                          entry.isActive
                            ? 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400'
                            : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
                        }`}>
                          {entry.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="xs"
                          color="gray"
                          onClick={() => handleToggleAcademicYearActive(entry)}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
                        >
                          {entry.isActive ? 'Disable' : 'Enable'}
                        </Button>
                        <Button
                          size="xs"
                          color="gray"
                          onClick={() => {
                            setEditingAcademicYearId(entry.id);
                            setAcademicYearValue(entry.year);
                          }}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700"
                        >
                          <Edit3 size={12} className="mr-1" />
                          Edit
                        </Button>
                        <Button
                          size="xs"
                          color="failure"
                          onClick={() => handleDeleteAcademicYear(entry)}
                          className="rounded-lg uppercase text-[10px] font-black tracking-widest border-none bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-900/20 dark:hover:bg-red-900/40 dark:text-red-400"
                        >
                          <Trash2 size={12} className="mr-1" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Confirmation Modal for UPDATE or DELETE */}
            <CustomModal
              show={termConfirmModal.show}
              onClose={() => setTermConfirmModal({ show: false, action: null, term: null, confirmInput: '', loading: false })}
              title={termConfirmModal.action === 'DELETE' ? 'Confirm Term Deletion' : 'Confirm Term Update'}
              subtitle={
                termConfirmModal.term
                  ? `${termConfirmModal.term.academicYear} — ${termLabel(termConfirmModal.term.term)}`
                  : undefined
              }
              icon={termConfirmModal.action === 'DELETE' ? Trash2 : AlertTriangle}
              iconColor={termConfirmModal.action === 'DELETE' ? 'text-red-600' : 'text-amber-500'}
              maxWidth="max-w-md"
            >
              <div className="space-y-6 text-left">
                <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800/50 space-y-2 border border-gray-100 dark:border-gray-700">
                  <p className="text-xs font-bold text-gray-700 dark:text-gray-300">
                    {termConfirmModal.action === 'DELETE'
                      ? 'Are you sure you want to permanently delete this academic term? This action cannot be undone.'
                      : 'You are about to modify the academic term schedule. This may affect clearance deadlines and calculations across the platform.'}
                  </p>
                  <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                    To proceed, please type <span className="font-mono font-black text-gray-900 dark:text-white uppercase tracking-wider">{termConfirmModal.action}</span> below:
                  </p>
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    autoFocus
                    placeholder={`Type ${termConfirmModal.action || ''} to confirm`}
                    value={termConfirmModal.confirmInput}
                    onChange={(e) =>
                      setTermConfirmModal((prev) => ({ ...prev, confirmInput: e.target.value }))
                    }
                    className="w-full text-center rounded-lg border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-3.5 text-sm font-black uppercase tracking-widest text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-900/20"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
                  <Button
                    color="light"
                    onClick={() =>
                      setTermConfirmModal({ show: false, action: null, term: null, confirmInput: '', loading: false })
                    }
                    className="rounded-lg px-4 py-2 text-xs font-bold uppercase tracking-wider bg-gray-100 dark:bg-gray-800 border-none shadow-sm"
                  >
                    Cancel
                  </Button>
                  <button
                    type="button"
                    disabled={
                      termConfirmModal.loading ||
                      termConfirmModal.confirmInput.trim().toUpperCase() !== termConfirmModal.action
                    }
                    onClick={handleConfirmTermAction}
                    className={`inline-flex items-center justify-center px-6 py-2.5 rounded-lg font-black uppercase tracking-widest text-xs text-white transition-all shadow-md active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed ${
                      termConfirmModal.action === 'DELETE'
                        ? 'bg-red-600 hover:bg-red-700'
                        : 'bg-primary-900 hover:bg-black'
                    }`}
                  >
                    {termConfirmModal.loading
                      ? 'Processing...'
                      : termConfirmModal.action === 'DELETE'
                      ? 'Delete Term'
                      : 'Update Term'}
                  </button>
                </div>
              </div>
            </CustomModal>
          </div>
        );

      case 'appearance':
        return (
          <div className="space-y-8 animate-in slide-in-from-right-4 duration-500">
            <div className="space-y-1">
              <h3 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Appearance</h3>
              <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Customize how the platform looks on your device</p>
            </div>
            
            <Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <Monitor className="h-5 w-5 text-primary-900 dark:text-primary-400" />
                  <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Interface Theme</h2>
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20 px-3 py-1 rounded-full">
                  {theme}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                  { id: 'system', label: 'System', icon: Monitor },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setTheme(item.id as Theme)}
                    className={`flex flex-col items-center gap-4 p-6 rounded-xl border-2 transition-all duration-300 group ${
                      theme === item.id 
                        ? 'border-primary-900 dark:border-primary-400 bg-primary-50/50 dark:bg-primary-900/10' 
                        : 'border-transparent bg-gray-50/50 dark:bg-gray-800/30 hover:border-gray-200 dark:hover:border-gray-700'
                    }`}
                  >
                    <div className={`p-3 rounded-lg transition-colors ${theme === item.id ? 'bg-white dark:bg-gray-800 shadow-sm' : 'bg-transparent'}`}>
                      <item.icon className={`h-6 w-6 ${theme === item.id ? 'text-primary-900 dark:text-primary-400' : 'text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300'}`} />
                    </div>
                    <span className={`text-[10px] font-black uppercase tracking-widest transition-colors ${theme === item.id ? 'text-gray-900 dark:text-gray-100' : 'text-gray-400 dark:text-gray-500 group-hover:text-gray-600 dark:group-hover:text-gray-400'}`}>
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </Card>
          </div>
        );

      case 'security':
        return (
          <div className="space-y-8 animate-in slide-in-from-right-4 duration-500">
            <div className="space-y-1">
              <h3 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Security</h3>
              <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Manage your password and account protection</p>
            </div>

            <div className="grid grid-cols-1 gap-6">
              <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
                <div className="flex items-center gap-3 mb-8">
                  <Lock className="h-5 w-5 text-primary-900 dark:text-primary-400" />
                  <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Update Password</h2>
                </div>
                  <form onSubmit={handleChangePassword} className="space-y-6 max-w-md">
                    {passwordError && (
                      <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs font-bold text-red-600 dark:text-red-400">
                        {passwordError}
                      </div>
                    )}
                    <div className="space-y-3">
                      <Label className={labelClass}>Current Password</Label>
                      <TextInput 
                        type="password" 
                        placeholder="••••••••" 
                        className={inputClass} 
                        value={currentPasswordInput}
                        onChange={(e) => setCurrentPasswordInput(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-3">
                      <Label className={labelClass}>New Password</Label>
                      <div className="relative">
                        <TextInput 
                          type={showPassword ? "text" : "password"} 
                          placeholder="Enter strong password (min 6 chars)" 
                          className={inputClass} 
                          value={newPasswordInput}
                          onChange={(e) => setNewPasswordInput(e.target.value)}
                          required
                        />
                        <button 
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute inset-y-0 right-0 pr-6 flex items-center text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                        >
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <Label className={labelClass}>Confirm New Password</Label>
                      <div className="relative">
                        <TextInput 
                          type={showConfirmPassword ? "text" : "password"} 
                          placeholder="Confirm new password" 
                          className={inputClass} 
                          value={confirmPasswordInput}
                          onChange={(e) => setConfirmPasswordInput(e.target.value)}
                          required
                        />
                        <button 
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute inset-y-0 right-0 pr-6 flex items-center text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                        >
                          {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>
                    <Button 
                      type="submit"
                      disabled={savingPassword}
                      className="w-full bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest h-12"
                    >
                      {savingPassword ? 'Saving...' : 'Save Changes'}
                    </Button>
                  </form>
              </Card>

              <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
                <div className="flex items-center gap-3 mb-8">
                  <ShieldCheck className="h-5 w-5 text-amber-600" />
                  <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Multi-Factor Auth</h2>
                </div>
                <div className="space-y-4">
                  <button className="w-full flex items-center justify-between p-6 rounded-lg bg-gray-50 dark:bg-gray-800 hover:bg-white dark:hover:bg-gray-700 border border-transparent hover:border-amber-600/30 transition-all group">
                    <div className="flex items-center gap-4">
                      <div className="p-3 rounded-lg bg-white dark:bg-gray-900 text-amber-600">
                        <Smartphone size={20} />
                      </div>
                      <div className="text-left">
                        <p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Authenticator App</p>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Recommended</p>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-gray-300 group-hover:text-amber-600 transition-colors" />
                  </button>
                </div>
              </Card>

              {isAdmin ? <CspViolationsPanel /> : null}
            </div>
          </div>
        );

      case 'notifications':
        return (
          <div className="space-y-8 animate-in slide-in-from-right-4 duration-500">
            <div className="space-y-1">
              <h3 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Notifications</h3>
              <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Control how you receive system alerts</p>
            </div>

            <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
              <div className="divide-y divide-gray-50 dark:divide-gray-800">
                {[
                  { id: 'email', label: 'Email Notifications', desc: 'Receive requirements updates via email' },
                  { id: 'browser', label: 'Push Notifications', desc: 'Desktop & Mobile device push alerts for urgent reviews and updates' },
                  { id: 'security', label: 'Security Alerts', desc: 'Alerts for logins from new devices' },
                  { id: 'updates', label: 'System Updates', desc: 'News about OSAS platform' },
                ].map((item) => (
                  <div key={item.id} className="py-6 flex items-center justify-between first:pt-0 last:pb-0">
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{item.label}</p>
                        {item.id === 'browser' && notifs.browser && (
                          <button
                            type="button"
                            onClick={async () => {
                              const sent = await pushNotifications.send('OSAS Push Test', {
                                body: 'Push notification received successfully on this device!',
                              });
                              if (sent) {
                                toast.success('Test Push Sent', 'Check your device notifications.');
                              } else {
                                toast.error('Notification Blocked', 'Check browser/OS permissions.');
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider bg-primary-50 text-primary-900 hover:bg-primary-100 dark:bg-primary-900/20 dark:text-primary-400 dark:hover:bg-primary-900/30 transition-all cursor-pointer"
                          >
                            Send Test Alert
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{item.desc}</p>
                    </div>
                    <CustomSwitch 
                      checked={notifs[item.id as keyof typeof notifs]} 
                      onChange={() => handleToggleNotif(item.id)} 
                    />
                  </div>
                ))}
              </div>
            </Card>
          </div>
        );

      case 'privacy':
        return (
          <div className="space-y-8 animate-in slide-in-from-right-4 duration-500">
            <div className="space-y-1">
              <h3 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Privacy & Data</h3>
              <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Manage your personal information and records</p>
            </div>

            <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
              <div className="space-y-8">
                <div className="p-6 rounded-xl bg-primary-50 dark:bg-primary-900/10 border border-primary-100 dark:border-primary-900/20">
                  <p className="text-sm text-primary-900 dark:text-primary-400 leading-relaxed font-bold">
                    Request a comprehensive archive of your student records, including requirements history and activity history.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button className="flex items-center gap-4 p-6 rounded-lg bg-gray-50 dark:bg-gray-800 hover:bg-white dark:hover:bg-gray-700 border-2 border-transparent hover:border-primary-900/10 transition-all group">
                    <div className="p-3 rounded-lg bg-white dark:bg-gray-900 text-gray-400 group-hover:text-primary-900 transition-colors">
                      <FileText size={24} />
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">JSON Archive</p>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Computer Format</p>
                    </div>
                  </button>
                  <button className="flex items-center gap-4 p-6 rounded-lg bg-gray-50 dark:bg-gray-800 hover:bg-white dark:hover:bg-gray-700 border-2 border-transparent hover:border-primary-900/10 transition-all group">
                    <div className="p-3 rounded-lg bg-white dark:bg-gray-900 text-gray-400 group-hover:text-primary-900 transition-colors">
                      <Download size={24} />
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">CSV Spreadsheet</p>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Excel Compatible</p>
                    </div>
                  </button>
                </div>
              </div>
            </Card>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500 max-w-6xl mx-auto pb-20">
      {/* Header */}
      <div className="text-left space-y-2">
        <h1 className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tighter uppercase">Settings</h1>
        <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">System and Account Preferences</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-10">
        {/* Sidebar Navigation */}
        <aside className="w-full lg:w-80 shrink-0">
          <Card className="border-none shadow-sm p-4 bg-white dark:bg-gray-900 sticky top-24">
            <nav className="space-y-2">
              {menuItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-4 p-4 rounded-lg transition-all duration-300 group ${
                    activeTab === item.id 
                      ? 'bg-primary-900 text-white shadow-lg shadow-primary-900/20 scale-[1.02]' 
                      : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <div className={`p-2 rounded-lg transition-colors ${activeTab === item.id ? 'bg-white/20' : 'bg-gray-100 dark:bg-gray-800 group-hover:bg-white dark:group-hover:bg-gray-700'}`}>
                    <item.icon size={20} className={activeTab === item.id ? 'text-white' : 'text-gray-400'} />
                  </div>
                  <div className="text-left">
                    <p className={`text-xs font-black uppercase tracking-widest ${activeTab === item.id ? 'text-white' : 'text-gray-900 dark:text-gray-100'}`}>
                      {item.label}
                    </p>
                  </div>
                </button>
              ))}
            </nav>

            <div className="mt-8 pt-8 border-t border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-4 px-4 py-2">
                <div className="h-10 w-10 rounded-full bg-primary-900 flex items-center justify-center text-white font-black">
                  {(user?.profile.firstName?.[0] || '') + (user?.profile.lastName?.[0] || user?.profile.orgName?.[0] || 'U')}
                </div>
                <div className="text-left">
                  <p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase">
                    {user?.profile.firstName ? `${user.profile.firstName} ${user.profile.lastName}` : user?.profile.orgName || 'User'}
                  </p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase">
                    {user?.role === 'Student' ? 'Student ID' : 
                     user?.role === 'Organization' ? 'Organization ID' : 'Admin ID'}: {
                       user?.role === 'Student' ? user?.studentId :
                       user?.role === 'Organization' ? user?.orgId : user?.adminId
                     }
                  </p>
                </div>
              </div>
            </div>
          </Card>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0">
          {renderContent()}
        </main>
      </div>

    </div>
  );
};

const OrgSettingsTab: React.FC = () => {
  const { user } = useAuth();
  const orgCode = user?.profile.orgCode || user?.orgId || '';

  const [detail, setDetail] = useState<{
    orgName?: string;
    orgCode?: string;
    category?: string;
    status?: string;
    members?: unknown[];
  } | null>(null);
  const [customCount, setCustomCount] = useState<number | null>(null);
  const [globalCount, setGlobalCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgCode) return;
    let active = true;
    (async () => {
      try {
        const [org, custom, globals] = await Promise.all([
          api.organizations.getById(orgCode),
          api.organizations.getCustomRequirements(orgCode),
          api.settings.getGlobalRequirements(),
        ]);
        if (!active) return;
        setDetail(org as typeof detail);
        setCustomCount(custom.length);
        setGlobalCount(globals.length);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Could not load organization profile');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [orgCode]);

  const statCards = [
    { label: 'Members', value: Array.isArray(detail?.members) ? detail!.members!.length : '—', icon: Users },
    { label: 'Custom Requirements', value: customCount ?? '—', icon: ClipboardList },
    { label: 'SAS Global Requirements', value: globalCount ?? '—', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-8 animate-in slide-in-from-right-4 duration-500 text-left">
      <div className="space-y-1">
        <h3 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Organization</h3>
        <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Organization profile and member list</p>
      </div>

      {!orgCode ? (
        <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
          <p className="text-xs font-black text-red-600 dark:text-red-400 uppercase tracking-wider">
            No organization is linked to this account.
          </p>
        </Card>
      ) : loading ? (
        <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
          <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Loading organization profile…</p>
        </Card>
      ) : error ? (
        <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
          <p className="text-xs font-black text-red-600 dark:text-red-400 uppercase tracking-wider">{error}</p>
        </Card>
      ) : detail ? (
        <>
          <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="p-4 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                  <Building2 size={28} />
                </div>
                <div className="text-left">
                  <h2 className="text-xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
                    {detail.orgName || 'Unnamed Organization'}
                  </h2>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    {detail.orgCode || user?.orgId || ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {detail.category ? (
                  <span className="px-3 py-1 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-[9px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30">
                    {detail.category}
                  </span>
                ) : null}
                {detail.status ? (
                  <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${
                    detail.status === 'ACTIVE'
                      ? 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border-green-100 dark:border-green-900/30'
                      : 'bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-100 dark:border-gray-700'
                  }`}>
                    {detail.status}
                  </span>
                ) : null}
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {statCards.map((stat) => (
              <Card key={stat.label} className="border-none shadow-sm p-6 bg-white dark:bg-gray-900">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                    <stat.icon size={20} />
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{stat.label}</p>
                    <p className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tighter">{stat.value}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card className="border-none shadow-sm p-6 bg-primary-900 dark:bg-primary-950 text-left relative overflow-hidden">
            <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-lg bg-white/10 text-white">
                  <ClipboardList size={22} />
                </div>
                <div className="text-left">
                  <p className="text-[10px] font-black text-primary-200 uppercase tracking-[0.2em]">Members only</p>
                  <p className="text-sm font-black text-white uppercase tracking-tight mt-1">Manage requirements assigned to your members</p>
                </div>
              </div>
              <Link
                to="/org/requirements"
                className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-[10px] font-black uppercase tracking-widest text-primary-900 hover:bg-primary-50 transition-colors"
              >
                Manage Requirements
                <ArrowRight size={14} />
              </Link>
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
};

export default Settings;
