import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { getISOWeek, parse } from 'date-fns';
import { HOSTAWAY_REVIEW_FIXTURES } from '../data/hostaway-reviews.mock';
import { HostawayReview } from '../interfaces/hostaway-review.interface';
import {
  HostawayReviewsResponse,
  ListingReviewSummary,
  NormalizedReview,
  NormalizedReviewCategory,
} from '../interfaces/normalized-review.interface';

import { firstValueFrom } from 'rxjs';

@Injectable()
export class HostawayReviewsService {
  private readonly logger = new Logger(HostawayReviewsService.name);
  private readonly hostawayAccountId = process.env.HOSTAWAY_ACCOUNT_ID;
  private readonly hostawayApiKey = process.env.HOSTAWAY_API_KEY;

  private approvalState = new Map<number, boolean>();

  constructor(private readonly httpService: HttpService) {}

  async fetchRawReviews(): Promise<HostawayReview[]> {
    return HOSTAWAY_REVIEW_FIXTURES;
  }

  async fetchLiveReviews(): Promise<HostawayReview[]> {
    try {
      const accessToken = await this.fetchHostawayAccessToken();
      const response = await firstValueFrom(
        this.httpService.get<{
          result?: HostawayReview[];
        }>('https://api.hostaway.com/v1/reviews', {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          params: {
            accountId: this.hostawayAccountId,
            page: 1,
            limit: 200,
          },
        }),
      );

      const reviews = response.data?.result ?? [];

      if (!Array.isArray(reviews) || reviews.length === 0) {
        this.logger.warn(
          'Hostaway reviews response did not contain a result array. Falling back to fixtures.',
        );
        return HOSTAWAY_REVIEW_FIXTURES;
      }

      return reviews;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown error occurred';
      this.logger.error(
        `Failed to fetch live Hostaway reviews: ${message}`,
        error instanceof Error ? error.stack : undefined,
      );
      return HOSTAWAY_REVIEW_FIXTURES;
    }
  }

  async updateApprovalStatus(
    reviewId: number,
    approved: boolean,
  ): Promise<boolean> {
    this.approvalState.set(reviewId, approved);
    return approved;
  }

  async getNormalizedReviews(): Promise<HostawayReviewsResponse> {
    const rawReviews = await this.fetchRawReviews();
    const normalizedReviews = rawReviews
      .filter((review) => review.status !== 'archived')
      .map((review) => this.normalizeReview(review))
      .sort((a, b) => b.submittedAtEpoch - a.submittedAtEpoch);

    const listings = this.buildListingSummaries(normalizedReviews);
    const filters = this.buildFilters(normalizedReviews);
    const totals = {
      reviews: normalizedReviews.length,
      approved: normalizedReviews.filter((review) => review.managerApproved)
        .length,
      channels: filters.channels.length,
      listings: listings.length,
    };

    return {
      source: 'hostaway-mock',
      lastUpdatedAt: new Date().toISOString(),
      totals,
      filters,
      listings,
      reviews: normalizedReviews,
    };
  }

  private async fetchHostawayAccessToken(): Promise<string> {
    try {
      const body = new URLSearchParams();
      body.append('grant_type', 'client_credentials');
      body.append('client_id', String(this.hostawayAccountId));
      body.append('client_secret', String(this.hostawayApiKey));

      const response = await firstValueFrom(
        this.httpService.post<{ access_token?: string }>(
          'https://api.hostaway.com/v1/accessTokens',
          body.toString(),
          {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
            },
          },
        ),
      );

      const token = response.data?.access_token;

      if (!token) {
        throw new Error('Access token missing from Hostaway response');
      }

      return token;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown error occurred';
      this.logger.error(
        `Failed to obtain Hostaway access token: ${message}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  private normalizeReview(review: HostawayReview): NormalizedReview {
    const submittedAt = this.parseDate(review.submittedAt);
    const categories = (review.reviewCategory ?? []).map((category) => ({
      category: this.toDisplayLabel(category.category),
      // Normalize category scores from 1-10 scale to 1-5 scale
      score: category.rating !== null ? category.rating / 2 : null,
    }));

    const computedRating = this.resolveRating(review.rating, categories);

    // Use stored approval state if available, otherwise fall back to review's default
    const managerApproved = this.approvalState.has(review.id)
      ? this.approvalState.get(review.id)!
      : (review.managerApproved ?? false);

    return {
      id: review.id,
      listingId: review.listingId,
      listingName: review.listingName,
      channel: review.channel,
      type: review.type,
      status: review.status,
      submittedAt: submittedAt.toISOString(),
      submittedAtEpoch: submittedAt.getTime(),
      rating: computedRating,
      categories,
      guestName: review.guestName,
      summary: review.publicReview,
      privateNotes: review.privateReview ?? null,
      managerApproved,
      period: {
        year: submittedAt.getUTCFullYear(),
        month: submittedAt.getUTCMonth() + 1,
        weekOfYear: getISOWeek(submittedAt),
      },
    };
  }

  private resolveRating(
    rating: number | null,
    categories: NormalizedReviewCategory[],
  ): number | null {
    // Normalize rating from 1-10 scale to 1-5 scale
    if (rating !== null && !Number.isNaN(rating)) {
      return Number((rating / 2).toFixed(2));
    }

    // Category scores are already normalized to 1-5 scale in normalizeReview()
    const categoryScores = categories
      .map((category) => category.score)
      .filter((score): score is number => typeof score === 'number');

    if (!categoryScores.length) {
      return null;
    }

    const average =
      categoryScores.reduce((total, score) => total + score, 0) /
      categoryScores.length;

    return Number(average.toFixed(2));
  }

  private buildListingSummaries(
    reviews: NormalizedReview[],
  ): ListingReviewSummary[] {
    const listingMap = new Map<
      number,
      {
        listingId: number;
        listingName: string;
        channel: string;
        totalReviews: number;
        approvedReviews: number;
        ratingSum: number;
        ratingCount: number;
        categories: Map<string, { sum: number; count: number }>;
        latestEpoch: number;
      }
    >();

    reviews.forEach((review) => {
      const existing = listingMap.get(review.listingId) ?? {
        listingId: review.listingId,
        listingName: review.listingName,
        channel: review.channel,
        totalReviews: 0,
        approvedReviews: 0,
        ratingSum: 0,
        ratingCount: 0,
        categories: new Map<string, { sum: number; count: number }>(),
        latestEpoch: 0,
      };

      existing.totalReviews += 1;
      if (review.managerApproved) {
        existing.approvedReviews += 1;
      }

      if (typeof review.rating === 'number') {
        existing.ratingSum += review.rating;
        existing.ratingCount += 1;
      }

      review.categories.forEach((category) => {
        if (category.score === null) {
          return;
        }

        const current = existing.categories.get(category.category) ?? {
          sum: 0,
          count: 0,
        };
        current.sum += category.score;
        current.count += 1;
        existing.categories.set(category.category, current);
      });

      if (review.submittedAtEpoch > existing.latestEpoch) {
        existing.latestEpoch = review.submittedAtEpoch;
      }

      listingMap.set(review.listingId, existing);
    });

    return Array.from(listingMap.values())
      .map<ListingReviewSummary>((entry) => {
        const categoryAverages: NormalizedReviewCategory[] = Array.from(
          entry.categories.entries(),
        )
          .map(([category, values]) => ({
            category,
            score: Number((values.sum / values.count).toFixed(2)),
          }))
          .sort((a, b) => a.category.localeCompare(b.category));

        return {
          listingId: entry.listingId,
          listingName: entry.listingName,
          channel: entry.channel,
          totalReviews: entry.totalReviews,
          approvedReviews: entry.approvedReviews,
          averageRating:
            entry.ratingCount > 0
              ? Number((entry.ratingSum / entry.ratingCount).toFixed(2))
              : null,
          categoryAverages,
          lastReviewDate:
            entry.latestEpoch > 0
              ? new Date(entry.latestEpoch).toISOString()
              : null,
        };
      })
      .sort((a, b) => a.listingName.localeCompare(b.listingName));
  }

  private buildFilters(
    reviews: NormalizedReview[],
  ): HostawayReviewsResponse['filters'] {
    const channels = new Set<string>();
    const types = new Set<string>();
    const categories = new Set<string>();
    const years = new Set<number>();

    reviews.forEach((review) => {
      channels.add(review.channel);
      types.add(review.type);
      years.add(review.period.year);
      review.categories.forEach((category) => {
        categories.add(category.category);
      });
    });

    return {
      channels: Array.from(channels).sort((a, b) => a.localeCompare(b)),
      types: Array.from(types).sort((a, b) => a.localeCompare(b)),
      categories: Array.from(categories).sort((a, b) => a.localeCompare(b)),
      years: Array.from(years).sort((a, b) => a - b),
    };
  }

  private toDisplayLabel(value: string): string {
    if (!value) {
      return value;
    }

    return value
      .replace(/[_-]+/g, ' ')
      .split(' ')
      .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
      .join(' ');
  }

  private parseDate(value: string): Date {
    if (!value) {
      return new Date(0);
    }

    const direct = new Date(value);
    if (!Number.isNaN(direct.getTime())) {
      return direct;
    }

    const parsed = parse(value, 'yyyy-MM-dd HH:mm:ss', new Date());
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }

    return new Date(0);
  }
}
