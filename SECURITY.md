# Security and privacy

This is a hackathon prototype. Use disposable, fictional data when exploring the app. Avoid real identity cards, bank details and personal records. Scheme providers make all official decisions.

## Reporting

Use the private vulnerability reporting option in the repository Security tab if available. Otherwise contact the owner privately through a verified channel. Never include credentials, identity images, session cookies, database exports or personal records in a public issue. Use a minimal, redacted example.

## Development

- This snapshot contains source code and catalogue definitions. The local database and deployment credentials are excluded. There is no shared reviewer login.
- Use Node.js 24 LTS. Run the local API on loopback. Store real configuration in your hosting provider’s secret store. Keep private variables out of the Vite client and all variables starting with VITE_.
- Server sessions use an HttpOnly cookie and a per-process development signing key if JWT_SECRET is absent. Production requires a private high-entropy JWT_SECRET of at least 32 characters. Generate a new random value in a password manager. Rotating the signing secret invalidates existing sessions.
- The administrator setup tools expect private, process-scoped variables. See the README for local reviewer setup. For owner maintenance, scripts/createAdmin.js accepts ADMIN_USERNAME or ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD. Use a unique password of 12 to 128 characters. An existing matching administrator may be updated. Never commit these values or paste them into command history.
- Mock release tests work without a linked project. Real releases require a separately linked Vercel project, private YS_VERCEL_PROJECT_ID, YS_VERCEL_ORG_ID and YS_PROD_DOMAIN settings, plus a verified database target. Review the owner-specific release script, backups and recovery procedure before using it. The GitHub publication process does not run a deployment.
- The identity autofill tool is for editable suggestions. Document attachments submitted for review are distinct from browser OCR. Use sample files only. An application reviewed here does not represent government approval.

## Before using real records

Review session revocation and expiration, login throttling, CSRF defenses, data retention, administrator access, attachment safety, database permissions, TLS verification, and the privacy implications of optional external providers. Arrange a separate security review before using sensitive data. Secret scanning and tests are useful checks but cannot establish production readiness.
