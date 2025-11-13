import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ReviewsController } from './controllers/reviews.controller';
import { HostawayReviewsService } from './services/hostaway-reviews.service';

@Module({
  imports: [HttpModule],
  controllers: [ReviewsController],
  providers: [HostawayReviewsService],
  exports: [HostawayReviewsService],
})
export class ReviewsModule {}

