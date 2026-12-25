---
trigger: glob
globs: "frontend/src/**/*.ts, frontend/src/**/*.html, frontend/src/**/*.scss"
description: Frontend Angular 21 NgModule rules and lazy SOP pointers.
---

# Frontend Rules (Angular 21 NgModules)

- **Before editing Angular code**: Read `docs/sop/04-FRONTEND-SOP.md` (if not already in context). If modifying API contracts or models, check `docs/project/API-CONTRACT.md`.
- **Mandatory**:
  - Use **NgModule** architecture (`AppModule` + lazy-loaded feature modules `EmployeeModule`, `TaskModule`, `DashboardModule` or `TaskModule` dashboard). **Never** convert components to `standalone: true`.
  - Keep all HTTP calls inside Angular services using `HttpClient` and typed TypeScript interfaces.
  - Use **Reactive Forms** (`FormBuilder`, `Validators`) for all create/edit forms.
  - Route HTTP errors through the centralized core `HttpInterceptor` / error handler.
  - Keep components focused on presentation and form/view orchestration.
