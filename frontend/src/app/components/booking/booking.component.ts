import { Component, inject, signal, TemplateRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, SeatInfo, Booking, ApiError } from '../../services/api.service';
import { Router } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatRipple } from '@angular/material/core';
import { MatChipsModule } from '@angular/material/chips';
import { trigger, state, style, transition, animate } from '@angular/animations';

@Component({
  selector: 'app-booking-screen',
  standalone: true,
  imports: [CommonModule, FormsModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, MatNativeDateModule, MatButtonModule, MatIconModule, MatDialogModule, MatRipple, MatChipsModule],
  templateUrl: './booking.component.html',
  styleUrl: './booking.component.scss',
  animations: [
    trigger('seatAnim', [
      state('default', style({ transform: 'scale(1)', boxShadow: 'none' })),
      state('selected', style({ transform: 'scale(1.03)', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' })),
      transition('default <=> selected', animate('150ms ease-in-out'))
    ])
  ]
})
export class BookingComponent {
  private api = inject(ApiService);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  @ViewChild('confirmTpl') confirmTpl!: TemplateRef<unknown>;

  dateObj = signal<Date>(new Date());
  minDate = new Date();
  mobile = signal<string>('');
  bookingId = signal<string>('');
  seatMap = signal<SeatInfo[]>([]);
  selected = signal<string[]>([]);
  confirmation = signal<Booking | null>(null);

  rows = Array.from({ length: 15 }, (_, i) => i + 1);

  isoDate(): string { return this.dateObj().toISOString().slice(0,10); }
  onDateChanged() { this.loadSeatMap(); }

  label(c: 'A'|'B'|'C'|'D', r: number) { return `${c}${r}`; }

  isBooked(seat: string) {
    return this.seatMap().some(s => s.label === seat && s.booked);
  }

  isCurrentBookingSeat(seat: string) {
    return this.confirmation()?.seats.includes(seat) || false;
  }

  isSelected(seat: string) {
    return this.selected().includes(seat);
  }

  toggleSeat(seat: string) {
    const cur = this.selected();
    const already = cur.includes(seat);
    if (already) {
      this.selected.set(cur.filter(s => s !== seat));
      return;
    }
    if (cur.length >= 6) return;
    this.selected.set([...cur, seat]);
  }

  canSubmit() {
    const d = this.isoDate();
    const m = this.mobile();
    const validDate = !!d && d >= this.isoDate();
    const validMobile = /^\d{10}$/.test(m);
    const validSeats = this.selected().length > 0;
    return validDate && validMobile && validSeats;
  }

  loadSeatMap() {
    const d = this.isoDate();
    if (!d) return;
    this.api.seatMap(d).subscribe({
      next: (seats) => this.seatMap.set(seats),
      error: () => this.seatMap.set([])
    });
  }

  loadExistingBooking() {
    const id = this.bookingId().trim();
    if (!id) { this.confirmation.set(null); return; }
    this.api.bookings(this.isoDate()).subscribe({
      next: (list) => {
        const found = list.find(b => b.id === id);
        if (found) {
          this.confirmation.set(found);
          this.mobile.set(found.mobile);
          this.selected.set(found.seats.slice());
        }
      }
    });
  }

  onSubmit() {
    if (!this.canSubmit()) return;
    const payload = { date: this.isoDate(), mobile: this.mobile(), seats: this.selected() };
    const id = this.bookingId().trim();
    const req$ = id ? this.api.updateBooking(id, payload) : this.api.createBooking(payload);
    req$.subscribe({
      next: (b) => {
        this.confirmation.set(b);
        this.dialog.open(this.confirmationTemplate());
        this.loadSeatMap();
        const ref = this.snack.open(id ? 'Booking updated' : 'Booking created', 'View', { duration: 3500 });
        ref.onAction().subscribe(() => this.goToList());
      },
      error: (err) => {
        this.snack.open(this.humanizeError(err), 'Dismiss', { duration: 4000 });
      }
    });
  }

  humanizeError(err: { error?: ApiError }): string {
    const e = err?.error?.error || err?.error?.message || 'UNKNOWN_ERROR';
    switch (e) {
      case 'INVALID_DATE': return 'Invalid date';
      case 'PAST_DATE': return 'Cannot book past dates';
      case 'INVALID_MOBILE': return 'Mobile must be 10 digits';
      case 'NO_SEATS': return 'Select at least one seat';
      case 'DUPLICATE_SEATS_IN_REQUEST': return 'Duplicate seats in selection';
      case 'INVALID_SEAT_LABEL': return 'Invalid seat label';
      case 'MAX_SEATS_EXCEEDED': return 'Cannot book more than 6 seats per date per mobile';
      case 'SEAT_ALREADY_BOOKED': {
        const seat = err?.error?.data?.seat;
        return seat ? `Seat ${seat} already booked` : 'Seat already booked';
      }
      case 'BOOKING_NOT_FOUND': return 'Booking not found';
      default: return 'Unexpected error';
    }
  }

  goToList() { this.router.navigate(['/list'], { queryParams: { date: this.isoDate() } }); }

  private confirmationTemplate(): TemplateRef<unknown> {
    return this.confirmTpl;
  }

  constructor() {
    this.loadSeatMap();
  }
}
