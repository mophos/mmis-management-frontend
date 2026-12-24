import { Injectable, Inject } from '@angular/core';
import { AuthHttp } from 'angular2-jwt';
import 'rxjs/add/operator/map';
import 'rxjs/add/operator/toPromise';

/** จัดการ API key ของ Open API (backend: /api-keys ต้องมีสิทธิ์ UM_ADMIN) */
@Injectable()
export class ApiKeyService {

  constructor(
    @Inject('API_URL') private apiUrl: string,
    private authHttp: AuthHttp
  ) { }

  list() {
    return this.authHttp.get(`${this.apiUrl}/api-keys`)
      .map(res => res.json())
      .toPromise();
  }

  create(name: string, days: number, password: string) {
    return this.authHttp.post(`${this.apiUrl}/api-keys`, { name: name, days: days, password: password })
      .map(res => res.json())
      .toPromise();
  }

  revoke(id: number) {
    return this.authHttp.post(`${this.apiUrl}/api-keys/${id}/revoke`, {})
      .map(res => res.json())
      .toPromise();
  }
}
