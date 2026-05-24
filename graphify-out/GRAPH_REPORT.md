# Graph Report - OMSCSync  (2026-05-24)

## Corpus Check
- 31 files · ~25,634 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 57 nodes · 32 edges · 2 communities detected
- Extraction: 84% EXTRACTED · 16% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 1|Community 1]]

## God Nodes (most connected - your core abstractions)
1. `AuthService` - 6 edges
2. `useAuth()` - 5 edges
3. `OrgDashboard()` - 2 edges
4. `handleSubmit()` - 2 edges
5. `StudentDashboard()` - 2 edges
6. `Profile()` - 2 edges
7. `ProtectedRoute()` - 2 edges

## Surprising Connections (you probably didn't know these)
- `useAuth()` --calls--> `OrgDashboard()`  [INFERRED]
  src/context/AuthContext.tsx → src/views/OrgDashboard.tsx
- `useAuth()` --calls--> `StudentDashboard()`  [INFERRED]
  src/context/AuthContext.tsx → src/views/StudentDashboard.tsx
- `useAuth()` --calls--> `Profile()`  [INFERRED]
  src/context/AuthContext.tsx → src/views/Profile.tsx
- `useAuth()` --calls--> `ProtectedRoute()`  [INFERRED]
  src/context/AuthContext.tsx → src/components/ProtectedRoute.tsx

## Communities

### Community 0 - "Community 0"
Cohesion: 0.2
Nodes (5): ProtectedRoute(), useAuth(), OrgDashboard(), Profile(), StudentDashboard()

### Community 1 - "Community 1"
Cohesion: 0.22
Nodes (2): AuthService, handleSubmit()

## Knowledge Gaps
- **Thin community `Community 1`** (9 nodes): `AuthService`, `.constructor()`, `.getCurrentUser()`, `.getInstance()`, `.login()`, `.logout()`, `authService.ts`, `Login.tsx`, `handleSubmit()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Are the 4 inferred relationships involving `useAuth()` (e.g. with `OrgDashboard()` and `StudentDashboard()`) actually correct?**
  _`useAuth()` has 4 INFERRED edges - model-reasoned connections that need verification._