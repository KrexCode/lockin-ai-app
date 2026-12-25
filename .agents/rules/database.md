---
trigger: glob
globs: "backend/src/main/resources/db/**, backend/**/entity/*.java, backend/**/repository/*.java"
description: Database, JPA entity, repository, and Flyway migration rules.
---

# Database Rules (PostgreSQL & Isolated Persistence)

- **Before editing schema, migrations, entities, or queries**: Read `docs/sop/05-DATABASE-SOP.md` (if not already in context).
- **Mandatory**:
  - Use versioned Flyway migrations under `backend/src/main/resources/db/migration/`; never rely on `ddl-auto=create/update` in production/runtime config (`validate` only).
  - Never perform destructive schema changes (`DROP TABLE`, `DROP COLUMN`, `TRUNCATE`) without explicit approval.
  - Define explicit PKs, FKs, check constraints, and indexes for query filters/joins.
  - Never use `SELECT *` in native/custom queries.
  - Annotate write service methods with `@Transactional` and read methods with `@Transactional(readOnly = true)`.
  - Keep PostgreSQL-specific SQL/config isolated from domain services so Oracle/MySQL dialects can be added later.
