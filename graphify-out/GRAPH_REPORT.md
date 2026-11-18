# Graph Report - OMSCSync  (2026-11-18)

## Corpus Check
- 109 files · ~189,534 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 464 nodes · 621 edges · 24 communities detected
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 15 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 1|Community 1]]
- [[_COMMUNITY_Community 2|Community 2]]
- [[_COMMUNITY_Community 3|Community 3]]
- [[_COMMUNITY_Community 4|Community 4]]
- [[_COMMUNITY_Community 5|Community 5]]
- [[_COMMUNITY_Community 6|Community 6]]
- [[_COMMUNITY_Community 7|Community 7]]
- [[_COMMUNITY_Community 8|Community 8]]
- [[_COMMUNITY_Community 9|Community 9]]
- [[_COMMUNITY_Community 10|Community 10]]
- [[_COMMUNITY_Community 11|Community 11]]
- [[_COMMUNITY_Community 12|Community 12]]
- [[_COMMUNITY_Community 14|Community 14]]
- [[_COMMUNITY_Community 15|Community 15]]
- [[_COMMUNITY_Community 18|Community 18]]
- [[_COMMUNITY_Community 19|Community 19]]
- [[_COMMUNITY_Community 22|Community 22]]
- [[_COMMUNITY_Community 24|Community 24]]
- [[_COMMUNITY_Community 25|Community 25]]
- [[_COMMUNITY_Community 26|Community 26]]
- [[_COMMUNITY_Community 29|Community 29]]
- [[_COMMUNITY_Community 30|Community 30]]
- [[_COMMUNITY_Community 38|Community 38]]

## God Nodes (most connected - your core abstractions)
1. `DataIntegrationService` - 15 edges
2. `RuleEngineService` - 13 edges
3. `resolveStorage()` - 10 edges
4. `createBackup()` - 10 edges
5. `ApiClient` - 7 edges
6. `PushNotificationService` - 7 edges
7. `sanitizeFileName()` - 7 edges
8. `storeArchiveDocument()` - 7 edges
9. `enforceRetentionPolicy()` - 7 edges
10. `restoreBackup()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `emitApiRequestError()` --calls--> `buildRequestError()`  [INFERRED]
  src/services/apiErrorBus.ts → src/services/api.ts
- `storeArchiveDocument()` --calls--> `publishImportBatchToArchive()`  [INFERRED]
  server/src/services/documentStorage.service.ts → server/src/services/importArchive.service.ts
- `storeArchiveDocument()` --calls--> `main()`  [INFERRED]
  server/src/services/documentStorage.service.ts → server/src/scripts/backfill-publish-imports.ts
- `useAuth()` --calls--> `ProtectedRoute()`  [INFERRED]
  src/context/AuthContext.tsx → src/components/ProtectedRoute.tsx
- `resolveCorsOptions()` --calls--> `mk()`  [INFERRED]
  server/src/app.ts → server/src/__tests__/core-api.test.ts

## Communities

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (16): ImportValidationError, computeDecisionSupport(), hoursBetween(), pct(), getOrgClearanceChecklist(), resolveOrganizationRequirementDef(), autoAdvanceActiveTerm(), computeTermDates() (+8 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (11): ApiClient, buildRequestError(), DataImportError, getStoredToken(), statusTextFor(), emitApiRequestError(), emitSessionExpired(), resolveCorsOptions() (+3 more)

### Community 2 - "Community 2"
Cohesion: 0.18
Nodes (23): backupDir(), checkAndRunDueBackup(), computeNextRun(), createAutoBackup(), createBackup(), createManualBackup(), createNeonStorage(), dbUrl() (+15 more)

### Community 3 - "Community 3"
Cohesion: 0.14
Nodes (16): actorIdFor(), main(), publishImportBatchToArchive(), buildFullReportWorkbook(), buildImportBatchWorkbook(), buildOrgChecklistWorkbook(), buildSasWorkbook(), computeClearanceAnalytics() (+8 more)

### Community 4 - "Community 4"
Cohesion: 0.16
Nodes (12): archiveToReport(), baseName(), fileExtension(), formatBytes(), formatDate(), formatTerm(), handleVerify(), load() (+4 more)

### Community 5 - "Community 5"
Cohesion: 0.27
Nodes (16): archiveDocumentKey(), createLocalStorage(), createS3Storage(), documentKey(), downloadArchiveDocument(), downloadGuidelineDocument(), downloadRequirementDocument(), guidelineDocumentKey() (+8 more)

### Community 6 - "Community 6"
Cohesion: 0.21
Nodes (8): executeSaveTerm(), handleConfirmTermAction(), handleGenerateYear(), handleSaveTerm(), handleUpdateGlobalTerm(), refreshTerms(), resetTermForm(), termLabel()

### Community 7 - "Community 7"
Cohesion: 0.15
Nodes (5): canManageEvent(), resolveOwnOrg(), computeStudentAttendanceCompliance(), computeStudentAttendanceComplianceBatch(), pct()

### Community 8 - "Community 8"
Cohesion: 0.15
Nodes (4): emptyForm(), formFromEvent(), openAddModal(), openEditModal()

### Community 9 - "Community 9"
Cohesion: 0.25
Nodes (1): DataIntegrationService

### Community 10 - "Community 10"
Cohesion: 0.21
Nodes (1): RuleEngineService

### Community 11 - "Community 11"
Cohesion: 0.27
Nodes (9): formatDate(), formatSize(), handleRestore(), handleSaveSchedule(), handleStartBackup(), handleTriggerSchedule(), loadRecords(), loadSchedule() (+1 more)

### Community 12 - "Community 12"
Cohesion: 0.22
Nodes (2): AuthService, handleSubmit()

### Community 14 - "Community 14"
Cohesion: 0.29
Nodes (1): PushNotificationService

### Community 15 - "Community 15"
Cohesion: 0.29
Nodes (2): handleUploadGuideline(), loadGuidelines()

### Community 18 - "Community 18"
Cohesion: 0.4
Nodes (2): fetchStudents(), handleDelete()

### Community 19 - "Community 19"
Cohesion: 0.6
Nodes (5): clearFeedback(), handleExecuteImport(), handleFileSelect(), handleSheetsRowsFetched(), loadHistory()

### Community 22 - "Community 22"
Cohesion: 0.4
Nodes (2): downloadCsv(), handleExport()

### Community 24 - "Community 24"
Cohesion: 0.7
Nodes (4): fetchOrgs(), handleDeactivateOrg(), handleDeleteOrg(), handleSaveOrg()

### Community 25 - "Community 25"
Cohesion: 0.5
Nodes (2): handleClose(), reset()

### Community 26 - "Community 26"
Cohesion: 0.5
Nodes (2): ProtectedRoute(), useAuth()

### Community 29 - "Community 29"
Cohesion: 0.67
Nodes (2): handleClose(), handleComplete()

### Community 30 - "Community 30"
Cohesion: 0.67
Nodes (2): handleClose(), handleComplete()

### Community 38 - "Community 38"
Cohesion: 1.0
Nodes (2): handleSubmit(), resetAndClose()

## Knowledge Gaps
- **Thin community `Community 9`** (15 nodes): `DataIntegrationService`, `.addAlias()`, `.cleanName()`, `.computeNameSimilarity()`, `.computeNormalizedName()`, `.executeBatchImport()`, `.isKnownCourse()`, `.normalizeCourse()`, `.parseCsv()`, `.parseExcel()`, `.parseSpreadsheet()`, `.revalidateRecords()`, `.suggestMapping()`, `.updateAliasList()`, `.validateRecords()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 10`** (13 nodes): `RuleEngineService`, `.autoClearAttendanceRequirement()`, `.evaluateClearance()`, `.evaluateGoodMoralEligibility()`, `.getRequiredCodesForCourse()`, `.getRequiredDefinitionsForCourse()`, `.isKnownCourse()`, `.removeStaleOrgMemberships()`, `.syncDefaultOrgMemberships()`, `.syncDefaultOrgMembershipsBatch()`, `.syncOrgCustomRequirements()`, `.syncStudentRequirements()`, `.syncStudentRequirementsBatch()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 12`** (9 nodes): `AuthService`, `.constructor()`, `.getCurrentUser()`, `.getInstance()`, `.login()`, `.logout()`, `authService.ts`, `Login.tsx`, `handleSubmit()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 14`** (8 nodes): `PushNotificationService`, `.constructor()`, `.initServiceWorker()`, `.permission()`, `.requestPermission()`, `.send()`, `.supported()`, `pushNotification.service.ts`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 15`** (8 nodes): `formatBytes()`, `handleDeleteGuideline()`, `handleDownloadGuideline()`, `handleSasExport()`, `handleUploadGuideline()`, `loadGuidelines()`, `loadReport()`, `Overview.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 18`** (6 nodes): `fetchStudents()`, `handleDelete()`, `handleFilterChange()`, `normalizeStatus()`, `toggleStatus()`, `StudentManagement.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 22`** (6 nodes): `downloadCsv()`, `handleExport()`, `handleSort()`, `primitiveValue()`, `toCsvCell()`, `GrandTable.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 25`** (5 nodes): `handleClose()`, `handleFileChange()`, `handleSubmit()`, `reset()`, `AttendanceImportModal.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 26`** (4 nodes): `ProtectedRoute()`, `useAuth()`, `ProtectedRoute.tsx`, `AuthContext.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 29`** (4 nodes): `handleChange()`, `handleClose()`, `handleComplete()`, `ManualEnrollmentWizard.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 30`** (4 nodes): `handleClose()`, `handleComplete()`, `nextStep()`, `AddOrganizationWizard.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.
- **Thin community `Community 38`** (3 nodes): `handleSubmit()`, `resetAndClose()`, `LogViolationModal.tsx`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `DataIntegrationService` connect `Community 9` to `Community 0`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Why does `RuleEngineService` connect `Community 10` to `Community 0`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.09 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.14 - nodes in this community are weakly interconnected._