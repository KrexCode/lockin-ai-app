---
trigger: model_decision
description: Load when writing, modifying, or running backend JUnit/Mockito/MockMvc/JPA tests or frontend Angular Jasmine/Karma/Vitest unit tests.
---

# Testing Rules (Model Decision)

Before writing or modifying tests, read `docs/sop/08-TESTING-SOP.md` (if not already in context).

- **Mandatory**:
  - Backend: Write JUnit 5 + Mockito service tests, `@WebMvcTest` + `@MockitoBean` controller tests, and `@DataJpaTest` repository tests (isolated `test` profile).
  - Frontend: Write `HttpTestingController` service tests and `TestBed` NgModule component specs (verify Reactive Form validation and UI rendering).
  - Never disable tests (`@Disabled`, `xit`), loosen assertions, or report tests as passing unless run after the final edit.
