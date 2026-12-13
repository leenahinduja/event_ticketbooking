# StagePass — Test & Coverage Report

**Date:** 2026-12-13  
**Scope:** Full backend (Spring Boot integration tests against `ticket_booking_test` MySQL) and frontend (Vitest + React Testing Library with mocked `fetch`), plus production frontend build and repository security audit.

---

## Summary

| Suite | Runner | Test Files / Suites | Tests | Passed | Failed | Skipped | Duration |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Backend | Gradle 9.9.4 + JUnit 5 + JaCoCo | 6 suites | 38 | 38 | 0 | 0 | 59.701s (test exec) / 2m 16s (build) |
| Frontend | Vitest v3.2.7 + React Testing Library + `@vitest/coverage-v8` | 7 files | 26 | 26 | 0 | 0 | 59.48s (43.97s tests) |
| Frontend Build | Vite v7.3.8 (`npm run build`) | — | — | — | — | — | 11.46s |
| **Combined** | | **13 suites** | **64** | **64** | **0** | **0** | |

---

## 1. Backend Test Results

**Command:**
```powershell
.\backend\gradlew.bat -p backend test jacocoTestReport --rerun-tasks --console=plain
```

All 6 Spring Boot integration test suites executed against the dedicated `ticket_booking_test` MySQL database (`spring.jpa.hibernate.ddl-auto=validate`) with `DB_PASSWORD` and `JWT_SECRET` loaded from environment variables.

### Suite Breakdown

| Test Suite | Tests | Failures | Errors | Skipped | Time (s) | Focus Areas Verified |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `AuthControllerIntegrationTest` | 7 | 0 | 0 | 0 | 42.835 | Registration (`USER` default & explicit `ADMIN`), duplicate email 409, password validation, sign-in tab role check, invalid credentials |
| `BackendApplicationTests` | 1 | 0 | 0 | 0 | 2.793 | Spring context startup & DB connectivity |
| `BookingHttpIntegrationTest` | 2 | 0 | 0 | 0 | 4.005 | Real servlet HTTP path-variable booking (`201 Created`) and 404 on unknown `/api/*` paths without turning into 401 via `/error` |
| `BookingIntegrationTest` | 12 | 0 | 0 | 0 | 6.135 | Booking rules, whole-number ticket validation (rejects `0`, negative, `2.5`, `"2"`, missing), past-event rejection, add-seats (`ADMIN` only & validation), cancellation ownership & once-only rule, price snapshot immutability, delete-with-bookings guard, concurrency safety (`PESSIMISTIC_WRITE`), `PUT /api/events/{id}` seat-change `409` guard |
| `EventCrudIntegrationTest` | 8 | 0 | 0 | 0 | 2.560 | Event creation, validation, upcoming event listing, `ADMIN` vs `USER` authorization, update, delete |
| `EventSearchIntegrationTest` | 8 | 0 | 0 | 0 | 1.373 | Upcoming-only search and combinable filters (`name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`) |
| **Total** | **38** | **0** | **0** | **0** | **59.701** | |

---

## 2. Backend Code Coverage (JaCoCo)

**Report Source:** `backend/build/reports/jacoco/test/jacocoTestReport.xml`

### Overall Metrics

| Metric | Covered | Missed | Total | Coverage |
| :--- | :---: | :---: | :---: | :---: |
| **Instructions** | 1,865 | 138 | 2,003 | **93.11%** |
| **Branches** | 82 | 26 | 108 | **75.93%** |
| **Lines** | 420 | 34 | 454 | **92.51%** |
| **Cyclomatic Complexity** | 155 | 44 | 199 | **77.89%** |
| **Methods** | 127 | 18 | 145 | **87.59%** |
| **Classes** | 33 | 0 | 33 | **100.00%** |

### Package Breakdown

| Package | Instruction | Branch | Line | Method | Class |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `com/ticketbooking/backend/controller` | 110 / 110 (**100.0%**) | — | 22 / 22 (**100.0%**) | 14 / 14 (**100.0%**) | 3 / 3 (**100.0%**) |
| `com/ticketbooking/backend/security` | 412 / 431 (**95.59%**) | 13 / 24 (54.17%) | 99 / 103 (**96.12%**) | 21 / 22 (95.45%) | 4 / 4 (**100.0%**) |
| `com/ticketbooking/backend/dto` | 257 / 271 (**94.83%**) | 5 / 8 (62.50%) | 35 / 38 (**92.11%**) | 16 / 16 (**100.0%**) | 11 / 11 (**100.0%**) |
| `com/ticketbooking/backend/exception` | 148 / 157 (**94.27%**) | 2 / 2 (**100.0%**) | 35 / 37 (**94.59%**) | 15 / 16 (93.75%) | 5 / 5 (**100.0%**) |
| `com/ticketbooking/backend/service` | 736 / 785 (**93.76%**) | 57 / 64 (**89.06%**) | 157 / 161 (**97.52%**) | 23 / 29 (79.31%) | 4 / 4 (**100.0%**) |
| `com/ticketbooking/backend/entity` | 199 / 241 (**82.57%**) | 5 / 10 (50.00%) | 71 / 90 (**78.89%**) | 37 / 46 (80.43%) | 5 / 5 (**100.0%**) |
| `com/ticketbooking/backend` | 3 / 8 (37.50%) | — | 1 / 3 (33.33%) | 1 / 2 (50.00%) | 1 / 1 (**100.0%**) |
| `com/ticketbooking/backend/repository` | — *(Spring Data interfaces)* | — | — | — | — |

*(Note: `BackendApplication.main()` is not invoked inside `@SpringBootTest`, accounting for the 5 missed instructions in `com/ticketbooking/backend`.)*

---

## 3. Frontend Test Results (Vitest + React Testing Library)

**Command:**
```powershell
cd frontend
npx vitest run --coverage
```

Tests run in `jsdom` with mocked `fetch` responses (`globalThis.fetch` spies).

### Test File Breakdown

| Test File | Tests | Passed | Failed | File Time (ms) | Scenarios Verified |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `src/test/admin.test.jsx` | 2 | 2 | 0 | 9255 | Admin nav/route protection for `USER`; `ADMIN` create, edit, add seats, delete, and API error alerts |
| `src/test/auth.test.jsx` | 6 | 6 | 0 | 8630 | Sign-in default, user registration, invalid login error, logout, Admin tab registration/badge/routing, wrong-tab sign-in rejection |
| `src/test/bookings.test.jsx` | 6 | 6 | 0 | 1126 | Loading/empty states, Cancel button eligibility & state update, cancel error banner, countdown display (`days/hours` and `< 1h` minutes), Invite Friends copy & clipboard error |
| `src/test/budgetFinder.test.jsx` | 4 | 4 | 0 | 9524 | Budget/group-size validation, cheapest-first filtering & prefilled booking count, empty state & Clear reset, non-wrapping full-width layout classes |
| `src/test/dashboards.test.jsx` | 2 | 2 | 0 | 4401 | User Home (hero, category chips, `Just added`, `Selling fast`, `All events`), Admin Dashboard (stat cards, table, create modal) |
| `src/test/events.test.jsx` | 3 | 3 | 0 | 6975 | Loading/empty states, combinable search filters & reset, booking seat updates, sold-out/started disabled state, error alerts |
| `src/test/ticketingUi.test.jsx` | 3 | 3 | 0 | 4058 | Category image & SVG fallback, date badge, `scheme-dark` date inputs, `"No upcoming events yet"`, confirmation & demo payment modal (`UPI`/`Card`, `"Pay ₹1500.00 and book"`) |
| **Total** | **26** | **26** | **0** | **59.48s total (43.97s tests)** | |

---

## 4. Frontend Code Coverage (Vitest V8)

**Provider:** `@vitest/coverage-v8`

| File | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **All files** | **97.56** | **89.60** | **93.47** | **97.56** | |
| `src/App.jsx` | 100.00 | 100.00 | 100.00 | 100.00 | — |
| `src/main.jsx` | 0.00 | 0.00 | 0.00 | 0.00 | 1–13 *(React DOM entrypoint)* |
| `src/api/client.js` | 93.33 | 75.00 | 100.00 | 93.33 | 21–22, 66–67 |
| `src/components/BookingConfirmModal.jsx` | 100.00 | 100.00 | 66.66 | 100.00 | — |
| `src/components/BudgetFinder.jsx` | 100.00 | 100.00 | 100.00 | 100.00 | — |
| `src/components/EventCard.jsx` | 100.00 | 100.00 | 100.00 | 100.00 | — |
| `src/components/EventFilters.jsx` | 100.00 | 100.00 | 77.77 | 100.00 | — |
| `src/components/EventFormModal.jsx` | 100.00 | 100.00 | 100.00 | 100.00 | — |
| `src/components/Feedback.jsx` | 100.00 | 100.00 | 100.00 | 100.00 | — |
| `src/components/Navbar.jsx` | 100.00 | 100.00 | 100.00 | 100.00 | — |
| `src/context/AuthContext.jsx` | 87.93 | 90.47 | 100.00 | 87.93 | 31–35, 70–71 |
| `src/pages/AdminEventsPage.jsx` | 96.44 | 77.77 | 100.00 | 96.44 | ...63, 177–178, 269 |
| `src/pages/AuthPage.jsx` | 100.00 | 96.87 | 81.81 | 100.00 | 40 |
| `src/pages/EventsPage.jsx` | 98.49 | 92.78 | 100.00 | 98.49 | 56–57, 122–124 |
| `src/pages/MyBookingsPage.jsx` | 97.60 | 92.50 | 100.00 | 97.60 | 28, 65–67 |
| `src/utils/format.js` | 96.42 | 70.00 | 100.00 | 96.42 | 44–45 |

---

## 5. Production Build & Security Checks

- **Frontend Production Build (`npm run build`):** Succeeded in `11.46s` (`dist/index.html` `0.47 kB`, `dist/assets/index-DEDvTbYV.css` `40.08 kB`, `dist/assets/index-C8w61pRS.js` `320.46 kB`).
- **Configuration & Secrets Audit:** Verified both `backend/src/main/resources/application.properties` and `backend/src/test/resources/application.properties` resolve credentials via `${DB_PASSWORD}` and `${JWT_SECRET}`, and `git grep` / commit history scans confirmed no hardcoded database passwords or JWT secrets appear in tracked files or commits.
