---
trigger: glob
globs: "backend/**/*.java, backend/pom.xml"
description: Backend Java 21 / Spring Boot rules and lazy SOP pointers.
---

# Backend Rules (Java 21 / Spring Boot)

- **Before editing Java code**: Read `docs/sop/03-BACKEND-SOP.md` (if not already in context). If modifying REST endpoints, DTOs, or error payloads, also read `docs/sop/06-API-SOP.md`.
- **Mandatory**:
  - Package root: `com.company.demo` (`config`, `common`, `employee/*`, `task/*`, `exception`).
  - Constructor injection only; never use field `@Autowired`.
  - Controllers validate `@Valid` DTOs and delegate immediately to services; zero business logic or repository calls in controllers.
  - Never expose `@Entity` classes directly in API requests/responses.
  - Centralize error handling in `@RestControllerAdvice` (`exception` package).
  - Do not add unnecessary Maven dependencies.
