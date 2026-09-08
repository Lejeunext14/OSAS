# Graph Report - OMSCSync  (2026-09-08)

## Corpus Check
- 75 files · ~105,025 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 249 nodes · 229 edges · 18 communities detected
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 6 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 1|Community 1]]
- [[_COMMUNITY_Community 2|Community 2]]
- [[_COMMUNITY_Community 3|Community 3]]
- [[_COMMUNITY_Community 5|Community 5]]
- [[_COMMUNITY_Community 6|Community 6]]
- [[_COMMUNITY_Community 7|Community 7]]
- [[_COMMUNITY_Community 8|Community 8]]
- [[_COMMUNITY_Community 9|Community 9]]
- [[_COMMUNITY_Community 10|Community 10]]
- [[_COMMUNITY_Community 11|Community 11]]
- [[_COMMUNITY_Community 13|Community 13]]
- [[_COMMUNITY_Community 15|Community 15]]
- [[_COMMUNITY_Community 17|Community 17]]
- [[_COMMUNITY_Community 18|Community 18]]
- [[_COMMUNITY_Community 19|Community 19]]
- [[_COMMUNITY_Community 27|Community 27]]
- [[_COMMUNITY_Community 31|Community 31]]

## God Nodes (most connected - your core abstractions)
1. `DataIntegrationService` - 10 edges
2. `createManualBackup()` - 7 edges
3. `restoreBackup()` - 7 edges
4. `buildRequestError()` - 6 edges
5. `AuthService` - 6 edges
6. `RuleEngineService` - 6 edges
7. `ApiClient` - 5 edges
8. `resolveStorage()` - 5 edges
9. `refreshRecords()` - 3 edges
10. `clearFeedback()` - 3 edges

## Surprising Connections (you probably didn't know these)
- `emitApiRequestError()` --calls--> `buildRequestError()`  [INFERRED]
  src/services/apiErrorBus.ts → src/services/api.ts
- `useAuth()` --calls--> `ProtectedRoute()`  [INFERRED]
  src/context/AuthContext.tsx → src/components/ProtectedRoute.tsx
- `resolveCorsOptions()` --calls--> `mk()`  [INFERRED]
  server/src/app.ts → server/src/__tests__/core-api.test.ts

## Communities

### Community 0 - "Community 0"
Cohesion: 0.17
Nodes (6): ApiClient, buildRequestError(), DataImportError, statusTextFor(), emitApiRequestError(), loginAs()

### Community 1 - "Community 1"
Cohesion: 0.15
Nodes (4): emptyForm(), formFromEvent(), openAddModal(), openEditModal()

### Community 2 - "Community 2"
Cohesion: 0.31
Nodes (12): backupDir(), createManualBackup(), createNeonStorage(), dbUrl(), isObjectStorageConfigured(), listBackups(), resolveStorage(), restoreBackup() (+4 more)

### Community 3 - "Community 3"
Cohesion: 0.23
Nodes (2): DataIntegrationService, ImportValidationError

### Community 5 - "Community 5"
Cohesion: 0.22
Nodes (2): AuthService, handleSubmit()

### Community 6 - "Community 6"
Cohesion: 0.31
Nodes (5): formatDate(), formatSize(), handleRestore(), handleStartBackup(), refreshRecords()

### Community 7 - "Community 7"
Cohesion: 0.36
Nodes (8): buildOrgChecklistWorkbook(), buildSasWorkbook(), computeClearanceAnalytics(), computeComplianceSummary(), startOfWeekUtc(), styleHeader(), toDateString(), toOverallStatus()

### Community 8 - "Community 8"
Cohesion: 0.29
Nodes (3): resolveCorsOptions(), loginAs(), mk()

### Community 9 - "Community 9"
Cohesion: 0.38
Nodes (1): RuleEngineService

### Community 10 - "Community 10"
Cohesion: 0.4
Nodes (2): handleUpdateGlobalTerm(), refreshTerms()

### Community 11 - "Community 11"
Cohesion: 0.4
Nodes (2): fetchStudents(), handleDelete()

### Community 13 - "Community 13"
Cohesion: 0.7
Nodes (4): clearFeedback(), handleExecuteImport(), handleFileSelect(), loadHistory()

### Community 15 - "Community 15"
Cohesion: 0.5
Nodes (2): canManageEvent(), resolveOwnOrg()

### Community 17 - "Community 17"
Cohesion: 0.5
Nodes (2): ProtectedRoute(), useAuth()

### Community 18 - "Community 18"
Cohesion: 0.67
Nodes (2): handleClose(), handleComplete()

### Community 19 - "Community 19"
Cohesion: 0.67
Nodes (2): handleClose(), handleComplete()

### Community 27 - "Community 27"
Cohesion: 1.0
Nodes (2): fetchOrgs(), handleSaveOrg()

### Community 31 - "Community 31"
Cohesion: 1.0
Nodes (2): getOrgClearanceChecklist(), resolveOrganizationRequirementDef()

## Knowledge Gaps
- **Thin community `Community 3`** (13 nodes): `dataIntegration.service.ts`, `DataIntegrationService`, `.executeBatchImport()`, `.isKnownCourse()`, `.normalizeCourse()`, `.parseCsv()`, `.parseExcel()`, `.parseSpreadsheet()`, `.revalidateRecords()`, `.suggestMapping()`, `.validateRecords()`, `ImportValidationError`, `.constructor()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 5`** (9 nodes): `AuthService`, `.constructor()`, `.getCurrentUser()`, `.getInstance()`, `.login()`, `.logout()`, `authService.ts`, `Login.tsx`, `handleSubmit()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 9`** (7 nodes): `ruleEngine.service.ts`, `RuleEngineService`, `.evaluateClearance()`, `.getRequiredCodesForCourse()`, `.isKnownCourse()`, `.syncStudentRequirements()`, `.syncStudentRequirementsBatch()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 10`** (6 nodes): `Settings.tsx`, `CustomSwitch()`, `formatTermLabel()`, `handleUpdateGlobalTerm()`, `load()`, `refreshTerms()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 11`** (6 nodes): `fetchStudents()`, `handleDelete()`, `handleFilterChange()`, `normalizeStatus()`, `toggleStatus()`, `StudentManagement.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 15`** (5 nodes): `canManageEvent()`, `isValidType()`, `parseDate()`, `resolveOwnOrg()`, `calendar.routes.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 17`** (4 nodes): `ProtectedRoute()`, `useAuth()`, `ProtectedRoute.tsx`, `AuthContext.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 18`** (4 nodes): `handleChange()`, `handleClose()`, `handleComplete()`, `ManualEnrollmentWizard.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 19`** (4 nodes): `handleClose()`, `handleComplete()`, `nextStep()`, `AddOrganizationWizard.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 27`** (3 nodes): `fetchOrgs()`, `handleSaveOrg()`, `OrgManagement.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 31`** (3 nodes): `orgClearance.service.ts`, `getOrgClearanceChecklist()`, `resolveOrganizationRequirementDef()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `loginAs()` connect `Community 8` to `Community 0`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._