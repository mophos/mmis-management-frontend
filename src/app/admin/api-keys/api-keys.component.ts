import { Component, OnInit, ViewChild, Inject } from '@angular/core';
import { AlertService } from '../../alert.service';
import { ApiKeyService } from '../api-key.service';
import { LoadingComponent } from '../../modals/loading/loading.component';

/**
 * หน้า "API Key" (เมนูผู้ดูแล สิทธิ์ UM_ADMIN)
 * ออก key ให้ระบบของโรงพยาบาลดึงข้อมูลดิบผ่าน Open API · key เต็มแสดงครั้งเดียวหลังสร้าง
 */
@Component({
  selector: 'um-api-keys',
  templateUrl: './api-keys.component.html',
  styles: [`
    .key-box { font-family: monospace; width: 100%; }
    .muted { color: #8c8c8c; }
  `]
})
export class ApiKeysComponent implements OnInit {
  @ViewChild('loading') loading: LoadingComponent;

  items: any[] = [];
  maxActive = 5;
  minDays = 1;
  maxDays = 30;

  createModal = false;
  name = '';
  days = 30;
  password = '';
  saving = false;

  newKeyModal = false;
  newKey = '';
  newKeyExpires: any = null;

  openApiBase = '';

  constructor(
    @Inject('API_URL') private apiUrl: string,
    private alertService: AlertService,
    private apiKeyService: ApiKeyService) {
    const base = /^https?:\/\//.test(apiUrl) ? apiUrl : `${window.location.origin}${apiUrl}`;
    this.openApiBase = `${base.replace(/\/$/, '')}/open/v1`;
  }

  ngOnInit() {
    this.getList();
  }

  get activeCount(): number {
    return this.items.filter(i => this.status(i) === 'active' || this.status(i) === 'expiring').length;
  }

  /** active | expiring (เหลือ < 7 วัน) | expired | revoked */
  status(item: any): string {
    if (item.revoked_at) { return 'revoked'; }
    const left = +item.seconds_left;   // คำนวณจากนาฬิกาของ MySQL (ฝั่ง backend)
    if (left <= 0) { return 'expired'; }
    if (left < 7 * 24 * 3600) { return 'expiring'; }
    return 'active';
  }

  daysLeft(item: any): number {
    return Math.max(0, Math.ceil(+item.seconds_left / (24 * 3600)));
  }

  async getList() {
    this.loading.show();
    try {
      const rs: any = await this.apiKeyService.list();
      this.loading.hide();
      if (rs.ok) {
        this.items = rs.rows || [];
        this.maxActive = rs.maxActive || this.maxActive;
        this.minDays = rs.minDays || this.minDays;
        this.maxDays = rs.maxDays || this.maxDays;
      } else {
        this.alertService.error(rs.error);
      }
    } catch (error) {
      this.loading.hide();
      this.alertService.serverError();
    }
  }

  openCreate() {
    if (this.activeCount >= this.maxActive) {
      this.alertService.error(`มี key ที่ใช้งานอยู่ครบ ${this.maxActive} ตัวแล้ว กรุณายกเลิกตัวที่ไม่ใช้ก่อน`);
      return;
    }
    this.name = '';
    this.days = this.maxDays;
    this.password = '';
    this.createModal = true;
  }

  async create() {
    const name = (this.name || '').trim();
    const days = +this.days;
    if (!name) {
      this.alertService.error('กรุณาระบุชื่อ key');
      return;
    }
    if (!(days >= this.minDays && days <= this.maxDays && Math.floor(days) === days)) {
      this.alertService.error(`อายุ key ต้องเป็น ${this.minDays}–${this.maxDays} วัน`);
      return;
    }
    if (!this.password) {
      this.alertService.error('กรุณายืนยันรหัสผ่านของท่าน');
      return;
    }
    this.saving = true;
    try {
      const rs: any = await this.apiKeyService.create(name, days, this.password);
      this.saving = false;
      this.password = '';
      if (rs.ok) {
        this.createModal = false;
        this.newKey = rs.key;
        this.newKeyExpires = rs.row ? rs.row.expires_at : null;
        this.newKeyModal = true;
        this.getList();
      } else {
        this.alertService.error(rs.error);
      }
    } catch (error) {
      this.saving = false;
      this.password = '';
      this.alertService.serverError();
    }
  }

  copyKey(input: HTMLInputElement) {
    input.select();
    try {
      document.execCommand('copy');
      this.alertService.success('คัดลอกแล้ว');
    } catch (e) {
      this.alertService.info('กด Ctrl+C (หรือ ⌘+C) เพื่อคัดลอก');
    }
  }

  closeNewKey() {
    this.alertService.confirm('บันทึก key ไว้แล้วใช่หรือไม่? ปิดหน้าต่างนี้แล้วจะดู key นี้อีกไม่ได้')
      .then(() => {
        this.newKey = '';
        this.newKeyModal = false;
      }).catch(() => { });
  }

  revoke(item: any) {
    this.alertService.confirm(`ยกเลิก key "${item.name}" (${item.key_prefix}…) ใช่หรือไม่? ระบบที่ใช้ key นี้จะดึงข้อมูลไม่ได้ภายใน 30 วินาที`)
      .then(async () => {
        this.loading.show();
        try {
          const rs: any = await this.apiKeyService.revoke(item.api_key_id);
          this.loading.hide();
          if (rs.ok) {
            this.alertService.success();
            this.getList();
          } else {
            this.alertService.error(rs.error);
          }
        } catch (error) {
          this.loading.hide();
          this.alertService.serverError();
        }
      }).catch(() => { });
  }
}
