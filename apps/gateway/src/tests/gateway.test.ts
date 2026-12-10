import http from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { loadEnv } from '../config/env.js';

describe('SprintForge Express Gateway', () => {
  let mockUpstream: http.Server;
  let mockUpstreamPort = 0;
  let lastUpstreamBody = '';
  let lastStripeSig = '';
  let lastCorrelationId = '';

  beforeAll(async () => {
    mockUpstream = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        lastUpstreamBody = Buffer.concat(chunks).toString('utf8');
        lastStripeSig = String(req.headers['stripe-signature'] ?? '');
        lastCorrelationId = String(req.headers['x-correlation-id'] ?? '');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ received: true, path: req.url }));
      });
    });

    await new Promise<void>((resolve) => {
      mockUpstream.listen(0, '127.0.0.1', () => {
        const address = mockUpstream.address();
        if (address && typeof address === 'object') {
          mockUpstreamPort = address.port;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      mockUpstream.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('adds security headers, correlation ID, and aggregates healthy status', async () => {
    const env = loadEnv({
      NODE_ENV: 'test',
      DJANGO_API_URL: `http://127.0.0.1:${mockUpstreamPort}`,
    });
    const { app } = createApp({
      env,
      healthDeps: {
        checkGatewayDb: async () => ({ status: 'ok' }),
        checkUpstreamApi: async () => ({ status: 'ok', service: 'sprintforge-api' }),
      },
    });

    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-correlation-id']).toMatch(/^req_/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['ratelimit']).toBeDefined();
    expect(res.headers['ratelimit-policy']).toBeDefined();
    expect(res.body.status).toBe('ok');
    expect(res.body.gateway_db.status).toBe('ok');
  });

  it('returns 503 degraded when upstream API is unavailable', async () => {
    const env = loadEnv({ NODE_ENV: 'test' });
    const { app } = createApp({
      env,
      healthDeps: {
        checkGatewayDb: async () => ({ status: 'ok' }),
        checkUpstreamApi: async () => ({ status: 'unavailable' }),
      },
    });

    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
  });

  it('forwards /api/v1/webhooks/stripe/ with unparsed raw bytes and Stripe-Signature intact', async () => {
    const env = loadEnv({
      NODE_ENV: 'test',
      DJANGO_API_URL: `http://127.0.0.1:${mockUpstreamPort}`,
    });
    const { app } = createApp({
      env,
      healthDeps: {
        checkGatewayDb: async () => ({ status: 'ok' }),
        checkUpstreamApi: async () => ({ status: 'ok' }),
      },
    });

    // Deliberate irregular whitespace that JSON.parse + JSON.stringify would alter
    const rawStripePayload = '{"id": "evt_123",  "type":   "checkout.session.completed"}';

    const res = await request(app)
      .post('/api/v1/webhooks/stripe/')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', 't=1700000000,v1=deadbeef')
      .set('X-Correlation-ID', 'req_stripe_raw_check')
      .send(rawStripePayload);

    expect(res.status).toBe(200);
    expect(lastUpstreamBody).toBe(rawStripePayload);
    expect(lastStripeSig).toBe('t=1700000000,v1=deadbeef');
    expect(lastCorrelationId).toBe('req_stripe_raw_check');
    expect(res.body.path).toBe('/api/v1/webhooks/stripe/');
  });
});
