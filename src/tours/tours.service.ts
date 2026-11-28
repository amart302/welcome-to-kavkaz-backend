import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { PaginatedResult } from '@/common/types/pagination.types';
import {
  ServiceDataResponse,
  ServiceMessageResponse,
} from '@/common/types/service-response.types';
import { Prisma } from '@/generated/prisma/client';
import { PrismaService } from '@/prisma/prisma.service';

import { CreateTourDto } from './dto/create-tour.dto';
import { FindAllToursDto } from './dto/find-all-tours.dto';
import { UpdateTourDto } from './dto/update-tour.dto';
import { tourCardSelect, tourDetailsSelect } from './selects/tour.selects';
import { TourCardResponse, TourDetailsResponse } from './types/tour.types';

@Injectable()
export class ToursService {
  private readonly logger = new Logger(ToursService.name);

  constructor(private readonly prismaService: PrismaService) {}

  private async getPaginatedTours(
    query: FindAllToursDto,
    scope: Prisma.TourWhereInput,
  ): Promise<PaginatedResult<TourCardResponse>> {
    const { page = 1, limit = 10, search } = query;

    const skip = (page - 1) * limit;

    const where = {
      ...scope,

      ...(search && {
        title: {
          contains: search,
        },
      }),
    };

    const [tours, total] = await this.prismaService.$transaction([
      this.prismaService.tour.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: tourCardSelect,
      }),
      this.prismaService.tour.count({ where }),
    ]);

    return {
      items: tours,
      meta: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    };
  }

  private async getTourOrThrow(
    where: Prisma.TourWhereUniqueInput,
  ): Promise<TourDetailsResponse> {
    const tour = await this.prismaService.tour.findUnique({
      where,
      select: tourDetailsSelect,
    });

    if (!tour) {
      this.logger.warn(
        `Tour retrieval failed: tour not found (tourId=${where.id})`,
      );

      throw new NotFoundException('Тур не найден');
    }

    return tour;
  }

  async create(
    dto: CreateTourDto,
  ): Promise<ServiceDataResponse<TourDetailsResponse>> {
    const { days, images, ...data } = dto;
    const { slug, durationDays } = data;

    this.logger.log(`Tour creation started (slug=${slug})`);

    const invalidDay = days?.find(({ dayNumber }) => dayNumber > durationDays);

    if (invalidDay) {
      this.logger.warn(
        `Tour creation failed: day exceeds tour duration (slug=${slug}, dayNumber=${invalidDay.dayNumber}, durationDays=${durationDays})`,
      );

      throw new BadRequestException(
        'Номер дня программы не может превышать длительность тура',
      );
    }

    const tour = await this.prismaService.$transaction(async (tx) => {
      const createdTour = await tx.tour
        .create({ data })
        .catch((error: unknown) => {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002'
          ) {
            this.logger.warn(
              `Tour creation failed: slug already exists (slug=${slug})`,
            );

            throw new ConflictException('Тур с таким slug уже существует');
          }

          throw error;
        });

      if (days?.length) {
        await tx.tourDay.createMany({
          data: days.map((item) => ({ ...item, tourId: createdTour.id })),
        });
      }

      for (const image of images ?? []) {
        const { count } = await tx.image.updateMany({
          where: { id: image.id, tourId: null },
          data: {
            tourId: createdTour.id,
            position: image.position,
          },
        });

        if (count === 0) {
          this.logger.warn(
            `Tour creation failed: image unavailable (slug=${slug}, imageId=${image.id})`,
          );

          throw new BadRequestException(
            'Изображение не найдено или уже привязано к туру',
          );
        }
      }

      return tx.tour.findUniqueOrThrow({
        where: { id: createdTour.id },
        select: tourDetailsSelect,
      });
    });

    this.logger.log(`Tour creation completed successfully (tourId=${tour.id})`);

    return {
      message: 'Тур успешно создан',
      data: tour,
    };
  }

  async findAll(
    query: FindAllToursDto,
  ): Promise<ServiceDataResponse<PaginatedResult<TourCardResponse>>> {
    this.logger.log('Tour list retrieval started');

    const data = await this.getPaginatedTours(query, { isActive: true });

    this.logger.log(
      `Tour list retrieval completed successfully (page=${data.meta.page}, limit=${data.meta.limit}, returned=${data.items.length}, total=${data.meta.total})`,
    );

    return {
      message: 'Туры успешно получены',
      data,
    };
  }

  async findAllForAdmin(
    query: FindAllToursDto,
  ): Promise<ServiceDataResponse<PaginatedResult<TourCardResponse>>> {
    this.logger.log('Admin tour list retrieval started');

    const data = await this.getPaginatedTours(query, {});

    this.logger.log(
      `Admin tour list retrieval completed successfully (page=${data.meta.page}, limit=${data.meta.limit}, returned=${data.items.length}, total=${data.meta.total})`,
    );

    return {
      message: 'Туры успешно получены',
      data,
    };
  }

  async findById(
    id: string,
  ): Promise<ServiceDataResponse<TourDetailsResponse>> {
    this.logger.log(`Tour retrieval started (tourId=${id})`);

    const tour = await this.getTourOrThrow({ id, isActive: true });

    this.logger.log(
      `Tour retrieval completed successfully (tourId=${tour.id})`,
    );

    return {
      message: 'Тур успешно получен',
      data: tour,
    };
  }

  async findByIdForAdmin(
    id: string,
  ): Promise<ServiceDataResponse<TourDetailsResponse>> {
    this.logger.log(`Admin tour retrieval started (tourId=${id})`);

    const tour = await this.getTourOrThrow({ id });

    this.logger.log(
      `Admin tour retrieval completed successfully (tourId=${tour.id})`,
    );

    return {
      message: 'Тур успешно получен',
      data: tour,
    };
  }

  update(id: string, dto: UpdateTourDto) {
    void dto;
    return `This action updates a #${id} tour`;
  }

  async remove(id: string): Promise<ServiceMessageResponse> {
    this.logger.log(`Tour deletion started (tourId=${id})`);

    await this.prismaService.tour
      .delete({ where: { id } })
      .catch((error: unknown) => {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2025'
        ) {
          this.logger.warn(
            `Tour deletion failed: tour not found (tourId=${id})`,
          );
          throw new NotFoundException('Тур не найден');
        }

        throw error;
      });

    this.logger.log(`Tour deletion completed successfully (tourId=${id})`);

    return { message: 'Тур успешно удалён' };
  }
}
