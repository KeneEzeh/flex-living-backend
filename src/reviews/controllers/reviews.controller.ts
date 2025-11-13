import { Controller, Get, Patch, Param, Body } from '@nestjs/common';
import { HostawayReviewsService } from '../services/hostaway-reviews.service';
import { HostawayReviewsResponse } from '../interfaces/normalized-review.interface';

@Controller('api/reviews')
export class ReviewsController {
  constructor(
    private readonly hostawayReviewsService: HostawayReviewsService,
  ) {}

  @Get('hostaway')
  async getHostawayReviews(): Promise<HostawayReviewsResponse> {
    return this.hostawayReviewsService.getNormalizedReviews();
  }

  @Get('public')
  async getPublicReviewsAll(): Promise<{
    reviews: HostawayReviewsResponse['reviews'];
  }> {
    const data = await this.hostawayReviewsService.getNormalizedReviews();
    const reviews = data.reviews.filter((review) => review.managerApproved);
    return { reviews };
  }

  @Get('public/:listingId')
  async getPublicReviewsByListing(
    @Param('listingId') listingId: string,
  ): Promise<{ reviews: HostawayReviewsResponse['reviews'] }> {
    const data = await this.hostawayReviewsService.getNormalizedReviews();
    const id = parseInt(listingId, 10);
    const reviews = data.reviews.filter(
      (review) => review.managerApproved && review.listingId === id,
    );
    return { reviews };
  }

  @Patch(':id/approve')
  async updateApprovalStatus(
    @Param('id') id: string,
    @Body() body: { approved: boolean },
  ): Promise<{ id: number; approved: boolean }> {
    const reviewId = parseInt(id, 10);
    const approved = await this.hostawayReviewsService.updateApprovalStatus(
      reviewId,
      body.approved,
    );
    return { id: reviewId, approved };
  }
}
