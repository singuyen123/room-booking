import { Controller, Get, Version, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../middlewares/auth.decorators';

/**
 * Lightweight liveness endpoint for load balancers / orchestrators.
 */
@ApiTags('health')
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  @Version(VERSION_NEUTRAL)
  @ApiOperation({ summary: 'Liveness probe.' })
  @ApiOkResponse({ description: 'Service is up.' })
  check(): { status: string; timestamp: string } {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }
}
