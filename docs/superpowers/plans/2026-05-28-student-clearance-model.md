# Student Clearance Model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor Student Detail view to a data-driven clearance model.

**Architecture:** Use local state to manage verifiable records (Requirements, Violations, Payments) and derive the overall clearance status in real-time.

**Tech Stack:** React, Tailwind CSS (Vanilla), Lucide Icons, Flowbite React components.

---

### Task 1: Refactor State and Types

**Files:**
- Modify: `src/views/admin/StudentDetail.tsx`

- [ ] **Step 1: Define new interfaces and update state initialization**

```typescript
interface Requirement {
    id: string;
    name: string;
    status: 'Checked' | 'Pending';
}

interface Violation {
    id: string;
    title: string;
    date: string;
    status: 'Settled' | 'Pending';
}

interface Payment {
    id: string;
    receiptNo: string;
    amount: string;
    date: string;
    status: 'Complete' | 'Pending';
}

interface OrgMembership {
    id: string;
    name: string;
    role: string;
}

// Inside component:
const [requirements, setRequirements] = useState<Requirement[]>([]);
const [violations, setViolations] = useState<Violation[]>([]);
const [payments, setPayments] = useState<Payment[]>([]);
const [organizations, setOrganizations] = useState<OrgMembership[]>([]);
```

- [ ] **Step 2: Initialize mock data in useEffect**

```typescript
useEffect(() => {
    // ... student lookup
    setRequirements([
        { id: "ssg", name: "SSG (Student Government)", status: "Checked" },
        { id: "lsc", name: "LSC (Library Student Council)", status: "Pending" },
        { id: "library", name: "Library Slip", status: "Pending" }
    ]);
    setViolations([
        { id: "v1", title: "Late Submission (Major Project)", date: "2024-05-15", status: "Pending" },
        { id: "v2", title: "Dress Code Violation", date: "2024-03-10", status: "Settled" }
    ]);
    setPayments([
        { id: "p1", receiptNo: "OR-12345", amount: "₱500.00", date: "2024-08-15", status: "Complete" },
        { id: "p2", receiptNo: "N/A", amount: "₱200.00", date: "N/A", status: "Pending" }
    ]);
    setOrganizations([
        { id: "o1", name: "SSG", role: "Officer" },
        { id: "o2", name: "PADC", role: "Member" }
    ]);
}, [id]);
```

### Task 2: Implement Derived Clearance Logic

**Files:**
- Modify: `src/views/admin/StudentDetail.tsx`

- [ ] **Step 1: Add useMemo for clearance derivation**

```typescript
const overallClearance = useMemo(() => {
    const allReqsCleared = requirements.every(r => r.status === 'Checked');
    const allViolationsSettled = violations.every(v => v.status === 'Settled');
    const allPaymentsComplete = payments.every(p => p.status === 'Complete');
    
    return allReqsCleared && allViolationsSettled && allPaymentsComplete ? 'CLEARED' : 'PENDING';
}, [requirements, violations, payments]);
```

- [ ] **Step 2: Add indicator to profile header**

```typescript
// After Student ID badge
<Badge color={overallClearance === 'CLEARED' ? 'success' : 'warning'} className="rounded-full px-4 py-1.5 text-[10px] font-black uppercase tracking-widest border border-current">
    Overall: {overallClearance}
</Badge>
```

### Task 3: Refactor UI into Vertical Sections

**Files:**
- Modify: `src/views/admin/StudentDetail.tsx`

- [ ] **Step 1: Remove sidebar column and move Requirements to main flow**
- [ ] **Step 2: Add Violation Records section**
- [ ] **Step 3: Add Organization Memberships section**
- [ ] **Step 4: Add Payment History section**

### Task 4: Implement Edit Mode Interactions

**Files:**
- Modify: `src/views/admin/StudentDetail.tsx`

- [ ] **Step 1: Update Requirement toggles to use new status model**
- [ ] **Step 2: Add inline status selects for Violations and Payments**
- [ ] **Step 3: Update handleSave to include all new record states**

```typescript
const handleSave = () => {
    // Simulated bulk save
    setIsEditing(false);
};
```

---
**Verification:**
1. Enter Edit Mode.
2. Mark all Requirements as 'Checked'.
3. Set all Violations to 'Settled'.
4. Set all Payments to 'Complete'.
5. Verify Header Badge changes to 'CLEARED'.
6. Verify Discard reverts changes.
