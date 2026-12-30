import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../src/app';
import { Campaign, Recommendation, Asset } from '../src/models';
import { validateAsset, estimate } from '../src/rules';
import { templateGenerator } from '../src/generator';
import { recommend } from '../src/recommend';

process.env.JWT_SECRET = 'test-secret';
const auth = (role: string) => `Bearer ${jwt.sign({ id: '1', role }, 'test-secret')}`;
const launch = () => request(app).post('/api/campaigns/x/launch').set('Authorization', auth('MARKETING')).send({ confirm: true });
afterEach(() => vi.restoreAllMocks());

describe('content checks', () => {
  it('rejects long Google headline', () => expect(validateAsset('GOOGLE', { headline: 'a'.repeat(31), description: 'ok' })).toHaveLength(1));
  it('rejects long Google description', () => expect(validateAsset('GOOGLE', { headline: 'ok', description: 'a'.repeat(91) })).toHaveLength(1));
  it.each(['GUARANTEED admission', 'Assured admission', '100% admission', 'You will get a job'])('rejects "%s"', text =>
    expect(validateAsset('META', { text })).toContain('Text promises admission or outcomes'));
  it('rejects form without consent', () => expect(validateAsset('FORM', { fields: [{ name: 'email', type: 'email' }] })).toHaveLength(1));
  it('generated assets pass checks', async () => {
    const b = { eventType: 'Information Session', program: 'Business Analytics', title: 'Meet the faculty', date: '2027-01-14', time: '18:00', audience: 'Working Professionals' };
    for (const t of ['GOOGLE', 'META', 'LINKEDIN', 'RETARGETING', 'ORGANIC', 'EMAIL', 'LANDING', 'FORM'])
      expect(validateAsset(t, await templateGenerator.generate(t, b, 0)), t).toEqual([]);
  });
  it('estimates registrations', () => expect(estimate(1000, 8)).toBe(125));
});

describe('roles and gates', () => {
  it('requires a token', async () => { expect((await request(app).get('/api/campaigns')).status).toBe(401); });
  it('lets marketing read planner', async () => {
    vi.spyOn(Campaign, 'find').mockReturnValue({ sort: async () => [] } as any);
    expect((await request(app).get('/api/campaigns').set('Authorization', auth('MARKETING'))).status).toBe(200);
  });
  it.each([['get', '/api/campaigns'], ['post', '/api/campaigns'], ['put', '/api/campaigns/x/plan'], ['post', '/api/campaigns/x/assets/META/approve'], ['post', '/api/campaigns/x/launch'], ['get', '/api/audit'], ['get', '/api/dashboard']] as const)(
    'gives advisor 403 on %s %s', async (m, url) => { expect((await request(app)[m](url).set('Authorization', auth('ADVISOR'))).status).toBe(403); });
  it('blocks launch before plan approval', async () => {
    vi.spyOn(Campaign, 'findById').mockResolvedValue({ status: 'BRIEF_CREATED' } as any);
    expect((await launch()).status).toBe(409);
  });
  it('blocks launch with unapproved assets', async () => {
    vi.spyOn(Campaign, 'findById').mockResolvedValue({ status: 'ASSETS_PENDING' } as any);
    vi.spyOn(Recommendation, 'find').mockResolvedValue([{ channel: 'META' }] as any);
    vi.spyOn(Asset, 'find').mockResolvedValue([{ type: 'META', status: 'DRAFT', content: {} }] as any);
    const r = await launch();
    expect(r.status).toBe(409);
    expect(r.body.details).toContain('META: not approved');
  });
});

describe('recommendations', () => {
  it('stays within budget and favours LinkedIn for professionals', () => {
    const r = recommend({ audience: 'Working Professionals', program: 'Online MBA', eventType: 'Webinar', budget: 3999 });
    expect(r).toHaveLength(6);
    expect(r.reduce((s, x) => s + x.budget, 0)).toBeLessThanOrEqual(3999);
    expect([...r].sort((a, b) => b.budget - a.budget)[0].channel).toBe('LINKEDIN');
  });
});
