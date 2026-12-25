---
trigger: always_on
description: Minimal global architecture guardrails and progressive SOP routing.
---

# Architecture Guardrails (Always-On)

- **Monorepo Layout**: `backend/` (Spring Boot), `frontend/` (Angular 21 NgModules), `docs/sop/`, `docs/project/`, `scripts/`.
- **Scope Discipline**: Implement only Employee & Task CRUD + Task Assignment + Dashboard counts. Do not add unrequested features or libraries.
- **Layer Isolation**:
  - Backend: `controller` -> `service` -> `repository` -> `entity`. Never expose entities in controllers.
  - Frontend: `core/` (singletons), `shared/` (reusable UI), `features/` (lazy-loaded NgModules).
- **Progressive Loading**: Read `docs/sop/02-ARCHITECTURE-SOP.md` only when changing module boundaries, packages, or cross-cutting architecture. For docs-only edits, do not load code SOPs.
