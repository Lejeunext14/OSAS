import React, { useEffect, useState } from "react";
import { Card, Button, Badge, Label, TextInput, Select } from "flowbite-react";
import { 
    ChevronLeft, 
    ChevronRight, 
    Plus, 
    Clock, 
    MapPin, 
    Calendar as CalendarIcon,
    Edit3,
    Trash2,
    AlertTriangle,
    Upload
} from "lucide-react";
import CustomModal from "../../components/shared/CustomModal";
import AttendanceImportModal from "../../components/shared/AttendanceImportModal";
import { api, type CalendarEventItem, type RequirementDefinitionItem } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";
import { getEventProximity } from "../../utils/eventProximity";

const EVENT_TYPES = ["MANDATORY", "ADMINISTRATIVE", "ORGANIZATION"] as const;

const toDateKey = (value: Date): string => `${value.getFullYear()}-${value.getMonth()}-${value.getDate()}`;

const eventDateKey = (event: CalendarEventItem): string => {
    const d = new Date(event.date);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

interface EventForm {
    title: string;
    time: string;
    location: string;
    date: string;
    type: string;
    requirementId?: string;
    targetCourse?: string;
}

const emptyForm = (): EventForm => {
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    return { title: "", time: "09:00", location: "", date: iso, type: "MANDATORY", requirementId: "", targetCourse: "" };
};

const formFromEvent = (event: CalendarEventItem): EventForm => {
    const d = new Date(event.date);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return {
        title: event.title,
        time: event.time,
        location: event.location,
        date: iso,
        type: event.type,
        requirementId: event.requirementId || "",
        targetCourse: event.targetCourse || "",
    };
};

const Calendar: React.FC = () => {
    const { user } = useAuth();
    const toast = useToast();
    const canManage = user?.role === "Admin" || user?.role === "Organization";
    const isOrg = user?.role === "Organization";
    const { activePrograms } = useAcademicConfig();

    const today = new Date();
    const [month, setMonth] = useState({ year: today.getFullYear(), monthIndex: today.getMonth() });
    const [reloadKey, setReloadKey] = useState(0);
    const [events, setEvents] = useState<CalendarEventItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [editingEvent, setEditingEvent] = useState<CalendarEventItem | null>(null);
    const [form, setForm] = useState<EventForm>(emptyForm());
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [importEvent, setImportEvent] = useState<CalendarEventItem | null>(null);
    const [requirementDefs, setRequirementDefs] = useState<RequirementDefinitionItem[]>([]);

    useEffect(() => {
        if (user?.role === "Admin") {
            api.settings.getRequirements().then(setRequirementDefs).catch(() => {});
        }
    }, [user?.role]);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            setLoadError(null);
            try {
                const list = await api.calendar.getEvents({ year: month.year, month: month.monthIndex + 1 });
                setEvents(list);
            } catch (err) {
                setLoadError(err instanceof Error ? err.message : "Could not load calendar events");
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [month.year, month.monthIndex, reloadKey]);

    const daysInMonth = (year: number, monthIndex: number) => new Date(year, monthIndex + 1, 0).getDate();
    const firstDayOfMonth = (year: number, monthIndex: number) => new Date(year, monthIndex, 1).getDay();

    const monthName = new Date(month.year, month.monthIndex, 1).toLocaleString("default", { month: "long" });

    const prevMonth = () =>
        setMonth((m) => (m.monthIndex === 0 ? { year: m.year - 1, monthIndex: 11 } : { ...m, monthIndex: m.monthIndex - 1 }));
    const nextMonth = () =>
        setMonth((m) => (m.monthIndex === 11 ? { year: m.year + 1, monthIndex: 0 } : { ...m, monthIndex: m.monthIndex + 1 }));

    const eventsByDay = events.reduce<Record<string, CalendarEventItem[]>>((acc, event) => {
        const key = eventDateKey(event);
        acc[key] = acc[key] ? [...acc[key], event] : [event];
        return acc;
    }, {});

    const sortedMonthEvents = [...events].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

    const openAddModal = () => {
        setForm(emptyForm());
        if (isOrg) setForm((f) => ({ ...f, type: "ORGANIZATION" }));
        setFormError(null);
        setShowAddModal(true);
    };

    const openEditModal = (event: CalendarEventItem) => {
        setEditingEvent(event);
        setForm(formFromEvent(event));
        if (isOrg) setForm((f) => ({ ...f, type: "ORGANIZATION" }));
        setFormError(null);
        setShowEditModal(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.title.trim() || !form.location.trim() || !form.date) {
            setFormError("Title, location, and date are required");
            return;
        }
        const todayStr = new Date().toISOString().split("T")[0];
        const originalDateStr = editingEvent ? editingEvent.date.split("T")[0] : null;
        if (form.date < todayStr && form.date !== originalDateStr) {
            setFormError("Event date cannot be in the past");
            return;
        }
        setSaving(true);
        setFormError(null);
        try {
            const payload = {
                ...form,
                type: isOrg ? "ORGANIZATION" : (form.type || "MANDATORY"),
                requirementId: form.type === "MANDATORY" && form.requirementId ? form.requirementId : null,
                targetCourse: !isOrg && form.targetCourse ? form.targetCourse : null,
            };
            if (editingEvent) {
                await api.calendar.updateEvent(editingEvent.id, payload);
                toast.success("Event Updated", form.title);
            } else {
                await api.calendar.createEvent(payload);
                toast.success("Event Created", form.title);
            }
            setShowAddModal(false);
            setShowEditModal(false);
            setEditingEvent(null);
            setReloadKey((k) => k + 1);
        } catch (err) {
            setFormError(err instanceof Error ? err.message : "Could not save the event");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (event: CalendarEventItem) => {
        if (!window.confirm(`Delete "${event.title}"? This cannot be undone.`)) return;
        setActionError(null);
        try {
            await api.calendar.deleteEvent(event.id);
            setReloadKey((k) => k + 1);
            toast.success("Event Deleted", event.title);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Could not delete the event");
        }
    };

    const closeModals = () => {
        if (saving) return;
        setShowAddModal(false);
        setShowEditModal(false);
        setEditingEvent(null);
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 text-left">
                <div>
                    <h1 className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Campus Calendar</h1>
                    <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">Events, Deadlines, and Schedules</p>
                </div>
                {canManage ? (
                    <Button 
                        color="dark" 
                        className="bg-primary-900 hover:bg-black dark:bg-primary-900 dark:hover:bg-black rounded-lg border-none shadow-lg shadow-primary-900/20 font-bold uppercase text-[10px] tracking-widest"
                        onClick={openAddModal}
                    >
                        <Plus size={16} className="mr-2" /> Add Event
                    </Button>
                ) : null}
            </div>

            {actionError ? (
                <div className="flex items-center gap-3 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg px-6 py-4">
                    <AlertTriangle size={18} />
                    <p className="text-sm font-bold">{actionError}</p>
                </div>
            ) : null}

            <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
                {/* Calendar Grid */}
                <Card className="xl:col-span-3 border-none shadow-sm p-0 bg-white dark:bg-gray-900 overflow-hidden">
                    <div className="p-6 border-b border-gray-50 dark:border-gray-800 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <h2 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{monthName} {month.year}</h2>
                            <div className="flex gap-1">
                                <button onClick={prevMonth} className="p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-400 transition-colors">
                                    <ChevronLeft size={20} />
                                </button>
                                <button onClick={nextMonth} className="p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-400 transition-colors">
                                    <ChevronRight size={20} />
                                </button>
                            </div>
                        </div>
                        <Button 
                            color="light" 
                            size="sm" 
                            className="rounded-lg font-bold uppercase text-[10px] tracking-widest"
                            onClick={() => {
                                const now = new Date();
                                setMonth({ year: now.getFullYear(), monthIndex: now.getMonth() });
                            }}
                        >
                            Today
                        </Button>
                    </div>

                    <div className="grid grid-cols-7 bg-gray-50/50 dark:bg-gray-800/50 border-b border-gray-50 dark:border-gray-800">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                            <div key={day} className="py-4 text-center text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">
                                {day}
                            </div>
                        ))}
                    </div>

                    {loadError && events.length === 0 ? (
                        <div className="p-10 text-center">
                            <p className="text-sm font-bold text-red-600 dark:text-red-400">{loadError}</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-7 auto-rows-[120px]">
                            {Array.from({ length: firstDayOfMonth(month.year, month.monthIndex) }).map((_, i) => (
                                <div key={`empty-${i}`} className="border-r border-b border-gray-50 dark:border-gray-800 bg-gray-50/20 dark:bg-gray-800/10" />
                            ))}
                            {Array.from({ length: daysInMonth(month.year, month.monthIndex) }).map((_, i) => {
                                const day = i + 1;
                                const isToday =
                                    day === today.getDate() && month.monthIndex === today.getMonth() && month.year === today.getFullYear();
                                const cellDate = new Date(month.year, month.monthIndex, day);
                                const dayEvents = eventsByDay[toDateKey(cellDate)] || [];

                                return (
                                    <div key={day} className={`border-r border-b border-gray-50 dark:border-gray-800 p-3 transition-colors hover:bg-gray-50/50 dark:hover:bg-gray-800/30 ${isToday ? 'bg-primary-50/20 dark:bg-primary-900/5' : ''}`}>
                                        <div className="flex justify-between items-start mb-2">
                                            <span className={`text-sm font-bold ${isToday ? 'bg-primary-900 text-white w-7 h-7 rounded-lg flex items-center justify-center shadow-md shadow-primary-900/20' : 'text-gray-400'}`}>
                                                {day}
                                            </span>
                                        </div>
                                        {dayEvents.slice(0, 3).map((event) => {
                                            const prox = getEventProximity(event.date);
                                            return (
                                            <div
                                                key={event.id}
                                                className={`px-2 py-1 mb-1 rounded text-[9px] font-bold truncate border ${prox.chip}`}
                                                title={`${event.title}${event.targetCourse ? ` [${event.targetCourse}]` : ''} • ${event.time} (${prox.label})`}
                                            >
                                                {event.targetCourse ? (
                                                    <span className="opacity-75 font-black mr-1">[{event.targetCourse}]</span>
                                                ) : null}
                                                {event.title}
                                            </div>
                                            );
                                        })}
                                        {dayEvents.length > 3 ? (
                                            <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">+{dayEvents.length - 3} more</p>
                                        ) : null}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Card>

                {/* Event Sidebar */}
                <div className="space-y-8">
                    <Card className="border-none shadow-sm p-6 bg-white dark:bg-gray-900 text-left">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Events This Month</h3>
                            <Badge color="info" className="rounded-lg uppercase text-[10px] font-black tracking-widest">{monthName}</Badge>
                        </div>
                        {loading ? (
                            <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading…</p>
                        ) : sortedMonthEvents.length === 0 ? (
                            <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">No events this month.</p>
                        ) : (
                            <div className="space-y-6">
                                {sortedMonthEvents.map(event => {
                                    const prox = getEventProximity(event.date);
                                    const dateLabel = new Date(event.date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
                                    return (
                                    <div key={event.id} className="relative pl-6 group">
                                        <div className={`absolute left-0 top-0 bottom-0 w-1.5 rounded-full ${prox.bar} group-hover:scale-y-110 transition-transform`} />
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{event.title}</p>
                                            {canManage ? (
                                                <div className="flex gap-1 shrink-0">
                                                    <button
                                                        onClick={() => openEditModal(event)}
                                                        className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
                                                        title="Edit event"
                                                    >
                                                        <Edit3 size={14} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(event)}
                                                        className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-600 transition-colors"
                                                        title="Delete event"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                    <button
                                                        onClick={() => setImportEvent(event)}
                                                        className="p-1.5 rounded-lg hover:bg-primary-50 dark:hover:bg-primary-900/20 text-gray-400 hover:text-primary-900 dark:hover:text-primary-400 transition-colors"
                                                        title="Import attendance"
                                                    >
                                                        <Upload size={14} />
                                                    </button>
                                                </div>
                                            ) : null}
                                        </div>
                                        <div className="mt-2 space-y-2">
                                            <div className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-md border text-[10px] font-black uppercase tracking-widest ${prox.chip}`}>
                                                <Clock size={12} /> {dateLabel} • {event.time} ({prox.label})
                                            </div>
                                            <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                                <MapPin size={12} /> {event.location}
                                            </div>
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-2 items-center">
                                            <Badge color="info" size="sm" className="rounded-md uppercase text-[8px] font-black tracking-widest px-2 py-0.5">
                                                {event.type.replaceAll('_', ' ')}
                                            </Badge>
                                            {event.targetCourse ? (
                                                <Badge color="warning" size="sm" className="rounded-md uppercase text-[8px] font-black tracking-widest px-2 py-0.5">
                                                    Course: {event.targetCourse}
                                                </Badge>
                                            ) : null}
                                            {event.organization ? (
                                                <Badge color="purple" size="sm" className="rounded-md uppercase text-[8px] font-black tracking-widest px-2 py-0.5">
                                                    {event.organization.orgCode}{event.organization.targetCourse ? ` • ${event.organization.targetCourse} Students` : ''}
                                                </Badge>
                                            ) : null}
                                            {event.requirement ? (
                                                <Badge color="success" size="sm" className="rounded-md uppercase text-[8px] font-black tracking-widest px-2 py-0.5">
                                                    Auto-clears: {event.requirement.name}
                                                </Badge>
                                            ) : null}
                                        </div>
                                    </div>
                                    );
                                })}
                            </div>
                        )}
                    </Card>

                    <Card className="border-none shadow-sm p-6 bg-primary-900 text-white text-left overflow-hidden relative">
                        <div className="absolute top-0 right-0 -mr-6 -mt-6 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
                        <div className="relative z-10">
                            <CalendarIcon size={32} className="mb-4 text-primary-400" />
                            <h3 className="text-xl font-black uppercase tracking-tight leading-tight">Plan Your Semester</h3>
                            <p className="text-xs font-bold text-primary-200 uppercase tracking-widest mt-2 leading-relaxed opacity-80">
                                Import university-wide academic calendars and sync with your organization's schedule.
                            </p>
                        </div>
                    </Card>
                </div>
            </div>

            {/* Attendance Import Modal */}
            <AttendanceImportModal
                show={!!importEvent}
                event={importEvent}
                onClose={() => setImportEvent(null)}
            />

            {/* Add / Edit Event Modal */}
            <CustomModal                show={showAddModal || showEditModal}
                onClose={closeModals}
                title={editingEvent ? "Edit Event" : "Schedule Event"}
                subtitle="Calendar Entry"
                icon={Plus}
            >
                <form onSubmit={handleSubmit} className="space-y-8 text-left">
                    <div className="space-y-6">
                        <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Event Title</Label>
                            <TextInput
                                placeholder="e.g. Science Fair 2026"
                                required
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Time</Label>
                                <TextInput
                                    type="time"
                                    required
                                    value={form.time}
                                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                                />
                            </div>
                            {canManage && !isOrg ? (
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Category</Label>
                                    <Select
                                        required
                                        value={form.type}
                                        onChange={(e) => setForm({ ...form, type: e.target.value })}
                                    >
                                        {EVENT_TYPES.map((t) => (
                                            <option key={t} value={t}>{t.charAt(0) + t.slice(1).toLowerCase()}</option>
                                        ))}
                                    </Select>
                                </div>
                            ) : null}
                        </div>
                        {canManage && !isOrg && form.type === "MANDATORY" ? (
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">
                                    Associated Clearance Requirement (Auto-clears on Present)
                                </Label>
                                <Select
                                    value={form.requirementId || ""}
                                    onChange={(e) => setForm({ ...form, requirementId: e.target.value })}
                                >
                                    <option value="">None (Attendance only)</option>
                                    {requirementDefs.map((req) => (
                                        <option key={req.id} value={req.id}>
                                            {req.name} ({req.code})
                                        </option>
                                    ))}
                                </Select>
                            </div>
                        ) : null}
                        {canManage && !isOrg ? (
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">
                                    Target Course (Optional)
                                </Label>
                                <Select
                                    value={form.targetCourse || ""}
                                    onChange={(e) => setForm({ ...form, targetCourse: e.target.value })}
                                >
                                    <option value="">All Courses (Campus-wide / Universal)</option>
                                    {activePrograms.map((c) => (
                                        <option key={c.code} value={c.code}>
                                            {c.code} — {c.name}
                                        </option>
                                    ))}
                                </Select>
                            </div>
                        ) : null}
                        <div className="grid grid-cols-2 gap-6">
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Date</Label>
                                <TextInput
                                    type="date"
                                    required
                                    min={editingEvent ? undefined : new Date().toISOString().split("T")[0]}
                                    value={form.date}
                                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                                />
                            </div>
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Location</Label>
                                <TextInput
                                    placeholder="e.g. Function Hall A"
                                    required
                                    value={form.location}
                                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                                />
                            </div>
                        </div>
                    </div>

                    {formError ? (
                        <div className="flex items-center gap-3 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/10 rounded-lg px-5 py-4">
                            <AlertTriangle size={18} />
                            <p className="text-xs font-bold">{formError}</p>
                        </div>
                    ) : null}

                    <div className="flex gap-4 pt-4">
                        <Button color="gray" onClick={closeModals} className="flex-1 rounded-lg uppercase text-[10px] font-black tracking-widest h-12">Cancel</Button>
                        <Button type="submit" className="flex-1 bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest h-12 shadow-lg shadow-primary-900/20">
                            {saving ? "Saving..." : (editingEvent ? "Save Changes" : "Create Event")}
                        </Button>
                    </div>
                </form>
            </CustomModal>
        </div>
    );
};

export default Calendar;