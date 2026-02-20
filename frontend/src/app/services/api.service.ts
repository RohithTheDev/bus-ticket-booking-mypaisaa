import { inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';

export interface ApiError {
  statusCode: number;
  message: string;
  error: string;
  data?: { seat?: string };
}

export interface SeatInfo { label: string; booked: boolean; bookingId: string | null }
export interface Booking {
  id: string;
  date: string;
  mobile: string;
  seats: string[];
  createdAt: string;
  updatedAt: string;
  boarded: boolean;
  priority: number;
}
export interface BoardingRow {
  sequenceNumber: number;
  bookingId: string;
  seats: string[];
  mobile: string;
  priorityRow: number;
  boarded: boolean;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private baseUrl = signal<string>('http://localhost:3001/api');

  seatMap(date: string) {
    return this.http.get<SeatInfo[]>(`${this.baseUrl()}/seat-map`, { params: { date } });
  }

  bookings(date: string) {
    return this.http.get<Booking[]>(`${this.baseUrl()}/bookings`, { params: { date } });
  }

  createBooking(payload: { date: string; mobile: string; seats: string[] }) {
    return this.http.post<Booking>(`${this.baseUrl()}/bookings`, payload, {
      headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
    });
  }

  updateBooking(id: string, payload: { date: string; mobile: string; seats: string[] }) {
    return this.http.put<Booking>(`${this.baseUrl()}/bookings/${id}`, payload, {
      headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
    });
  }

  boardingSequence(date: string) {
    return this.http.get<BoardingRow[]>(`${this.baseUrl()}/boarding-sequence`, { params: { date } });
  }

  setBoardingStatus(id: string, date: string, boarded: boolean) {
    return this.http.patch<Booking>(`${this.baseUrl()}/bookings/${id}/boarding-status`, { date, boarded }, {
      headers: new HttpHeaders({ 'Content-Type': 'application/json' }),
    });
  }
}
