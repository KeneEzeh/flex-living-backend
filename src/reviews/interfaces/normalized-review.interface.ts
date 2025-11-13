export interface NormalizedReviewCategory {
  category: string;
  score: number | null;
}

export interface NormalizedReview {
  id: number;
  listingId: number;
  listingName: string;
  channel: string;
  type: string;
  status: string;
  submittedAt: string;
  submittedAtEpoch: number;
  rating: number | null;
  categories: NormalizedReviewCategory[];
  guestName: string;
  summary: string;
  privateNotes: string | null;
  managerApproved: boolean;
  period: {
    year: number;
    month: number;
    weekOfYear: number;
  };
}

export interface ListingReviewSummary {
  listingId: number;
  listingName: string;
  channel: string;
  totalReviews: number;
  approvedReviews: number;
  averageRating: number | null;
  categoryAverages: NormalizedReviewCategory[];
  lastReviewDate: string | null;
}

export interface HostawayReviewsResponse {
  source: string;
  lastUpdatedAt: string;
  totals: {
    reviews: number;
    approved: number;
    channels: number;
    listings: number;
  };
  filters: {
    channels: string[];
    types: string[];
    categories: string[];
    years: number[];
  };
  listings: ListingReviewSummary[];
  reviews: NormalizedReview[];
}

