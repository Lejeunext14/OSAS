# Graph Report - OMSCSync  (2026-05-27)

## Corpus Check
- 45 files · ~46,893 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 93 nodes · 52 edges · 2 communities detected
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 2|Community 2]]

## God Nodes (most connected - your core abstractions)
1. `AuthService` - 6 edges
2. `useAuth()` - 3 edges
3. `handleSubmit()` - 2 edges
4. `ProtectedRoute()` - 2 edges
5. `AuthLayout()` - 2 edges

## Surprising Connections (you probably didn't know these)
- `useAuth()` --calls--> `ProtectedRoute()`  [INFERRED]
  src/context/AuthContext.tsx → src/components/ProtectedRoute.tsx
- `AuthLayout()` --calls--> `useAuth()`  [INFERRED]
  src/layouts/authlayout.tsx → src/context/AuthContext.tsx

## Communities

### Community 0 - "Community 0"
Cohesion: 0.22
Nodes (2): AuthService, handleSubmit()

### Community 2 - "Community 2"
Cohesion: 0.33
Nodes (3): ProtectedRoute(), useAuth(), AuthLayout()

## Knowledge Gaps
- **Thin community `Community 0`** (9 nodes): `AuthService`, `.constructor()`, `.getCurrentUser()`, `.getInstance()`, `.login()`, `.logout()`, `authService.ts`, `Login.tsx`, `handleSubmit()`
  Too small to be a meaningful cluster - may be noise or needs more connections extracted.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Are the 2 inferred relationships involving `useAuth()` (e.g. with `ProtectedRoute()` and `AuthLayout()`) actually correct?**
  _`useAuth()` has 2 INFERRED edges - model-reasoned connections that need verification._