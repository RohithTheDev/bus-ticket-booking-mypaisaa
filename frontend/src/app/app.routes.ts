import { Routes } from '@angular/router';
import { BookingComponent } from './components/booking/booking.component';
import { BookingListComponent } from './components/booking-list/booking-list.component';

export const routes: Routes = [
  { path: '', component: BookingComponent },
  { path: 'list', component: BookingListComponent },
  { path: '**', redirectTo: '' }
];
