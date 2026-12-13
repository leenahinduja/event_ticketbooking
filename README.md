# StagePass — Event Ticket Booking

A full-stack event ticket booking application built with **Spring Boot 4.2** (Java 17, MySQL, JWT) and **React + Tailwind CSS** (Vite, Vitest).

## Features

- **Role-based Authentication**: User and Admin tabs for sign in and registration (`USER` / `ADMIN`), stateless JWT security, and role-based post-login dashboards.
- **User Home**: Spotlight hero for the next upcoming event, category chips, *Just added*, *Selling fast*, and *All events* views, combinable search filters, and a **Budget Finder** with total cost, remaining budget, and prefilled ticket counts.
- **Booking & Cancellations**: Large event cards with category imagery, date badges, and a pre-booking confirmation modal showing total price; concurrent row locking prevents overbooking and double cancellation; **My Bookings** includes live countdowns and one-click **Invite Friends** clipboard sharing.
- **Admin Dashboard**: Summary stat cards (upcoming events, seats available, sold out, selling fast), events management table with inline *Add Seats*, create/edit event modal, and delete protection for events with existing bookings.

## Running Locally

### Prerequisites
- Java 17+, Node.js 20+, and MySQL 8+
- Initialize `ticket_booking` and `ticket_booking_test` databases using [database/schema.sql](database/schema.sql)
- Set environment variables:
  - `DB_PASSWORD` — MySQL password for user `ticket_app`
  - `JWT_SECRET` — HMAC-SHA256 secret (at least 32 bytes)

### Backend
```powershell
cd backend
.\gradlew.bat bootRun
```

### Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### Running Tests
- Backend: `cd backend && .\gradlew.bat test`
- Frontend: `cd frontend && npm test`

## Image Sources and Licences

All category photos in `frontend/public/images/` are free-licence assets from Wikimedia Commons (with a custom local SVG fallback at `frontend/public/images/fallback.svg`):

| Category | File | Source | Licence |
| --- | --- | --- | --- |
| `concert` | `concert.jpg` | [File:Drummer plays with energy under bright stage lights.jpg](https://commons.wikimedia.org/wiki/File:Drummer_plays_with_energy_under_bright_stage_lights.jpg) | CC BY 2.0 |
| `conference` | `conference.jpg` | [File:Assaf Rappaport - TechCrunch Disrupt 2024.jpg](https://commons.wikimedia.org/wiki/File:Assaf_Rappaport_-_TechCrunch_Disrupt_2024.jpg) | CC BY 2.0 |
| `sports` | `sports.jpg` | [File:Ekana International Football Stadium.jpg](https://commons.wikimedia.org/wiki/File:Ekana_International_Football_Stadium.jpg) | CC0 (Public Domain) |
| `theatre` | `theatre.jpg` | [File:Küçük Tiyatro.jpg](https://commons.wikimedia.org/wiki/File:K%C3%BC%C3%A7%C3%BCk_Tiyatro.jpg) | CC BY-SA 4.0 |
| Fallback | `fallback.svg` | Project-authored vector illustration | Project repository |

## Known Limitations

- Admin sign-up is open for demo purposes; a real system would require verification.
