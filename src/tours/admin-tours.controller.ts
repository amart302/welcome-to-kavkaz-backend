import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Auth } from '@/common/decorators/auth.decorator';
import { PaginatedResult } from '@/common/types/pagination.types';
import {
  ServiceDataResponse,
  ServiceMessageResponse,
} from '@/common/types/service-response.types';

import {
  ApiCreateTour,
  ApiFindAllToursForAdmin,
  ApiFindTourByIdForAdmin,
  ApiRemoveTour,
} from './docs/tours.swagger';
import { CreateTourDto } from './dto/create-tour.dto';
import { FindAllToursDto } from './dto/find-all-tours.dto';
import { UpdateTourDto } from './dto/update-tour.dto';
import { ToursService } from './tours.service';
import { TourCardResponse, TourDetailsResponse } from './types/tour.types';

@Controller('admin/tours')
@ApiTags('AdminTours')
@Auth({ adminOnly: true })
export class AdminToursController {
  constructor(private readonly toursService: ToursService) {}

  @Post()
  @ApiCreateTour()
  create(
    @Body() dto: CreateTourDto,
  ): Promise<ServiceDataResponse<TourDetailsResponse>> {
    return this.toursService.create(dto);
  }

  @Get()
  @ApiFindAllToursForAdmin()
  findAllForAdmin(
    @Query() query: FindAllToursDto,
  ): Promise<ServiceDataResponse<PaginatedResult<TourCardResponse>>> {
    return this.toursService.findAllForAdmin(query);
  }

  @Get(':id')
  @ApiFindTourByIdForAdmin()
  findByIdForAdmin(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ServiceDataResponse<TourDetailsResponse>> {
    return this.toursService.findByIdForAdmin(id);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTourDto) {
    return this.toursService.update(id, dto);
  }

  @Delete(':id')
  @ApiRemoveTour()
  remove(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ServiceMessageResponse> {
    return this.toursService.remove(id);
  }
}
