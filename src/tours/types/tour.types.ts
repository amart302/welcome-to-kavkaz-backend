import { Prisma } from '@/generated/prisma/client';

import { tourCardSelect, tourDetailsSelect } from '../selects/tour.selects';

export type TourCardResponse = Prisma.TourGetPayload<{
  select: typeof tourCardSelect;
}>;

export type TourDetailsResponse = Prisma.TourGetPayload<{
  select: typeof tourDetailsSelect;
}>;
