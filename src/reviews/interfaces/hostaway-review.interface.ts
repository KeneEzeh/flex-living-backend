export interface HostawayReviewCategory {
  category: string;
  rating: number | null;
}

export interface HostawayReview {
  id: number;
  listingId: number;
  listingName: string;
  channel: string;
  type: 'guest-to-host' | 'host-to-guest';
  status: 'published' | 'pending' | 'archived';
  rating: number | null;
  reviewCategory: HostawayReviewCategory[];
  submittedAt: string;
  guestName: string;
  publicReview: string;
  privateReview?: string | null;
  managerApproved?: boolean;
}

