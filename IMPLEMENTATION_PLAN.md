# Implementation Plan

The core commerce implementation is complete. Ongoing work should preserve these constraints:

1. PostgreSQL remains the only primary database.
2. Schema changes use forward-only migrations and preserve commerce data.
3. Authentication signing state and uploaded media use backed-up persistent volumes.
4. Every admin mutation is authenticated, authorized, validated, and audited where appropriate.
5. Releases pass lint, type checking, unit tests, and the production build.
