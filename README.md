# Bus Ticket Booking System (Conductor App)

Production-quality implementation with Angular (frontend) and Node.js + Express (backend). In-memory storage for simplicity; easily swappable to MongoDB/PostgreSQL.

## Setup
- Prerequisites: Node.js 20+, npm 10+, Angular CLI (bundled via local dev deps).
- Install backend deps: `cd backend && npm install`
- Install frontend deps: `cd frontend && npm install`

## Run
- Start backend API: `cd backend && npm start` (http://localhost:3001/)
- Start frontend: `cd frontend && npm start` (http://localhost:4200/)

## Folder Structure
- backend: Express API
  - [server.js](file:///d:/Mypaisaa-assesment/backend/src/server.js)
- frontend: Angular app (standalone components)
  - Services: [api.service.ts](file:///d:/Mypaisaa-assesment/frontend/src/app/services/api.service.ts)
  - Screens:
    - Booking: [booking.component.ts](file:///d:/Mypaisaa-assesment/frontend/src/app/components/booking.component.ts)
    - Boarding List: [booking-list.component.ts](file:///d:/Mypaisaa-assesment/frontend/src/app/components/booking-list.component.ts)
  - Routing: [app.routes.ts](file:///d:/Mypaisaa-assesment/frontend/src/app/app.routes.ts)
  - App shell: [app.ts](file:///d:/Mypaisaa-assesment/frontend/src/app/app.ts)

## API Documentation
- GET /api/health → `{ status, now }`
- GET /api/seat-map?date=YYYY-MM-DD → `[ { label, booked, bookingId } ]`
- GET /api/bookings?date=YYYY-MM-DD → `Booking[]`
- GET /api/bookings/:id?date=YYYY-MM-DD → `Booking`
- POST /api/bookings → `{ date, mobile, seats[] }` → `201 Booking`
  - Errors: `INVALID_DATE`, `PAST_DATE`, `INVALID_MOBILE`, `NO_SEATS`, `DUPLICATE_SEATS_IN_REQUEST`, `INVALID_SEAT_LABEL`, `MAX_SEATS_EXCEEDED`, `SEAT_ALREADY_BOOKED`
- PUT /api/bookings/:id → `{ date, mobile, seats[] }` → `Booking`
  - Errors include `BOOKING_NOT_FOUND`, `SEAT_ALREADY_BOOKED`
- PATCH /api/bookings/:id/boarding-status → `{ date, boarded }` → `Booking`
- GET /api/boarding-sequence?date=YYYY-MM-DD → `[{ sequenceNumber, bookingId, seats[], mobile, priorityRow, boarded }]`

Booking model:
```
{
  id: string, date: string, mobile: string,
  seats: string[], createdAt: ISO, updatedAt: ISO,
  boarded: boolean, priority: number
}
```

## Validations & Edge Cases
- Mobile must be 10 digits.
- Past dates are rejected.
- Max 6 seats per mobile per date (create & update).
- Duplicate seat labels in request rejected.
- Seat conflicts prevented; already-booked seats are disabled in UI.
- Editing booking keeps seat availability consistent; conflicts excluded for seats owned by the same booking.

## UI/UX
- Two screens:
  - Booking: travel date, mobile, optional Booking ID for edit, visual 2×2 seat grid across 15 rows (A/B | C/D). Disabled states for booked seats, selection capped to 6.
  - Boarding List: date input, tel link to call, boarding toggle button.
- Responsive layout, mobile-first tweaks for compact buttons and grid.

## Boarding Optimization Algorithm

Goal: Determine booking-wise boarding order to minimize total boarding time under constraints:
- Each passenger takes 60 seconds to settle; while settling, nobody can cross that seat.
- Group boarding: all seats under the same Booking ID board together.
- Front gate boarding; walking time negligible.
- Priority rule: farthest seat from front boards first; closest boards last.
- For multi-seat bookings, use farthest seat in that booking to determine priority.

Strategy:
- For a given travel date, compute each booking’s farthest row: `priority = max(seatRow(s) for s in booking.seats)`.
- Sort all bookings by `priority` descending; stable tie-breakers by `createdAt` then `id`.
- Board groups in that sorted order.

Why optimal (greedy + exchange argument):
- Suppose two bookings X and Y with farthest rows `px` and `py`, and `px > py` but Y boards before X. While Y settles in a closer row, the aisle blocks crossing to reach farther row px behind Y, causing extra idle time for X. Swapping X before Y removes this blocking and cannot increase total time under the given constraints. Repeating swaps yields the global order sorted by farthest row, proving optimality.

Complexity:
- Let n be the number of bookings; each booking has up to k ≤ 6 seats.
- Priority computation: O(n · k) ≈ O(n).
- Sorting: O(n log n).
- Space: O(n) for the sorted list.

Example:
- Bookings:
  - B1 seats: A15, B14 → priority 15
  - B2 seats: C12 → priority 12
  - B3 seats: D9, A7 → priority 9
- Order: B1 → B2 → B3
- Time: Each group boards; per passenger 60s settling blocks crossing. Ordering by farthest first prevents aisle blocking by nearer seats.

## Assumptions
- Date on update refers to existing booking date (no date migration).
- Seat labels follow `A|B|C|D` + `1..15`.
- In-memory store resets on server restart.

## Design Decisions
- In-memory maps per date for bookings, seat index, and mobile seat counts for O(1) checks.
- Pure functions for seat validation and priority computation.
- Angular standalone components with a single service for API access.
- No external UI libs to keep footprint minimal; styling via basic CSS/SCSS.

## Future Improvements
- Persistence: swap in MongoDB/PostgreSQL with schemas and indexes.
- Auth & roles (conductor/admin).
- Export manifests and boarding sheets.
- WebSocket updates for live seat changes.
- Accessibility refinements and i18n.
