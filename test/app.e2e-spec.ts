import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('/api/reviews/hostaway (GET)', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/reviews/hostaway')
      .expect(200);

    expect(response.body).toMatchObject({
      source: 'hostaway-mock',
      totals: expect.any(Object),
      filters: expect.any(Object),
      listings: expect.any(Array),
      reviews: expect.any(Array),
    });
    expect(response.body.reviews).toHaveLength(8);
    expect(response.body.listings).toHaveLength(3);
  });
});
