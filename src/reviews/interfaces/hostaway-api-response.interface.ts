export interface HostawayApiReviewCategory {
  category: string;
  rating: number;
}

export interface HostawayApiReview {
  id: number;
  type: string;
  status: string;
  rating: number | null;
  publicReview: string;
  reviewCategory: HostawayApiReviewCategory[];
  submittedAt: string;
  guestName: string;
  listingName: string;
}

export interface HostawayApiResponse {
  status: string;
  result: HostawayApiReview[];
}

