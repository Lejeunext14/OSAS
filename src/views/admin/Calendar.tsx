import React, { useState } from "react";
import { Card, Button, Badge, Label, TextInput, Select } from "flowbite-react";
import { 
    ChevronLeft, 
    ChevronRight, 
    Plus, 
    Clock, 
    MapPin, 
    Calendar as CalendarIcon
} from "lucide-react";
import CustomModal from '../../components/shared/CustomModal';

const Calendar: React.FC = () => {
    const [currentDate, setCurrentDate] = useState(new Date(2026, 4, 27)); // May 2026
    const [showAddModal, setShowAddModal] = useState(false);
    const [events, setEvents] = useState([
        { 
            id: 1, 
            title: "General Assembly", 
            time: "09:00 AM", 
            location: "Main Auditorium", 
            type: "Mandatory",
            color: "blue" 
        },
        { 
            id: 2, 
            title: "PADC Workshop", 
            time: "01:30 PM", 
            location: "Lab 302", 
            type: "Organization",
            color: "purple" 
        },
        { 
            id: 3, 
            title: "Requirements Deadline", 
            time: "05:00 PM", 
            location: "Registrar Office", 
            type: "Administrative",
            color: "red" 
        }
    ]);

    const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

    const monthName = currentDate.toLocaleString('default', { month: 'long' });
    const year = currentDate.getFullYear();

    const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1));
    const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1));
    const goToday = () => setCurrentDate(new Date(2026, 4, 27));

    const handleAddEvent = (e: React.FormEvent) => {
        e.preventDefault();
        const newEvent = {
            id: events.length + 1,
            title: "New Campus Event",
            time: "10:00 AM",
            location: "TBA",
            type: "General",
            color: "blue"
        };
        setEvents([...events, newEvent]);
        setShowAddModal(false);
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 text-left">
                <div>
                    <h1 className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Campus Calendar</h1>
                    <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">Events, Deadlines, and Schedules</p>
                </div>
                <Button 
                    color="dark" 
                    className="bg-primary-900 hover:bg-black rounded-xl border-none shadow-lg shadow-primary-900/20 font-bold uppercase text-[10px] tracking-widest"
                    onClick={() => setShowAddModal(true)}
                >
                    <Plus size={16} className="mr-2" /> Add Event
                </Button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
                {/* Calendar Grid */}
                <Card className="xl:col-span-3 border-none shadow-sm p-0 bg-white dark:bg-gray-900 overflow-hidden">
                    <div className="p-6 border-b border-gray-50 dark:border-gray-800 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <h2 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{monthName} {year}</h2>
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
                            onClick={goToday}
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

                    <div className="grid grid-cols-7 auto-rows-[120px]">
                        {Array.from({ length: firstDayOfMonth(currentDate.getFullYear(), currentDate.getMonth()) }).map((_, i) => (
                            <div key={`empty-${i}`} className="border-r border-b border-gray-50 dark:border-gray-800 bg-gray-50/20 dark:bg-gray-800/10" />
                        ))}
                        {Array.from({ length: daysInMonth(currentDate.getFullYear(), currentDate.getMonth()) }).map((_, i) => {
                            const day = i + 1;
                            const isToday = day === 27 && currentDate.getMonth() === 4;
                            const hasEvent = day === 27;

                            return (
                                <div key={day} className={`border-r border-b border-gray-50 dark:border-gray-800 p-3 transition-colors hover:bg-gray-50/50 dark:hover:bg-gray-800/30 ${isToday ? 'bg-primary-50/20 dark:bg-primary-900/5' : ''}`}>
                                    <div className="flex justify-between items-start mb-2">
                                        <span className={`text-sm font-bold ${isToday ? 'bg-primary-900 text-white w-7 h-7 rounded-lg flex items-center justify-center shadow-md shadow-primary-900/20' : 'text-gray-400'}`}>
                                            {day}
                                        </span>
                                    </div>
                                    {hasEvent && (
                                        <div className="space-y-1">
                                            <div className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 rounded text-[9px] font-bold text-blue-700 dark:text-blue-400 truncate border border-blue-200 dark:border-blue-800">
                                                General Assembly
                                            </div>
                                            <div className="px-2 py-1 bg-purple-100 dark:bg-purple-900/30 rounded text-[9px] font-bold text-purple-700 dark:text-purple-400 truncate border border-purple-200 dark:border-purple-800">
                                                PADC Workshop
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </Card>

                {/* Event Sidebar */}
                <div className="space-y-8">
                    <Card className="border-none shadow-sm p-6 bg-white dark:bg-gray-900 text-left">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Today's Events</h3>
                            <Badge color="info" className="rounded-lg uppercase text-[10px] font-black tracking-widest">May 27</Badge>
                        </div>
                        <div className="space-y-6">
                            {events.map(event => (
                                <div key={event.id} className="relative pl-6 group">
                                    <div className={`absolute left-0 top-0 bottom-0 w-1.5 rounded-full bg-${event.color}-500 group-hover:scale-y-110 transition-transform`} />
                                    <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{event.title}</p>
                                    <div className="mt-2 space-y-2">
                                        <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                            <Clock size={12} /> {event.time}
                                        </div>
                                        <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                                            <MapPin size={12} /> {event.location}
                                        </div>
                                    </div>
                                    <div className="mt-3">
                                        <Badge color={event.color} size="sm" className="rounded-md uppercase text-[8px] font-black tracking-widest px-2 py-0.5">
                                            {event.type}
                                        </Badge>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </Card>

                    <Card className="border-none shadow-sm p-6 bg-primary-900 text-white text-left overflow-hidden relative">
                        <div className="absolute top-0 right-0 -mr-6 -mt-6 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
                        <div className="relative z-10">
                            <CalendarIcon size={32} className="mb-4 text-primary-400" />
                            <h3 className="text-xl font-black uppercase tracking-tight leading-tight">Plan Your Semester</h3>
                            <p className="text-xs font-bold text-primary-200 uppercase tracking-widest mt-2 leading-relaxed opacity-80">
                                Import university-wide academic calendars and sync with your organization's schedule.
                            </p>
                            <Button color="light" className="mt-6 w-full rounded-xl font-black uppercase text-[10px] tracking-widest border-none">
                                Sync Calendar
                            </Button>
                        </div>
                    </Card>
                </div>
            </div>

            {/* Add Event Modal */}
            <CustomModal
                show={showAddModal}
                onClose={() => setShowAddModal(false)}
                title="Schedule Event"
                subtitle="Calendar Entry"
                icon={Plus}
            >
                <form onSubmit={handleAddEvent} className="space-y-8 text-left">
                    <div className="space-y-6">
                        <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Event Title</Label>
                            <TextInput placeholder="e.g. Science Fair 2026" required />
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Time</Label>
                                <TextInput type="time" defaultValue="09:00" required />
                            </div>
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Category</Label>
                                <Select required>
                                    <option>Mandatory</option>
                                    <option>Organization</option>
                                    <option>Administrative</option>
                                    <option>General</option>
                                </Select>
                            </div>
                        </div>
                        <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Location</Label>
                            <TextInput placeholder="e.g. Function Hall A" required />
                        </div>
                    </div>

                    <div className="flex gap-4 pt-4">
                        <Button color="gray" onClick={() => setShowAddModal(false)} className="flex-1 rounded-xl uppercase text-[10px] font-black tracking-widest h-12">Cancel</Button>
                        <Button type="submit" className="flex-1 bg-primary-900 hover:bg-black rounded-xl uppercase text-[10px] font-black tracking-widest h-12 shadow-lg shadow-primary-900/20">Create Event</Button>
                    </div>
                </form>
            </CustomModal>
        </div>
    );
};

export default Calendar;
