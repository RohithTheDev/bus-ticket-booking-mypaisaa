import { Component, signal, inject } from '@angular/core';
import { RouterOutlet, Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatIconModule } from '@angular/material/icon';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';

@Component({
  selector: 'app-root',
  imports: [CommonModule, RouterOutlet, RouterLink, MatSidenavModule, MatListModule, MatToolbarModule, MatIconModule],
  template: `
  <mat-sidenav-container class="sidenav-container">
    <mat-sidenav #drawer [mode]="isHandset ? 'over' : 'side'" [opened]="!isHandset" class="sidenav">
      <mat-toolbar color="primary" class="app-header"><span class="header-text">Bus Conductor</span></mat-toolbar>
      <mat-nav-list>
        <a mat-list-item [routerLink]="['/']" (click)="closeOnHandset(drawer)">
          <mat-icon>event_seat</mat-icon>
          <span class="header-text">Booking</span>
        </a>
        <a mat-list-item [routerLink]="['/list']" (click)="closeOnHandset(drawer)">
          <mat-icon>list</mat-icon>
          <span class="header-text">Boarding</span>
        </a>
      </mat-nav-list>
    </mat-sidenav>
    <mat-sidenav-content>
      <mat-toolbar color="primary" class="app-header">
        <button mat-icon-button (click)="drawer.toggle()" aria-label="Toggle Menu">
          <mat-icon>menu</mat-icon>
        </button>
        <span class="brand"><mat-icon>directions_bus</mat-icon> Bus Conductor</span>
        <span class="spacer"></span>
        <a mat-button [routerLink]="['/']"><mat-icon>event_seat</mat-icon> Booking</a>
        <a mat-button [routerLink]="['/list']"><mat-icon>list</mat-icon> Boarding</a>
      </mat-toolbar>
      <div class="layout">
        <router-outlet />
      </div>
    </mat-sidenav-content>
  </mat-sidenav-container>
  `,
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('bus-booking');
  isHandset = false;
  private router = inject(Router);
  private bp = inject(BreakpointObserver);

  constructor() {
    this.bp.observe([Breakpoints.Handset]).subscribe(({ matches }) => {
      this.isHandset = matches;
    });
  }
  closeOnHandset(drawer: MatSidenav) {
    if (this.isHandset) drawer.close();
  }
}
