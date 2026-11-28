import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { PaginatedResult } from '@/common/types/pagination.types';
import { ServiceDataResponse } from '@/common/types/service-response.types';

import { ApiFindAllTours, ApiFindTourById } from './docs/tours.swagger';
import { FindAllToursDto } from './dto/find-all-tours.dto';
import { ToursService } from './tours.service';
import { TourCardResponse, TourDetailsResponse } from './types/tour.types';

@Controller('tours')
@ApiTags('Tours')
export class ToursController {
  constructor(private readonly toursService: ToursService) {}

  @Get()
  @ApiFindAllTours()
  findAll(
    @Query() query: FindAllToursDto,
  ): Promise<ServiceDataResponse<PaginatedResult<TourCardResponse>>> {
    return this.toursService.findAll(query);
  }

  @Get(':id')
  @ApiFindTourById()
  findById(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ServiceDataResponse<TourDetailsResponse>> {
    return this.toursService.findById(id);
  }
}
