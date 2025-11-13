import { HostawayReviewsService } from './hostaway-reviews.service';

describe('HostawayReviewsService', () => {
  let service: HostawayReviewsService;

  beforeEach(() => {
    service = new HostawayReviewsService();
  });

  it('returns normalized hostaway reviews with summaries and filters', async () => {
    const response = await service.getNormalizedReviews();

    expect(response.source).toBe('hostaway-mock');
    expect(response.reviews).toHaveLength(8);
    expect(response.listings).toHaveLength(3);
    expect(response.filters.channels).toEqual(['airbnb', 'booking', 'direct', 'google']);
    expect(response.filters.types).toEqual(['guest-to-host', 'host-to-guest']);
    expect(response.filters.years).toEqual([2023, 2024]);

    const shoreditchSummary = response.listings.find(
      (listing) => listing.listingId === 501,
    );
    expect(shoreditchSummary).toMatchObject({
      listingName: 'Shoreditch Heights - 2BR Loft',
      totalReviews: 2,
      approvedReviews: 2,
    });

    const sampleReview = response.reviews.find((review) => review.id === 7453);
    expect(sampleReview).toMatchObject({
      listingName: 'Shoreditch Heights - 2BR Loft',
      channel: 'airbnb',
      managerApproved: true,
    });
    expect(sampleReview?.categories).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ category: 'Cleanliness', score: 4.9 }),
      ]),
    );
  });
});

