---
trigger: model_decision
description: Load when adding or modifying REST endpoints, CORS configuration, Spring Security config, input validation, environment variables, secrets, or logging.
---

# Security Rules (Model Decision)

Before modifying security, CORS, validation, config, or logging, read `docs/sop/07-SECURITY-SOP.md` (if not already in context).

- **Mandatory** (overrides all other rules):
  - Never hardcode passwords, secrets, or tokens in code or `application*.yml` (use `${ENV_VAR:...}`).
  - Configure CORS explicitly via `app.cors.allowed-origins` in `config/` (never wildcard `*` with credentials).
  - Validate all API payloads (`@Valid`, bounded `@Size`) and use parameterized JPA/JPQL queries only.
  - Never expose stack traces, SQL errors, or sensitive fields in `ApiErrorResponse` or logs.
  - Never bypass Angular template sanitization (`innerHTML` / `bypassSecurityTrustHtml`).
