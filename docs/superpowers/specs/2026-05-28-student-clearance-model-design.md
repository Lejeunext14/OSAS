# Design Spec: Data-Driven Student Clearance Model

## 1. Overview
Refactor the Student Detail view to move from a manual clearance checkbox system to a derived state model based on verifiable data (Requirements, Violations, Payments).

## 2. Goals
- Single source of truth for student clearance.
- Integrated vertical flow for all student-related data.
- Real-time derived clearance status.
- High-fidelity, resume-style UI with Lucide icons and dark mode support.

## 3. Data Model (Local State)
- **Requirements**: `Array<{ id: string, name: string, status: 'Checked' | 'Pending' }>`
- **Violations**: `Array<{ id: string, title: string, date: string, status: 'Settled' | 'Pending' }>`
- **Organizations**: `Array<{ id: string, name: string, role: string }>`
- **Payments**: `Array<{ id: string, receiptNo: string, amount: string, date: string, status: 'Complete' | 'Pending' }>`

## 4. Derived Logic
```typescript
const overallClearance = useMemo(() => {
    const allReqsCleared = requirements.every(r => r.status === 'Checked');
    const allViolationsSettled = violations.every(v => v.status === 'Settled');
    const allPaymentsComplete = payments.every(p => p.status === 'Complete');
    
    return allReqsCleared && allViolationsSettled && allPaymentsComplete ? 'CLEARED' : 'PENDING';
}, [requirements, violations, payments]);
```

## 5. UI Architecture
### Sections (Vertical)
1. **Official Information** (Existing)
2. **Academic Profile / Bio** (Existing)
3. **Requirements Checklist** (Relocated from sidebar)
4. **Violation Records** (New)
5. **Organization Memberships** (New)
6. **Payment History** (New)

### Components
- **Section Wrapper**: Unified card with icon, title, and spacing.
- **Clearance Badge**: Prominent status indicator in the profile hero.
- **Status Switches**: Custom toggles/selects for edit mode.

## 6. Edit Mode Workflow
- `Update Records` button enters edit mode.
- Inline status updates (Dropdowns/Toggles) trigger real-time derived state.
- `Commit Changes` saves to mock registry (local state simulation).
- `Discard` reverts to last saved state.

## 7. Implementation Plan
1. Define mock data for Alex Burdell as a baseline.
2. Refactor `StudentDetail.tsx` structure.
3. Implement derived state logic.
4. Add new vertical sections with polished styling.
5. Update footer actions to handle bulk data commits.
