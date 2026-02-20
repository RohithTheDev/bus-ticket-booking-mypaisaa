import express from "express";
import crypto from "crypto";

const app = express();
app.use(express.json());

// CORS
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// Seat layout helpers
const ROWS = 15;
const COLS = ["A", "B", "C", "D"];
const allSeats = [];
for (let r = 1; r <= ROWS; r++) {
  for (const c of COLS) {
    allSeats.push(`${c}${r}`);
  }
}
const isValidSeat = (s) => {
  if (typeof s !== "string") return false;
  const m = s.match(/^([ABCD])([1-9]|1[0-5])$/);
  return !!m;
};
const seatRow = (s) => parseInt(s.slice(1), 10);

// In-memory stores
// date -> Map<bookingId, Booking>
const bookingsByDate = new Map();
// date -> Map<seatLabel, bookingId>
const seatIndexByDate = new Map();
// date -> Map<mobile, count>
const seatCountByMobileDate = new Map();

// Utility
const todayStr = () => new Date().toISOString().slice(0, 10);
const parseDateOnly = (d) => {
  if (typeof d !== "string") return null;
  const m = d.match(/^\d{4}-\d{2}-\d{2}$/);
  if (!m) return null;
  return d;
};
const isPastDate = (d) => d < todayStr();
const isValidMobile = (m) => typeof m === "string" && /^\d{10}$/.test(m);
const unique = (arr) => Array.from(new Set(arr));

// Boarding priority: farthest seat row in a booking (higher row = farther)
const computeBookingPriority = (seats) => {
  if (!Array.isArray(seats) || seats.length === 0) return 0;
  return seats.reduce((max, s) => Math.max(max, seatRow(s)), 0);
};

// Service operations
function getDateStores(date) {
  if (!bookingsByDate.has(date)) bookingsByDate.set(date, new Map());
  if (!seatIndexByDate.has(date)) seatIndexByDate.set(date, new Map());
  if (!seatCountByMobileDate.has(date)) seatCountByMobileDate.set(date, new Map());
  return {
    bookingsMap: bookingsByDate.get(date),
    seatIndex: seatIndexByDate.get(date),
    mobileCount: seatCountByMobileDate.get(date),
  };
}

function createBooking({ date, mobile, seats }) {
  const d = parseDateOnly(date);
  if (!d) return { error: "INVALID_DATE" };
  if (isPastDate(d)) return { error: "PAST_DATE" };
  if (!isValidMobile(mobile)) return { error: "INVALID_MOBILE" };
  if (!Array.isArray(seats) || seats.length === 0) return { error: "NO_SEATS" };
  const uniqueSeats = unique(seats);
  if (uniqueSeats.length !== seats.length) return { error: "DUPLICATE_SEATS_IN_REQUEST" };
  if (uniqueSeats.some((s) => !isValidSeat(s))) return { error: "INVALID_SEAT_LABEL" };

  const { bookingsMap, seatIndex, mobileCount } = getDateStores(d);

  const existingCount = mobileCount.get(mobile) || 0;
  if (existingCount + uniqueSeats.length > 6) return { error: "MAX_SEATS_EXCEEDED" };

  for (const s of uniqueSeats) {
    if (seatIndex.has(s)) {
      return { error: "SEAT_ALREADY_BOOKED", data: { seat: s, bookingId: seatIndex.get(s) } };
    }
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const booking = {
    id,
    date: d,
    mobile,
    seats: uniqueSeats,
    createdAt: now,
    updatedAt: now,
    boarded: false,
    priority: computeBookingPriority(uniqueSeats),
  };
  bookingsMap.set(id, booking);
  for (const s of uniqueSeats) seatIndex.set(s, id);
  mobileCount.set(mobile, existingCount + uniqueSeats.length);
  return { data: booking };
}

function updateBooking(id, { date, mobile, seats }) {
  const d = parseDateOnly(date);
  if (!d) return { error: "INVALID_DATE" };
  if (isPastDate(d)) return { error: "PAST_DATE" };
  if (!isValidMobile(mobile)) return { error: "INVALID_MOBILE" };
  if (!Array.isArray(seats) || seats.length === 0) return { error: "NO_SEATS" };
  const uniqueSeats = unique(seats);
  if (uniqueSeats.length !== seats.length) return { error: "DUPLICATE_SEATS_IN_REQUEST" };
  if (uniqueSeats.some((s) => !isValidSeat(s))) return { error: "INVALID_SEAT_LABEL" };

  const { bookingsMap, seatIndex, mobileCount } = getDateStores(d);
  const existing = bookingsMap.get(id);
  if (!existing) return { error: "BOOKING_NOT_FOUND" };

  // Recalculate mobile seat count: remove old seats from old mobile count, add new
  const oldMobile = existing.mobile;
  const oldSeats = existing.seats;
  const oldCount = mobileCount.get(oldMobile) || 0;
  mobileCount.set(oldMobile, Math.max(0, oldCount - oldSeats.length));
  const currentCountForNewMobile = mobileCount.get(mobile) || 0;
  if (currentCountForNewMobile + uniqueSeats.length > 6) {
    // restore old count before returning error
    mobileCount.set(oldMobile, oldCount);
    return { error: "MAX_SEATS_EXCEEDED" };
  }

  // Check seat conflicts excluding seats currently held by this booking
  const currentSeatSet = new Set(oldSeats);
  for (const s of uniqueSeats) {
    const occupiedBy = seatIndex.get(s);
    if (occupiedBy && occupiedBy !== id) {
      // restore mobile count before returning error
      mobileCount.set(oldMobile, oldCount);
      return { error: "SEAT_ALREADY_BOOKED", data: { seat: s, bookingId: occupiedBy } };
    }
  }

  // Update seatIndex: remove old seats, add new seats
  for (const s of oldSeats) {
    const by = seatIndex.get(s);
    if (by === id) seatIndex.delete(s);
  }
  for (const s of uniqueSeats) seatIndex.set(s, id);

  // Update booking
  existing.mobile = mobile;
  existing.seats = uniqueSeats;
  existing.updatedAt = new Date().toISOString();
  existing.priority = computeBookingPriority(uniqueSeats);

  // Update mobile counts
  const newCount = (mobileCount.get(mobile) || 0) + uniqueSeats.length;
  mobileCount.set(mobile, newCount);

  return { data: existing };
}

function listBookings(date) {
  const d = parseDateOnly(date);
  if (!d) return { error: "INVALID_DATE" };
  const { bookingsMap } = getDateStores(d);
  return { data: Array.from(bookingsMap.values()) };
}

function getSeatMap(date) {
  const d = parseDateOnly(date);
  if (!d) return { error: "INVALID_DATE" };
  const { seatIndex } = getDateStores(d);
  const seats = allSeats.map((s) => ({
    label: s,
    booked: seatIndex.has(s),
    bookingId: seatIndex.get(s) || null,
  }));
  return { data: seats };
}

function setBoardingStatus(id, date, boarded) {
  const d = parseDateOnly(date);
  if (!d) return { error: "INVALID_DATE" };
  const { bookingsMap } = getDateStores(d);
  const existing = bookingsMap.get(id);
  if (!existing) return { error: "BOOKING_NOT_FOUND" };
  existing.boarded = !!boarded;
  existing.updatedAt = new Date().toISOString();
  return { data: existing };
}

function boardingSequence(date) {
  const d = parseDateOnly(date);
  if (!d) return { error: "INVALID_DATE" };
  const { bookingsMap } = getDateStores(d);
  const list = Array.from(bookingsMap.values());
  // Sort by farthest seat row descending; stable tie-breaker by createdAt then id
  list.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    if (a.createdAt !== b.createdAt) return a.createdAt.localeCompare(b.createdAt);
    return a.id.localeCompare(b.id);
  });
  const seq = list.map((b, i) => ({
    sequenceNumber: i + 1,
    bookingId: b.id,
    seats: b.seats,
    mobile: b.mobile,
    priorityRow: b.priority,
    boarded: b.boarded,
  }));
  return { data: seq };
}

// Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", now: new Date().toISOString() });
});

app.get("/api/seat-map", (req, res) => {
  const { date } = req.query;
  const result = getSeatMap(String(date || ""));
  if (result.error) return res.status(400).json({ error: result.error });
  res.json(result.data);
});

app.get("/api/bookings", (req, res) => {
  const { date } = req.query;
  const result = listBookings(String(date || ""));
  if (result.error) return res.status(400).json({ error: result.error });
  res.json(result.data);
});

app.get("/api/bookings/:id", (req, res) => {
  const { id } = req.params;
  const { date } = req.query;
  const d = String(date || "");
  const parsed = parseDateOnly(d);
  if (!parsed) return res.status(400).json({ error: "INVALID_DATE" });
  const { bookingsMap } = getDateStores(parsed);
  const b = bookingsMap.get(id);
  if (!b) return res.status(404).json({ error: "BOOKING_NOT_FOUND" });
  res.json(b);
});

app.post("/api/bookings", (req, res) => {
  const { date, mobile, seats } = req.body || {};
  const result = createBooking({ date, mobile, seats });
  if (result.error) {
    const status = result.error === "SEAT_ALREADY_BOOKED" ? 409 : 400;
    return res.status(status).json(result);
  }
  res.status(201).json(result.data);
});

app.put("/api/bookings/:id", (req, res) => {
  const { id } = req.params;
  const { date, mobile, seats } = req.body || {};
  const result = updateBooking(id, { date, mobile, seats });
  if (result.error) {
    const status = result.error === "SEAT_ALREADY_BOOKED" ? 409 : result.error === "BOOKING_NOT_FOUND" ? 404 : 400;
    return res.status(status).json(result);
  }
  res.json(result.data);
});

app.patch("/api/bookings/:id/boarding-status", (req, res) => {
  const { id } = req.params;
  const { date, boarded } = req.body || {};
  const result = setBoardingStatus(id, String(date || ""), !!boarded);
  if (result.error) {
    const status = result.error === "BOOKING_NOT_FOUND" ? 404 : 400;
    return res.status(status).json(result);
  }
  res.json(result.data);
});

app.get("/api/boarding-sequence", (req, res) => {
  const { date } = req.query;
  const result = boardingSequence(String(date || ""));
  if (result.error) return res.status(400).json({ error: result.error });
  res.json(result.data);
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

