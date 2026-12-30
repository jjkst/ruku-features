import { isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { RouterModule, RouterOutlet } from '@angular/router';
import { AvailabilityService } from '../../services/availability.service';

@Component({
  selector: 'app-feature',
  imports: [RouterModule, RouterOutlet],
  templateUrl: './feature.component.html',
  styleUrl: './feature.component.scss'
})
export class FeatureComponent implements OnInit {
  private availabilityService = inject(AvailabilityService);
  private platformId = inject(PLATFORM_ID);

  readonly showAvailability = signal(true);

  async ngOnInit(): Promise<void> {
    // The server render has no login token, so only ask in the browser
    if (isPlatformBrowser(this.platformId)) {
      this.showAvailability.set(await this.availabilityService.canManageAvailability());
    }
  }
}
