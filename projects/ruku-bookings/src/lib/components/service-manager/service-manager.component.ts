import {
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  Inject,
  PLATFORM_ID,
} from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  Validators,
  FormArray,
  FormControl,
  ReactiveFormsModule,
  AbstractControl,
} from '@angular/forms';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { MaterialModule } from '../../shared/material.module';
import { HorizontalCardListComponent } from '../horizontal-card-list/horizontal-card-list.component';
import { BaseComponent } from '../../base/base.component';
import { Service } from '../../models/service.model';
import { ImageUploadService } from '../../services/imageupload.service';
import { ProductService } from '../../services/product.service';

@Component({
  selector: 'app-service-manager',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MaterialModule,
    HorizontalCardListComponent,
  ],
  templateUrl: './service-manager.component.html',
  styleUrl: './service-manager.component.scss',
})
export class ServiceManagerComponent extends BaseComponent implements OnInit, OnDestroy {
  serviceForm!: FormGroup;
  formbuttonText = 'Add Service';
  formId = 0;

  @ViewChild('fileInput') fileInput!: ElementRef;
  file: File | undefined;
  fileName: string = '';
  fileUploadError: string | null = null;

  public fb: FormBuilder;
  services: Service[] = [];

  constructor(
    fb: FormBuilder,
    private productService: ProductService,
    private imguploadService: ImageUploadService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    super();
    this.fb = fb;
  }

  ngOnInit(): void {
    this.serviceForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(3)]],
      description: ['', [Validators.required, Validators.minLength(10)]],
      fileName: [''],
      features: this.fb.array([]),
      pricingPlans: this.fb.array([])
    });
    // These endpoints are [Authorize]'d and the bearer token lives in localStorage,
    // which SSR has no access to — authInterceptor therefore sends the server-side
    // request with no Authorization header and the API answers 401. The call can
    // never succeed during server render, and its 401 also trips the interceptor's
    // logout path. Defer the load to hydration, exactly as authGuard already does.
    if (isPlatformBrowser(this.platformId)) {
      this.loadServices();
    }
  }

  get features(): FormArray {
    return this.serviceForm.get('features') as FormArray;
  }

  get pricingPlans(): FormArray {
    return this.serviceForm.get('pricingPlans') as FormArray;
  }

  addFeature(value: string = ''): void {
    this.features.push(new FormControl(value));
  }

  removeFeature(index: number): void {
    this.features.removeAt(index);
  }

  addPricingPlan(plan: any = { name: '', initialSetupFee: '', monthlySubscription: '', features: [] }): void {
    this.pricingPlans.push(this.fb.group({
      name: [plan.name],
      initialSetupFee: [plan.initialSetupFee],
      monthlySubscription: [plan.monthlySubscription],
      features: this.fb.array((plan.features || []).map((f: string) => new FormControl(f)))
    }));
  }

  removePricingPlan(index: number): void {
    this.pricingPlans.removeAt(index);
  }

  async onSubmit(): Promise<void> {
    if (this.serviceForm.valid) {
      this.loading = true;

      let imageFileName = this.serviceForm.get('fileName')?.value || 'ruku-logo.png';

      if (this.file) {
        try {
          const uploadResponse = await this.imguploadService.uploadImage(this.file);
          if (uploadResponse.status === 200 && uploadResponse.body?.fileName) {
            imageFileName = uploadResponse.body.fileName;
            this.fileUploadError = null;
          } else {
            this.showToast('Image upload failed — service will be saved without image.', 'warning');
          }
        } catch (error) {
          this.showToast('Image upload failed — service will be saved without image.', 'warning');
        }
      }

      const formValue = this.serviceForm.value;
      const addUpdateService: Service = {
        Id: this.formId,
        Title: formValue.title,
        FileName: imageFileName,
        Description: formValue.description,
        Features: formValue.features,
        PricingPlans: (formValue.pricingPlans ?? []).map((pp: any) => ({
          Name: pp.name,
          InitialSetupFee: pp.initialSetupFee,
          MonthlySubscription: pp.monthlySubscription,
          Features: pp.features ?? []
        }))
      };

      if (!this.productService.validateServiceData(addUpdateService)) {
        this.showToast(
          'Please fill in all required fields correctly.',
          'error'
        );
        this.loading = false;
        return;
      }

      try {
        const response =
          this.formId === 0
            ? await this.productService.addService(addUpdateService)
            : await this.productService.updateService(
                addUpdateService?.Id ?? 0,
                addUpdateService
              );

        if (response.status === 200 || response.status === 201) {
          this.showToast('Service Added/Updated Successfully!', 'success');
          this.resetForm();
          this.loadServices();
        } else if (response.status === 409) {
          this.showToast('A service with this name already exists.', 'error');
        } else {
          this.showToast('Error Adding Service', 'error');
          console.error('Error Adding Service:', response);
        }
      } catch (error: any) {
        // HttpClient throws for every non-2xx status, so a 409 lands here, not in the
        // status check above.
        if (error?.status === 409) {
          this.showToast('A service with this name already exists.', 'error');
        } else {
          this.showToast('Error Adding Service', 'error');
        }
        console.error('Error adding service:', error);
      } finally {
        this.loading = false;
      }
    } else {
      this.serviceForm.markAllAsTouched();
      this.showToast('Please fill in all required fields correctly.', 'error');
    }
  }

  onFileSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.file = target.files?.[0];

    if (this.file) {
      // Validate file type
      const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/gif',
        'image/webp',
      ];
      if (!allowedTypes.includes(this.file.type)) {
        this.fileUploadError =
          'Please select a valid image file (JPEG, PNG, GIF, WebP).';
        this.file = undefined;
        this.fileName = '';
        return;
      }

      // Validate file size (max 5MB)
      const maxSize = 5 * 1024 * 1024; // 5MB
      if (this.file.size > maxSize) {
        this.fileUploadError = 'File size must be less than 5MB.';
        this.file = undefined;
        this.fileName = '';
        return;
      }

      this.fileName = this.file.name;
      this.serviceForm.patchValue({ fileName: this.file.name });
      this.fileUploadError = null;
    }
  }

  private async loadServices(): Promise<void> {
    try {
      const response = await this.productService.getPublicServices();
      if (response.status === 200 && Array.isArray(response.body)) {
        this.services =
          response.body.map((service: any) => ({
            Id: service.id ?? service.Id,
            Title: service.title ?? service.Title,
            FileName: service.fileName ?? service.FileName,
            Description: service.description ?? service.Description,
            Features: service.features ?? service.Features ?? [],
            PricingPlans: (service.pricingPlans ?? service.PricingPlans ?? []).map((pp: any) => ({
              Name: pp.name ?? pp.Name,
              InitialSetupFee: pp.initialSetupFee ?? pp.InitialSetupFee,
              MonthlySubscription: pp.monthlySubscription ?? pp.MonthlySubscription,
              Features: pp.features ?? pp.Features ?? []
            }))
          })) || [];
      }
    } catch (error) {
      console.error('Error loading services:', error);
      this.showToast('Error loading existing services', 'error');
    }
  }

  editService(service: Service): void {
    this.formId = service.Id ?? 0;
    this.fileName = service.FileName;
    this.serviceForm.patchValue({
      title: service.Title,
      description: service.Description,
    });
    // Reset and repopulate features
    console.log('Features:', service.Features);
    this.features.clear();
    (service.Features || []).forEach(f => this.addFeature(f));
    console.log('Features FormArray length:', this.features.length);
    // Reset and repopulate pricingPlans
    this.pricingPlans.clear();
    (service.PricingPlans || []).forEach(plan => this.addPricingPlan({
      name: plan.Name,
      initialSetupFee: plan.InitialSetupFee,
      monthlySubscription: plan.MonthlySubscription,
      features: plan.Features
    }));
    // Scroll to the form section
    if (isPlatformBrowser(this.platformId)) {
      const formElement = document.querySelector('.service-manager-card');
      if (formElement) {
        formElement.scrollIntoView({ behavior: 'smooth' });
      }
    }
    this.showToast(
      'Service loaded for editing. Update the details and click "Update Service".',
      'info'
    );
    this.formbuttonText = 'Update Service';
  }

  async deleteService(service: Service): Promise<void> {
    if (confirm(`Are you sure you want to delete "${service.Title}"?`)) {
      try {
        this.loading = true;
        const response = await this.productService.deleteService(service.Id ?? 0);
        if (response.status === 200 || response.status === 204) {
          this.showToast('Service deleted successfully!', 'success');
          this.loadServices();
        } else {
          this.showToast('Error deleting services', 'error');
        }
      } catch (error) {
        console.error('Error deleting service:', error);
        this.showToast('Error deleting service', 'error');
      } finally {
        this.loading = false;
      }
    }
  }

  private resetForm(): void {
    this.serviceForm.reset({
      title: '',
      description: '',
      fileName: '',
      hourlyPrice: '',
    });
    this.features.clear();
    this.pricingPlans.clear();
    this.formId = 0;
    this.formbuttonText = 'Add Service';
    this.clearFileInput();
  }

  private clearFileInput(): void {
    this.file = undefined;
    this.fileName = '';
    this.fileUploadError = null;
    if (this.fileInput) {
      this.fileInput.nativeElement.value = '';
    }
  }

  getServiceImageUrl(service: Service): string {
    const name = service.FileName;
    if (!name) return 'ruku-logo.png';
    // Uploaded files are named {timestamp}_{random}.ext — serve via API
    if (/^\d+_/.test(name)) {
      return `/api/uploadimage/files/${name}`;
    }
    return name;
  }

  getServiceTitle(service: Service): string {
    return service.Title;
  }

  public getPlanFeatures(planGroup: AbstractControl): FormArray {
    return planGroup.get('features') as FormArray;
  }
}
