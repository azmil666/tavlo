import { Controller, Get } from '@nestjs/common';

export interface HealthStatusResponse {
  status: 'ok';
  service: 'tavlo-api';
  timestamp: string;
}

@Controller('health')
export class HealthController {
  @Get()
  getHealth(): HealthStatusResponse {
    return {
      status: 'ok',
      service: 'tavlo-api',
      timestamp: new Date().toISOString(),
    };
  }
}
