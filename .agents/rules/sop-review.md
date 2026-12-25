---
trigger: manual
description: Optional pre-handoff SOP compliance review checklist invoked explicitly with @sop-review.
---

# Manual SOP Compliance Audit Checklist

Run this audit before final delivery:
1. Run `node scripts/check-governance.mjs` and confirm zero violations.
2. Verify `AGENTS.md` remains concise (< 4 KB) with no inline SOP dumps.
3. Verify backend builds (`mvn test`) and all unit/slice tests pass after the final edit.
4. Verify frontend builds (`npm run build`) and unit tests pass after the final edit.
5. Verify no `standalone: true`, no field `@Autowired`, no `@Entity` in controllers, and no `SELECT *`.
6. Verify `docs/project/API-CONTRACT.md` matches implemented endpoints and Angular models.
