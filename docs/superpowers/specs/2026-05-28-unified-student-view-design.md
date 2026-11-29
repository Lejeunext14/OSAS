# Design Spec: Unified Student Admin View (Page-Based)

Merging "Student Management" and "Requirements Monitoring" into a single, comprehensive "Students" dashboard with a dedicated detail page.

## 1. Overview
Consolidate the admin experience for student oversight. The primary "Students" page will serve as a directory. Clicking a student will navigate to a dedicated **Student Detail** page that presents information in a "Resume" format, integrating profile data and requirement tracking.

## 2. Navigation Changes
- **App.tsx**: 
    - Remove route `/admin/requirements-monitoring`.
    - Add dynamic route `/admin/students/:id` pointing to `StudentDetail.tsx`.
- **Sidebar.tsx**: Remove "Requirements Monitoring" navigation item.

## 3. Directory View (`StudentManagement.tsx`)
- Merge data from `REQUIREMENTS_RECORDS` into the student table.
- **New Column**: "Completion" (Progress bar + %).
- **Action**: Clicking a row (or the "Manage" button) navigates to `/admin/students/:id`.

## 4. Student Detail Page (`StudentDetail.tsx`)
A new view implementing the "Resume" layout.

### Layout Structure
- **Top Bar**: "Back to Directory" link + Page Title.
- **Main Content (Resume Card)**:
    - **Header**: Large Initials/Photo, Full Name, Student ID, and Status Badge.
    - **Section 1: Personal & Academic**: 
        - Grid layout showing Email, Phone, School ID, Course, and Enrollment Date.
        - Fields are static text in "View Mode" and inputs in "Edit Mode".
    - **Section 2: Requirements Tracking**:
        - Integrated list of requirements with status badges (Completed, In Progress, etc.).
        - In "Edit Mode", these become dropdowns/selectors.
- **Sticky Footer**:
    - **View Mode**: Single "Update Data" button.
    - **Edit Mode**: "Save Changes" and "Cancel" buttons.

## 5. Interaction Logic
1.  **Navigate**: Admin clicks student in table -> Navigates to page.
2.  **View**: Page loads in read-only "Resume" mode.
3.  **Edit**: Admin clicks "Update Data" in the footer -> Page fields become editable.
4.  **Save/Cancel**: Action persists changes or reverts to view mode.

## 6. Implementation Steps
- [ ] Refactor `Sidebar` and `App.tsx` navigation.
- [ ] Create `src/views/admin/StudentDetail.tsx`.
- [ ] Update `StudentManagement.tsx` table to include progress and navigation links.
- [ ] Migrate logic from `StudentProfileEditor` and `StudentRequirementsChecklist` into the new detail page.
