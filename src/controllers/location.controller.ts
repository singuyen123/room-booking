import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CreateLocationDto, FindLocationsQueryDto, UpdateLocationDto } from '../dto/location.dto';
import { ILocation } from '../interfaces/models/location.interface';
import { UserRole } from '../interfaces/models/user.interface';
import {
  ILocationService,
  LOCATION_SERVICE,
  RemoveLocationResult,
} from '../interfaces/services/location.service.interface';
import { Location } from '../models/location.model';
import { Roles } from '../middlewares/auth.decorators';

@ApiTags('locations')
@ApiBearerAuth()
@Roles(UserRole.ADMIN, UserRole.MANAGER)
@Controller({ path: 'locations', version: '1' })
export class LocationController {
  constructor(@Inject(LOCATION_SERVICE) private readonly locationService: ILocationService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a location node',
    description:
      'Adds a node to the hierarchy. BUILDING is a root; FLOOR must reference a ' +
      'BUILDING parent; ROOM must reference a FLOOR parent and provide a capacity.',
  })
  @ApiCreatedResponse({ type: Location })
  @ApiBadRequestResponse({ description: 'Validation error.' })
  @ApiNotFoundResponse({ description: 'Parent not found.' })
  @ApiUnprocessableEntityResponse({ description: 'Hierarchy / business-rule violation.' })
  create(@Body() dto: CreateLocationDto): Promise<ILocation> {
    return this.locationService.create(dto);
  }

  @Get('tree')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.MEMBER)
  @ApiOperation({
    summary: 'Retrieve the location tree',
    description:
      'Returns the full nested forest of buildings. Provide `rootId` to return ' +
      'only the subtree rooted at a given node.',
  })
  @ApiQuery({ name: 'rootId', required: false, description: 'Subtree root id.' })
  @ApiOkResponse({ type: [Location] })
  getTree(@Query('rootId') rootId?: string): Promise<ILocation[]> {
    return this.locationService.findTree(rootId);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.MEMBER)
  @ApiOperation({ summary: 'List locations (flat, filterable)' })
  @ApiOkResponse({ type: [Location] })
  findAll(@Query() query: FindLocationsQueryDto): Promise<ILocation[]> {
    return this.locationService.findAll(query);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.MEMBER)
  @ApiOperation({ summary: 'Get a single location with its direct children' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: Location })
  @ApiNotFoundResponse({ description: 'Location not found.' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ILocation> {
    return this.locationService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update mutable attributes of a location' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: Location })
  @ApiNotFoundResponse({ description: 'Location not found.' })
  @ApiUnprocessableEntityResponse({ description: 'Business-rule violation.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLocationDto,
  ): Promise<ILocation> {
    return this.locationService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete a location (and all descendants)',
    description: 'Removing a node cascades to every descendant in its subtree.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Deleted, with count of removed descendants.' })
  @ApiNotFoundResponse({ description: 'Location not found.' })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<RemoveLocationResult> {
    return this.locationService.remove(id);
  }
}
