# StagePass — Event Ticket Booking

A full-stack event ticket booking platform built with **Spring Boot** (Java 17, MySQL, JWT) and **React + Tailwind CSS** (Vite, Vitest). Users can browse upcoming events, search with combinable filters, find events within a group budget, book tickets with concurrency-safe seat locking, track live countdowns, invite friends, and manage bookings; admins manage the event catalog and seat capacity from a dedicated dashboard.

---

## Features

### Core Features
- **Authentication & Role Separation**: User and Admin tabs for Sign In and Registration (`USER` / `ADMIN`), BCrypt password hashing, stateless JWT tokens, wrong-tab login rejection, and role-based post-login redirects (`/` for users, `/admin` for admins).
- **Upcoming Events & Combinable Search**: Lists upcoming events sorted by date; `GET /api/events/search` combines optional `name` (partial, case-insensitive), `venue` (partial, case-insensitive), `category`, date range (`from`, `to`), and price range (`minPrice`, `maxPrice`).
- **Ticket Booking & Concurrency Control**: Whole-number ticket validation (rejects `0`, negative, `2.5`, `"2"`, or missing), disables booking for sold-out or already started events, locks event rows (`SELECT ... FOR UPDATE`) to prevent overbooking, and freezes `totalPrice` at booking time.
- **My Bookings & Conditional Cancellation**: Displays the logged-in user's bookings (newest first); allows cancellation only by the booking owner before the event starts, returning seats once even under concurrent double-cancel requests.
- **Admin Dashboard**: Stat cards (Upcoming Events, Seats Available, Sold Out, Selling Fast), events table with inline **Add Seats**, popup modal for creating/editing events, and `409 Conflict` guards preventing deletion or `seatsAvailable` overwrites on events with bookings.

### Extra Features *(Beyond Base Specification)*
- **Budget Finder *(Extra)***: Filters upcoming, unstarted events where `ticketPrice * people <= budget` and `seatsAvailable >= people` (cheapest first), displays total cost and remaining budget, and prefills the group ticket count on matching cards.
- **Live Countdown *(Extra)***: Confirmed future bookings display `"Starts in X days Y hours"` (or minutes when under 1 hour); hidden for started or cancelled bookings.
- **Invite Friends *(Extra)***: Confirmed future bookings include a one-click **Invite Friends** button that copies a shareable message (event name, venue, date, and time) to the clipboard.
- **Demo Payment Step *(Extra)***: Booking confirmation modal offers a simulated **UPI** or **Card** choice (*"Demo payment, no money is charged"*, collecting no sensitive payment details) with a **`Pay ₹<total> and book`** action.
- **User Home Discovery *(Extra)***: Spotlight hero for the next upcoming event, category filter chips, category photography with SVG fallback, date badges, dark-themed date-time pickers, and *All events* / *Just added* / *Selling fast* views.

---

## Tech Stack

- **Backend**: Java 17, Spring Boot 4.2.0, Spring Web MVC, Spring Security (Stateless JWT via `jjwt` 0.12.6), Spring Data JPA / Hibernate (`mysql-connector-j`), Jakarta Validation, Gradle 9.9.4 Wrapper
- **Database**: MySQL 8
- **Frontend**: React 19, React Router 7, Tailwind CSS 4, Vite 7, Lucide Icons
- **Testing & Coverage**: JUnit 5, Spring MockMvc & real embedded Tomcat HTTP integration tests, JaCoCo; Vitest 3.2.7, React Testing Library, `@vitest/coverage-v8`

---

## Architecture

### System Flow

```mermaid
flowchart LR
    UI["React 19 SPA\n(Vite + Tailwind CSS 4)"] -->|Bearer JWT + JSON| SEC["Spring Security\n(CORS + JWT Filter)"]
    SEC --> CTRL["REST Controllers\n(Auth / Events / Bookings)"]
    CTRL --> SVC["Service Layer\n(@Transactional + Locking)"]
    SVC --> REPO["JPA Repositories\n(Pessimistic Lock + Specs)"]
    REPO --> DB[("MySQL 8\n(ticket_booking)")]
```

### Folder Structure

```text
├── backend/
│   ├── gradlew / gradlew.bat
│   ├── build.gradle
│   └── src/main/java/com/ticketbooking/backend/
│       ├── controller/    # AuthController, EventController, BookingController
│       ├── dto/           # Request/Response records + StrictWholeIntegerDeserializer
│       ├── entity/        # User, Event, Booking, Role, BookingStatus
│       ├── exception/     # Custom HTTP exceptions + GlobalExceptionHandler
│       ├── repository/    # JPA repositories + PESSIMISTIC_WRITE lock queries
│       ├── security/      # SecurityConfig, JwtService, JwtAuthenticationFilter, UserDetails
│       └── service/       # AuthService, EventCatalogService, EventMapper, BookingService
├── database/
│   ├── schema.sql         # Core schema (users, events, bookings)
│   └── sample-data.sql    # 8 sample 2027 Indian events (SMP001–SMP008)
├── frontend/
│   ├── public/images/     # Category photos + fallback.svg
│   └── src/
│       ├── api/           # Fetch API client & auto-logout handling
│       ├── components/    # Navbar, EventCard, EventFilters, BudgetFinder, BookingConfirmModal, EventFormModal
│       ├── context/       # AuthContext (session persistence & role helpers)
│       ├── pages/         # AuthPage, EventsPage, MyBookingsPage, AdminEventsPage
│       ├── test/          # Vitest + React Testing Library test suites
│       └── utils/         # Formatting & countdown helpers
├── screenshots/           # Application UI screenshots
├── README.md
└── TEST_REPORT.md         # Detailed backend & frontend test + coverage report
```

---

## Key Design Decisions

- **Layering & Thin Controllers**: `controller -> service -> repository` with dedicated request/response records and [EventMapper.java](backend/src/main/java/com/ticketbooking/backend/service/EventMapper.java); entities are never exposed directly in API responses.
- **Concurrency Control Without Schema Changes**: Rather than altering [database/schema.sql](database/schema.sql) with a `@Version` column, event and booking mutations use JPA `LockModeType.PESSIMISTIC_WRITE` (`SELECT ... FOR UPDATE`). Concurrent requests for the last seats, double cancellations, and concurrent admin updates serialize cleanly at the row level.
- **Admin Seat Integrity Guard**: Once an event has bookings, `PUT /api/events/{id}` rejects any change to `seatsAvailable` with `409 Conflict` and instructs the admin to use `/add-seats`, preventing stale edit forms from overwriting live bookings.
- **Strict Whole-Number Deserialization**: [StrictWholeIntegerDeserializer.java](backend/src/main/java/com/ticketbooking/backend/dto/StrictWholeIntegerDeserializer.java) ensures fractional values (`2.5`) and quoted strings (`"2"`) are rejected with `400 Bad Request` rather than silently truncated or coerced.
- **Price Snapshot**: `totalPrice = ticketPrice * tickets` (scaled to 2 decimal places) is calculated and stored on the booking at booking time so later ticket price updates never alter past receipts.
- **IDE-Independent Parameter Binding & Error Dispatch Handling**: Explicit `@PathVariable("id")` and `@RequestParam` names work even when compiled without `-parameters`, while [SecurityConfig.java](backend/src/main/java/com/ticketbooking/backend/security/SecurityConfig.java) permits `DispatcherType.ERROR` / `/error` and [GlobalExceptionHandler.java](backend/src/main/java/com/ticketbooking/backend/exception/GlobalExceptionHandler.java) handles routing/unexpected errors so they never turn into false `401 Unauthorized` responses.

---

## Business Rules

- **Email Normalization & Uniqueness**: Registration trims and lowercases email addresses; duplicate emails return `409 Conflict` ([AuthService.java](backend/src/main/java/com/ticketbooking/backend/service/AuthService.java)).
- **Role-Tab Enforcement**: Login validates `accountType` when provided so a `USER` signing in on the `Admin` tab (or vice versa) receives a clear `400 Bad Request` prompt.
- **Event Code Uniqueness**: Duplicate `eventCode` values on creation or conflicting renames return `409 Conflict`, while an event can keep its own `eventCode` on update ([EventCatalogService.java](backend/src/main/java/com/ticketbooking/backend/service/EventCatalogService.java)).
- **Upcoming Visibility**: `GET /api/events` and `GET /api/events/search` return only upcoming events (`eventDateTime > now`), ordered by `eventDateTime ASC`.
- **Booking Validation**: Booking rejects non-whole-number or `< 1` ticket counts (`400`), missing events (`404`), events whose start time has passed (`400`), and counts exceeding `seatsAvailable` (`400`).
- **Cancellation Rules**: `POST /api/bookings/{id}/cancel` verifies booking exists (`404`) -> caller is booking owner (`403 Forbidden`) -> booking is not already cancelled (`400`) -> event has not started (`400`) -> atomically marks `CANCELLED` and restores `tickets` to `seatsAvailable` ([BookingService.java](backend/src/main/java/com/ticketbooking/backend/service/BookingService.java)).
- **Delete Guard**: `DELETE /api/events/{id}` returns `409 Conflict` if the event already has bookings.

---

## Setup Guide

### Prerequisites
- **JDK 17+**
- **Gradle Wrapper** (included in `backend/gradlew` and `backend/gradlew.bat`)
- **Node.js 20+** and `npm`
- **MySQL 8+**

### 1. Database & Seed Data
Create both the development (`ticket_booking`) and test (`ticket_booking_test`) databases and application user, then apply [database/schema.sql](database/schema.sql) to **both** databases.

Run [database/sample-data.sql](database/sample-data.sql) **once on `ticket_booking` only** (never on `ticket_booking_test`, which integration tests wipe and populate themselves):

#### Windows (PowerShell)
```powershell
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS ticket_booking; CREATE DATABASE IF NOT EXISTS ticket_booking_test; CREATE USER IF NOT EXISTS 'ticket_app'@'localhost' IDENTIFIED BY 'YOUR_DB_PASSWORD'; GRANT ALL PRIVILEGES ON ticket_booking.* TO 'ticket_app'@'localhost'; GRANT ALL PRIVILEGES ON ticket_booking_test.* TO 'ticket_app'@'localhost'; FLUSH PRIVILEGES;"
Get-Content database\schema.sql -Raw | mysql -u ticket_app -p -D ticket_booking
Get-Content database\schema.sql -Raw | mysql -u ticket_app -p -D ticket_booking_test
Get-Content database\sample-data.sql -Raw | mysql -u ticket_app -p -D ticket_booking
```

#### macOS / Linux (bash / zsh)
```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS ticket_booking; CREATE DATABASE IF NOT EXISTS ticket_booking_test; CREATE USER IF NOT EXISTS 'ticket_app'@'localhost' IDENTIFIED BY 'YOUR_DB_PASSWORD'; GRANT ALL PRIVILEGES ON ticket_booking.* TO 'ticket_app'@'localhost'; GRANT ALL PRIVILEGES ON ticket_booking_test.* TO 'ticket_app'@'localhost'; FLUSH PRIVILEGES;"
mysql -u ticket_app -p ticket_booking < database/schema.sql
mysql -u ticket_app -p ticket_booking_test < database/schema.sql
mysql -u ticket_app -p ticket_booking < database/sample-data.sql
```

### 2. Environment Variables
Both [backend/src/main/resources/application.properties](backend/src/main/resources/application.properties) and [backend/src/test/resources/application.properties](backend/src/test/resources/application.properties) require these environment variables (no secrets are hardcoded in the repository):

| Variable | Description | Example Value |
| --- | --- | --- |
| `DB_PASSWORD` | Password for MySQL user `ticket_app` | `your_mysql_password` |
| `JWT_SECRET` | HMAC-SHA256 signing secret (minimum 32 bytes) | `replace_with_a_strong_secret_at_least_32_characters` |

#### Windows (PowerShell)
```powershell
$env:DB_PASSWORD = "your_mysql_password"
$env:JWT_SECRET = "replace_with_a_strong_secret_at_least_32_characters"
```

#### macOS / Linux (bash / zsh)
```bash
export DB_PASSWORD="your_mysql_password"
export JWT_SECRET="replace_with_a_strong_secret_at_least_32_characters"
```

### 3. Run the Application

#### Backend (`http://localhost:8080`)
- Windows (PowerShell):
  ```powershell
  cd backend
  .\gradlew.bat bootRun
  ```
- macOS / Linux:
  ```bash
  cd backend
  ./gradlew bootRun
  ```

#### Frontend (`http://localhost:5173`)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser (Vite proxies `/api` requests to `http://localhost:8080`).

### 4. Testing & Coverage Reports
- **Backend** (use `.\gradlew.bat` on Windows or `./gradlew` on macOS/Linux):
  ```bash
  cd backend
  ./gradlew test jacocoTestReport
  ```
  - HTML Test Report: `backend/build/reports/tests/test/index.html`
  - JaCoCo HTML Report: `backend/build/reports/jacoco/test/html/index.html`
- **Frontend**:
  ```bash
  cd frontend
  npm test
  npx vitest run --coverage
  npm run build
  ```
- **Troubleshooting tests**: Ensure MySQL 8+ is running locally, `ticket_booking_test` has tables loaded from [database/schema.sql](database/schema.sql), and `DB_PASSWORD` & `JWT_SECRET` are set in your shell/IDE environment.

---

## API Summary

| Method | Endpoint | Access | Description | Main Status Codes |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a `USER` or `ADMIN` (`accountType`) and return JWT + user DTO | `201, 400, 409` |
| `POST` | `/api/auth/login` | Public | Authenticate credentials (`accountType` tab check) and return JWT | `200, 400, 401` |
| `GET` | `/api/events` | Authenticated | List upcoming events (`eventDateTime > now`) sorted ascending | `200, 401` |
| `GET` | `/api/events/search` | Authenticated | Filter upcoming events by `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` | `200, 400, 401` |
| `POST` | `/api/events` | `ADMIN` | Create a new upcoming event | `201, 400, 401, 403, 409` |
| `PUT` | `/api/events/{id}` | `ADMIN` | Update event details (`409` if `seatsAvailable` changed when bookings exist) | `200, 400, 401, 403, 404, 409` |
| `DELETE` | `/api/events/{id}` | `ADMIN` | Delete an event that has no bookings | `204, 401, 403, 404, 409` |
| `POST` | `/api/events/{id}/add-seats` | `ADMIN` | Atomically add whole-number seats (`>= 1`) to an event | `200, 400, 401, 403, 404` |
| `POST` | `/api/events/{id}/book` | Authenticated | Book whole-number tickets (`>= 1`) for an unstarted event and deduct seats | `201, 400, 401, 404` |
| `GET` | `/api/bookings/me` | Authenticated | Return the logged-in user's bookings (newest first) | `200, 401` |
| `POST` | `/api/bookings/{id}/cancel` | Owner | Cancel own confirmed future booking once and restore seats | `200, 400, 401, 403, 404` |

---

## Test Report

Full breakdown in [TEST_REPORT.md](TEST_REPORT.md):

- **Backend (`./gradlew test jacocoTestReport`):** **38 / 38 passed**, 0 failed, 0 skipped (6 integration test suites against `ticket_booking_test`)
- **JaCoCo Coverage (`backend/build/reports/jacoco/test/jacocoTestReport.xml`):**
  - **Overall:** **93.11%** instruction (1,865/2,003), **92.51%** line (420/454), **75.93%** branch (82/108), **100.0%** class (33/33)
  - `controller`: **100.0%** line (22/22) | `service`: **97.52%** line (157/161), **89.06%** branch (57/64) | `security`: **96.12%** line (99/103) | `exception`: **94.59%** line (35/37), **100.0%** branch (2/2)
- **Frontend (`npx vitest run --coverage`):** **26 / 26 passed** across 7 test files (mocked `fetch` in `jsdom`)
- **Frontend V8 Coverage:** **97.56%** statements, **89.60%** branches, **93.47%** functions, **97.56%** lines
- **Frontend Production Build (`npm run build`):** Built cleanly in `11.46s`

---

## TDD Approach

Features and bug fixes were developed test-first (**Red -> Green -> Refactor**):
1. Write failing tests reproducing the requirement or defect and commit (`test: ...`).
2. Implement the minimal fix or feature so all backend/frontend tests pass and commit (`feat: ...` / `fix: ...`).
3. Refactor and keep coverage high without breaking existing tests.

---

## Screenshots

### Authentication (User & Admin Tabs)

| Sign In | Create Account |
| :---: | :---: |
| ![Sign In](screenshots/sign-in.png) | ![Create Account](screenshots/register.jpg) |

### User Home, Search Filters & Budget Finder

![User Home Hero, Search & Budget Finder](screenshots/user-home-filters.png)

![User Home Category Chips & Event Cards](screenshots/user-home-events.jpg)

### Booking Confirmation & Demo Payment Modal

![Booking Confirmation & Demo Payment](screenshots/booking-modal.png)

### My Bookings (Countdown, Invite Friends & Cancel)

![My Bookings](screenshots/my-bookings.png)

### Admin Dashboard & Create Event Modal

![Admin Dashboard](screenshots/admin-dashboard.jpg)

![Create New Event Modal](screenshots/admin-create-event.png)

---

## Known Limitations

- Admin sign-up is open for demo purposes; a production system would require approval or invite verification.
- Payment inside the booking confirmation modal is simulated (UPI/Card selection with no payment details collected and no external payment gateway integration).
- The JWT session is persisted in `localStorage` (standard XSS trade-off compared to `HttpOnly` cookies).
- Both the User Home and Admin Dashboard read upcoming events (`GET /api/events`), so past events are not listed in the admin table.
- Not deployed to a cloud host.

---

## Image Credits and Licences

All category photos in `frontend/public/images/` are free-licence assets from Wikimedia Commons (with a custom local SVG fallback at `frontend/public/images/fallback.svg`):

| Category | File | Source | Licence |
| --- | --- | --- | --- |
| `concert` | `concert.jpg` | [File:Drummer plays with energy under bright stage lights.jpg](https://commons.wikimedia.org/wiki/File:Drummer_plays_with_energy_under_bright_stage_lights.jpg) | CC BY 2.0 |
| `conference` | `conference.jpg` | [File:Assaf Rappaport - TechCrunch Disrupt 2024.jpg](https://commons.wikimedia.org/wiki/File:Assaf_Rappaport_-_TechCrunch_Disrupt_2024.jpg) | CC BY 2.0 |
| `sports` | `sports.jpg` | [File:Ekana International Football Stadium.jpg](https://commons.wikimedia.org/wiki/File:Ekana_International_Football_Stadium.jpg) | CC0 (Public Domain) |
| `theatre` | `theatre.jpg` | [File:Küçük Tiyatro.jpg](https://commons.wikimedia.org/wiki/File:K%C3%BC%C3%A7%C3%BCk_Tiyatro.jpg) | CC BY-SA 4.0 |
| Fallback | `fallback.svg` | Project-authored vector illustration | Project repository |

---

## My AI Usage

### Tools & Roles
- **Antigravity** wrote most of the backend and frontend code and tests from my prompts, committed, and pushed.
- **Claude** helped me plan, wrote the initial `schema.sql` and most prompts, and helped review reports.

### What I Did Not Delegate
- Defined the feature roadmap, business rules from the specification PDF, UI changes, and strict TDD workflow constraints (separate `test:` and `feat:` commits, no schema changes, no hardcoded secrets).
- Set up the local MySQL databases (`ticket_booking` and `ticket_booking_test`), environment variables (`DB_PASSWORD`, `JWT_SECRET`), and IDE execution.
- Performed manual end-to-end testing in the browser, captured the application screenshots, and reviewed every test report, diff, and commit history.

### Where the AI Was Wrong and How I Caught It
- **Silent seat ignore on admin updates**: Early `PUT /api/events/{id}` implementation silently ignored changes to `seatsAvailable` once an event had bookings instead of rejecting them; caught before Phase 3 and fixed via TDD to return `409 Conflict` with instructions to use `/add-seats`.
- **Booking redirecting back to login (`401` on `/error`)**: Caught during live browser testing when clicking **Book** logged the user out. Investigating the running IntelliJ build and HTTP responses showed `@PathVariable`/`@RequestParam` needed explicit names when compiled without `-parameters`, and Spring Security turned Tomcat `/error` forwards into `401`; verified and fixed with a real Tomcat HTTP integration test (`BookingHttpIntegrationTest`).
- **Dark-mode & responsive UI issues**: Caught invisible date picker icons on the dark background, inaccurate empty-list messaging when no filters were active (`"No upcoming events yet"`), and Budget Finder inputs/buttons wrapping cleanly at narrower widths during manual UI inspection.

### Reflection
Strict Red-Green-Refactor TDD, pessimistic locking concurrency tests, and real HTTP integration tests caught edge cases (like fractional ticket counts and Tomcat `/error` `401` masking) early, while keeping every API and UI rule backed by automated checks. At the same time, running the app manually in the browser remained essential for catching layout issues, theme contrast details, and IDE compiler differences—going forward, adding explicit parameter names and real servlet error-dispatch tests from the start will avoid those pitfalls earlier.

All AI-assisted commits include `Co-authored-by` trailers.

---

## Live Demo

Not deployed (runs locally via `.\gradlew.bat bootRun` / `./gradlew bootRun` and `npm run dev`).
