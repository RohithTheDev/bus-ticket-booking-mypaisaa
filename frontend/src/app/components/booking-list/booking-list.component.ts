import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { BoardingRow } from '../../services/api.service';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';

@Component({
  selector: 'app-booking-list-screen',
  standalone: true,
 imports: [CommonModule, FormsModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, MatNativeDateModule, MatButtonModule, MatTableModule, MatIconModule, MatCardModule],
  templateUrl: './booking-list.component.html',
  styleUrl: './booking-list.component.scss'
})
export class BookingListComponent {
  private api = inject(ApiService);
  dateObj = new Date();
  minDate = new Date();
  rows = signal<BoardingRow[]>([]);
  displayedColumns = ['sequenceNumber','bookingId','seats','mobile','priorityRow','boarding'];

  load() {
    this.api.boardingSequence(this.isoDate()).subscribe({
      next: (data) => this.rows.set(data)
    });
  }

  toggle(row: BoardingRow) {
    this.api.setBoardingStatus(row.bookingId, this.isoDate(), !row.boarded).subscribe({
      next: () => this.load()
    });
  }

  constructor() {
    this.load();
  }
  isoDate(): string { return this.dateObj.toISOString().slice(0,10); }
}
