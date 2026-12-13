# StagePass — Event Ticket Booking

A full-stack event ticket booking platform built with **Spring Boot** (Java 17, MySQL, JWT) and **React + Tailwind CSS** (Vite, Vitest). Users can browse upcoming events, search with combinable filters, find events within a group budget, book tickets with concurrency-safe seat locking, track countdowns, invite friends, and manage bookings; admins manage the event catalog and seat capacity from a dedicated dashboard.

---

## Tech Stack

- **Backend**: Java 17, Spring Boot 4.2.0, Spring Web MVC, Spring Security (Stateless JWT via `jjwt` 0.12.6), Spring Data JPA / Hibernate, Jakarta Validation, Gradle 9.9.4
- **Database**: MySQL 8
- **Frontend**: React 19, React Router 7, Tailwind CSS 4, Vite 7, Lucide Icons
- **Testing & Coverage**: JUnit 5, Spring MockMvc & real Tomcat HTTP integration tests, JaCoCo; Vitest, React Testing Library, `@vitest/coverage-v8`

---

## Features

### Core Features
- **Authentication & Role Separation**: User and Admin tabs for Sign In and Registration (`USER` / `ADMIN`), BCrypt password hashing, stateless JWT tokens, wrong-tab login rejection, and role-based post-login redirects (`/` for users, `/admin` for admins).
- **Upcoming Events & Combinable Search**: Lists upcoming events sorted by date; `GET /api/events/search` combines optional `name` (partial, case-insensitive), `venue` (partial, case-insensitive), `category`, date range (`from`, `to`), and price range (`minPrice`, `maxPrice`).
- **Ticket Booking & Concurrency Control**: Whole-number ticket validation (rejects `0`, negative, `2.5`, `"2"`, or missing), disables booking for sold-out or already started events, locks event rows (`SELECT ... FOR UPDATE`) to prevent overbooking, and freezes `totalPrice` at booking time.
- **My Bookings & Conditional Cancellation**: Displays the logged-in user's bookings; allows cancellation only by the booking owner before the event starts, returning seats once even under concurrent double-cancel requests.
- **Admin Dashboard**: Stat cards (Upcoming Events, Seats Available, Sold Out, Selling Fast), events table with inline **Add Seats**, popup modal for creating/editing events, and `409 Conflict` guards preventing deletion or `seatsAvailable` overwrites on events with bookings.

### Extra Features *(Beyond Base Specification)*
- **Budget Finder *(Extra)***: Filters upcoming, unstarted events where `ticketPrice * people <= budget` and `seatsAvailable >= people` (cheapest first), displays total cost and remaining budget, and prefills the group ticket count on matching cards.
- **Live Countdown *(Extra)***: Confirmed future bookings display `"Starts in X days Y hours"` (or minutes when under 1 hour); hidden for started or cancelled bookings.
- **Invite Friends *(Extra)***: Confirmed future bookings include a one-click **Invite Friends** button that copies a shareable message (event name, venue, date, and time) to the clipboard.
- **Demo Payment Step *(Extra)***: Booking confirmation modal offers a simulated **UPI** or **Card** choice (*"Demo payment, no money is charged"*, collecting no sensitive payment details) with a **`Pay ₹<total> and book`** action.
- **User Home Discovery *(Extra)***: Spotlight hero for the next upcoming event, category filter chips, and *All events* / *Just added* / *Selling fast* views.

---

## Setup Guide

### Prerequisites
- Java 17+, Node.js 20+, and MySQL 8+

### 1. Database & Seed Data
Create both the development (`ticket_booking`) and test (`ticket_booking_test`) databases and application user, then apply [database/schema.sql](database/schema.sql) to **both** databases.

Run [database/sample-data.sql](database/sample-data.sql) **once on `ticket_booking` only** (never on `ticket_booking_test`):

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
Both [backend/src/main/resources/application.properties](backend/src/main/resources/application.properties) and [backend/src/test/resources/application.properties](backend/src/test/resources/application.properties) read credentials from `${DB_PASSWORD}` and `${JWT_SECRET}` (`JWT_SECRET` must be at least 32 bytes for HS256).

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
- Windows:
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

### 4. Run Tests & Coverage
- **Backend** (Windows `.\gradlew.bat` / macOS & Linux `./gradlew`):
  ```bash
  cd backend
  ./gradlew test jacocoTestReport
  ```
- **Frontend**:
  ```bash
  cd frontend
  npm test
  npx vitest run --coverage
  ```

---

## API Endpoints

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a `USER` or `ADMIN` (`accountType`) and return JWT + user DTO |
| `POST` | `/api/auth/login` | Public | Authenticate credentials (optional `accountType` tab check) and return JWT |
| `GET` | `/api/events` | Authenticated | List upcoming events (`eventDateTime > now`) sorted by date ascending |
| `GET` | `/api/events/search` | Authenticated | Search upcoming events by `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` |
| `POST` | `/api/events` | `ADMIN` | Create a new event (`201 Created`) |
| `PUT` | `/api/events/{id}` | `ADMIN` | Update event details (`409` if `seatsAvailable` changed on an event with bookings) |
| `DELETE` | `/api/events/{id}` | `ADMIN` | Delete an event (`409` if the event has existing bookings) |
| `POST` | `/api/events/{id}/add-seats` | `ADMIN` | Atomically add whole-number seats (`>= 1`) to an event |
| `POST` | `/api/events/{id}/book` | Authenticated | Book whole-number tickets (`>= 1`) for a future event and deduct seats |
| `GET` | `/api/bookings/me` | Authenticated | Return the logged-in user's bookings (newest first) |
| `POST` | `/api/bookings/{id}/cancel` | Owner | Cancel a confirmed future booking once and return seats to the event |

---

## Design Decisions

- **Concurrency Control Without Schema Changes**: Rather than altering [database/schema.sql](database/schema.sql) with a `@Version` column, event and booking mutations use JPA `LockModeType.PESSIMISTIC_WRITE` (`SELECT ... FOR UPDATE`). Concurrent requests for the last seats, double cancellations, and concurrent admin updates serialize cleanly at the database row level.
- **Admin Seat Integrity Guard**: Once an event has bookings, `PUT /api/events/{id}` rejects any change to `seatsAvailable` with `409 Conflict` and instructs the admin to use `/add-seats`, preventing stale form submissions from overwriting live bookings.
- **Strict Whole-Number Deserialization**: A custom Jackson 3 deserializer ([StrictWholeIntegerDeserializer.java](backend/src/main/java/com/ticketbooking/backend/dto/StrictWholeIntegerDeserializer.java)) ensures fractional numbers (`2.5`) and quoted strings (`"2"`) are rejected with `400 Bad Request` rather than silently truncated or coerced.
- **IDE-Independent Parameter Binding & Error Dispatch Handling**: Explicit `@PathVariable("id")` and `@RequestParam` names ensure controllers work regardless of whether `-parameters` is enabled in an IDE compiler, while `SecurityConfig` permits `DispatcherType.ERROR` / `/error` and `GlobalExceptionHandler` provides explicit fallback handlers so server or routing errors never turn into false `401 Unauthorized` responses.

---

## Screenshots

Screenshots are stored in `screenshots/`:

- **Login & Register (User / Admin Tabs)**: `screenshots/login.png`
- **User Home (Hero, Search, Budget Finder, Event Cards)**: `screenshots/user-home.png`
- **Booking Confirmation & Demo Payment Modal**: `screenshots/booking-modal.png`
- **My Bookings (Countdown, Invite Friends, Cancel)**: `screenshots/my-bookings.png`
- **Admin Dashboard (Stats, Table, Create/Edit Modal)**: `screenshots/admin-dashboard.png`

---

## Known Limitations

- Admin sign-up is open for demo purposes; a real system would require verification.
- Payment inside the booking confirmation modal is simulated (UPI/Card selection with no payment details collected and no payment gateway integration).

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

- **Antigravity** wrote most of the backend and frontend code and tests from my prompts, committed, and pushed.
- **Claude** helped me plan, wrote the initial `schema.sql` and most prompts, and helped review reports.

### Reflection

*(Add your personal reflection here.)*
