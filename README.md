## Flex Living Reviews Dashboard – Backend

NestJS backend that powers the Flex Living Reviews Dashboard developer assessment. It exposes a normalized API for Hostaway reviews using realistic mocked data so managers can explore portfolio health, filter by attributes, and decide which testimonials should appear on public property pages.

---

### Tech Stack

- NestJS 11 (Express adapter)
- TypeScript 5
- date-fns for date parsing and ISO week calculations
- Axios - HTTP client for external APIs
- Express - Web framework (via NestJS)

---

### Getting Started

```bash
npm install
npm run start:dev
```

The server starts on `http://localhost:3000`.

---

### API Overview

#### `GET /api/reviews/hostaway`

Returns normalized Hostaway review data ready for a dashboard UI.

Response outline:

- `source`: identifies the integration (`hostaway-mock`)
- `lastUpdatedAt`: ISO timestamp of the normalization run
- `totals`: review, listing, channel, and approval counts
- `filters`: unique filter metadata (channels, types, categories, years)
- `listings`: per-listing summary (totals, approvals, rating averages, category averages, last review)
- `reviews`: normalized review entries with sentiment context, categories, time buckets, and approval flags

All data is generated from curated Hostaway fixtures (`src/reviews/data/hostaway-reviews.mock.ts`) that simulate a realistic London portfolio across Airbnb, Booking.com, Direct, and Google channels.

---

### Key Implementation Notes

- **Normalization pipeline**: `HostawayReviewsService` converts raw Hostaway payloads into dashboard-friendly data structures, removing archived items, computing derived period metrics, and aggregating listing summaries.
- **Filter metadata**: Channels, review types, categories, and years are pre-computed server-side so the frontend can build filters without extra processing.
- **Extensibility**: The service is exported through `ReviewsModule`, making it straightforward to plug into later persistence layers or additional integrations (e.g., Google Places).

---

### Testing

```bash
# unit tests
npm run test

# e2e tests
npm run test:e2e
```

Unit coverage validates the normalization pipeline, while the e2e suite asserts the contract of `/api/reviews/hostaway`.

---

### Google Reviews Exploration

A `GoogleReviewsService` has been created (`src/reviews/services/google-reviews.service.ts`) with full documentation on integration requirements and implementation approach.

**Key Findings:**

- Requires Google Cloud Project with Places API enabled
- Needs API key and OAuth 2.0 for business owner reviews
- Must comply with Google's Terms of Service (display reviews unchanged)
- Service structure is ready; requires API credentials for production use

The mock data includes a manually imported Google review to demonstrate cross-channel functionality. The data model and filter plumbing already accommodate Google as an additional channel.

---

### Next Steps

- Persist approval state and review notes in a datastore.
- Add query parameters to `/api/reviews/hostaway` for server-side filtering.
- Introduce additional integration modules (e.g., real Google Places adaptor).
