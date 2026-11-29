# Unified Student Admin View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Merge "Student Management" and "Requirements Monitoring" into a single directory view with a dedicated resume-style detail page.

**Architecture:** 
1.  Consolidate navigation into a single "Students" entry point.
2.  Enhance the Student Directory table with progress data.
3.  Create a new `StudentDetail` page that integrates profile management and requirement tracking in a vertical "Resume" layout.
4.  Implement a View/Edit toggle mechanism driven by a sticky footer.

**Tech Stack:** React, React Router, Tailwind CSS, Lucide Icons, Flowbite React.

---

### Task 1: Navigation & Route Consolidation

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/Sidebar.tsx`

- [ ] **Step 1: Remove "Requirements Monitoring" route and add "Student Detail" route**

```tsx
// src/App.tsx

// Add import
import StudentDetail from "./views/admin/StudentDetail";

// Inside Routes -> Admin Shared Routes
<Route path="/admin/students" element={<StudentManagement />} />
<Route path="/admin/students/:id" element={<StudentDetail />} /> // Add this
// Remove this:
// <Route path="/admin/requirements-monitoring" element={<RequirementsMonitoring />} />
```

- [ ] **Step 2: Update Sidebar navigation items**

```tsx
// src/components/Sidebar.tsx

// Find isAdmin block in navItems
{ to: "/admin", icon: LayoutDashboard, label: "Dashboard" },
{ to: "/admin/students", icon: Users, label: "Students" },
{
    to: "/admin/organizations",
    icon: Building2,
    label: "Organizations",
},
// Remove the Requirements Monitoring entry
```

- [ ] **Step 3: Commit navigation changes**

```bash
git add src/App.tsx src/components/Sidebar.tsx
git commit -m "chore(admin): consolidate student navigation and routes"
```

---

### Task 2: Enhance Student Directory Table

**Files:**
- Modify: `src/views/admin/StudentManagement.tsx`

- [ ] **Step 1: Integrate progress data into the student memo**

```tsx
// src/views/admin/StudentManagement.tsx

import { useNavigate } from "react-router-dom";
import { REQUIREMENTS_RECORDS } from "../../services/dataMocks";

// Inside StudentManagement component
const navigate = useNavigate();

const studentsWithProgress = useMemo(() => {
    return students.map(student => {
        const record = REQUIREMENTS_RECORDS.find(r => r.studentId === student.studentId);
        return {
            ...student,
            progress: record?.progress || 0
        };
    });
}, [students]);
```

- [ ] **Step 2: Update Table headers and rows**

Add "Completion" column before "Status".
Change `onClick` handler to navigate to the detail page.

```tsx
// Update the table rendering to use studentsWithProgress
// Add header:
<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Completion</th>

// Add cell in row:
<td className="whitespace-nowrap px-10 py-6">
    <div className="flex items-center gap-4 min-w-[140px]">
        <div className="flex-1 h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
            <div
                className={`h-full rounded-full transition-all duration-1000 ${student.progress === 100 ? 'bg-green-500' :
                        student.progress > 50 ? 'bg-amber-500' : 'bg-red-500'
                    }`}
                style={{ width: `${student.progress}%` }}
            />
        </div>
        <span className={`text-[10px] font-black uppercase tracking-widest ${student.progress === 100 ? 'text-green-600' :
                student.progress > 50 ? 'text-amber-600' : 'text-red-600'
            }`}>
            {student.progress}%
        </span>
    </div>
</td>

// Update row click:
onClick={() => navigate(`/admin/students/${student.id}`)}
```

- [ ] **Step 3: Commit directory enhancements**

```bash
git add src/views/admin/StudentManagement.tsx
git commit -m "feat(admin): add completion progress and navigation to student table"
```

---

### Task 3: Implement Student Detail "Resume" Page

**Files:**
- Create: `src/views/admin/StudentDetail.tsx`

- [ ] **Step 1: Create basic layout and data fetching**

```tsx
import React, { useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, Button } from "flowbite-react";
import { 
    ChevronLeft, 
    User, 
    Mail, 
    Phone, 
    GraduationCap, 
    Calendar, 
    School, 
    ClipboardCheck,
    Check,
    X as XIcon,
    Save,
    RotateCcw
} from "lucide-react";
import { USER_REGISTRY } from "../../services/mockRegistry";
import { REQUIREMENTS_RECORDS } from "../../services/dataMocks";

const StudentDetail: React.FC = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [isEditing, setIsEditing] = useState(false);

    const student = useMemo(() => USER_REGISTRY.find(u => u.id === id), [id]);
    const reqRecord = useMemo(() => REQUIREMENTS_RECORDS.find(r => r.userId === id), [id]);

    if (!student) return <div>Student not found</div>;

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

             {/* Resume Card Content... */}
        </div>
    );
};
```

- [ ] **Step 2: Implement "Resume" sections (Info & Requirements)**

Include sections for Profile Header, Contact Grid, and Requirements Checklist.

- [ ] **Step 3: Implement View/Edit Toggle & Sticky Footer**

```tsx
{/* Sticky Footer */}
<div className="fixed bottom-0 right-0 left-64 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-t border-gray-100 dark:border-gray-800 p-6 flex justify-end gap-4 z-30 transition-all">
    {!isEditing ? (
        <Button 
            className="bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest px-8 shadow-lg shadow-primary-900/20"
            onClick={() => setIsEditing(true)}
        >
            Update Data
        </Button>
    ) : (
        <>
            <Button 
                color="gray" 
                className="rounded-2xl border-none bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 uppercase text-[10px] font-black tracking-widest px-6"
                onClick={() => setIsEditing(false)}
            >
                <RotateCcw size={14} className="mr-2" />
                Cancel
            </Button>
            <Button 
                className="bg-green-600 hover:bg-green-700 rounded-2xl uppercase text-[10px] font-black tracking-widest px-8 shadow-lg shadow-green-600/20"
                onClick={() => setIsEditing(false)}
            >
                <Save size={14} className="mr-2" />
                Save Changes
            </Button>
        </>
    )}
</div>
```

- [ ] **Step 4: Commit Student Detail page**

```bash
git add src/views/admin/StudentDetail.tsx
git commit -m "feat(admin): implement resume-style student detail page"
```

---

### Task 4: Cleanup & Verification

- [ ] **Step 1: Delete redundant view file**

```bash
rm src/views/admin/RequirementsMonitoring.tsx
```

- [ ] **Step 2: Remove old modal usage in StudentManagement**

Remove `selectedStudent` state related to modals and the modal components themselves if no longer needed.

- [ ] **Step 3: Final Verification**
- Start dev server: `npm run dev`
- Navigate to "Students".
- Check that progress bars are visible.
- Click a student -> navigates to `/admin/students/:id`.
- Verify Resume layout.
- Click "Update Data" -> fields become editable.
- Click "Save" -> fields become read-only.

- [ ] **Step 4: Commit cleanup**

```bash
git add .
git commit -m "chore(admin): cleanup redundant requirements view and modals"
```
