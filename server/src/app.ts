import type { Types } from 'mongoose';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User, Campaign, Recommendation, Asset, AuditLog } from './models';
import { CPR, Channel, estimate, validateAsset, launchBlockers } from './rules';
import { templateGenerator as gen } from './generator';
import { recommend } from './recommend';

class HttpError extends Error { constructor(public status: number, message: string, public details?: string[]) { super(message); } }
const log = (req: Request, campaignId: Types.ObjectId, action: string, description = action) =>
  AuditLog.create({ userId: req.user.id, role: req.user.role, campaignId, action, description });
declare global { namespace Express { interface Request { user: { id: string; role: string } } } }

export const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173' }), express.json({ limit: '100kb' }));

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = z.object({ email: z.string().email(), password: z.string() }).parse(req.body);
  const u = await User.findOne({ email });
  if (!u || !await bcrypt.compare(password, u.passwordHash!)) throw new HttpError(401, 'Wrong email or password');
  const user = { id: u.id, role: u.role!, name: u.name };
  res.json({ user, token: jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET!, { expiresIn: '8h' }) });
});

// Everything below is planner-only.
app.use('/api', (req, _res, next) => {
  try { req.user = jwt.verify(req.headers.authorization?.replace('Bearer ', '') ?? '', process.env.JWT_SECRET!) as any; }
  catch { throw new HttpError(401, 'Sign in required'); }
  if (req.user.role !== 'MARKETING') throw new HttpError(403, 'Marketing role required');
  next();
});

const briefSchema = z.object({
  eventType: z.enum(['Webinar', 'Open House', 'Information Session', 'Virtual Workshop', 'Campus Event']),
  program: z.enum(['Online MBA', 'Computer Science', 'Business Analytics', 'Data Science', 'Engineering']),
  title: z.string().trim().min(3).max(100), date: z.string().date(), time: z.string().regex(/^\d{2}:\d{2}$/),
  audience: z.enum(['High School Students', 'Undergraduate Students', 'Working Professionals', 'Graduate Applicants', 'International Students']),
  goal: z.number().int().positive(), budget: z.number().positive(),
});

const load = async (id: string, editable = true) => {
  const c = await Campaign.findById(id);
  if (!c) throw new HttpError(404, 'Campaign not found');
  if (editable && c.status === 'LAUNCHED') throw new HttpError(409, 'Campaign already launched');
  return c;
};

app.get('/api/campaigns', async (_req, res) => { res.json(await Campaign.find().sort({ createdAt: -1 })); });
app.get('/api/campaigns/:id', async (req, res) => {
  const campaign = await load(req.params.id, false), q = { campaignId: campaign._id };
  res.json({ campaign, recommendations: await Recommendation.find(q), assets: await Asset.find(q) });
});
app.post('/api/campaigns', async (req, res) => {
  const c = await Campaign.create({ ...briefSchema.parse(req.body), createdBy: req.user.id });
  await Recommendation.insertMany(recommend(c as any).map(r => ({ ...r, campaignId: c._id })));
  await log(req, c._id, 'CAMPAIGN_CREATED');
  await log(req, c._id, 'RECOMMENDATIONS_GENERATED');
  res.status(201).json(c);
});

app.put('/api/campaigns/:id/plan', async (req, res) => {
  const picks = z.array(z.object({ channel: z.string(), budget: z.number().positive() })).min(1).parse(req.body.picks);
  const c = await load(req.params.id);
  if (new Set(picks.map(p => p.channel)).size !== picks.length || picks.some(p => !(p.channel in CPR))) throw new HttpError(400, 'Invalid channel list');
  if (picks.reduce((s, p) => s + p.budget, 0) > c.budget!) throw new HttpError(422, 'Selected total exceeds paid budget');
  await Recommendation.updateMany({ campaignId: c._id }, { selected: false });
  for (const p of picks) await Recommendation.updateOne({ campaignId: c._id, channel: p.channel }, { budget: p.budget, selected: true });
  await Asset.deleteMany({ campaignId: c._id });
  await Asset.insertMany(await Promise.all([...picks.map(p => p.channel), 'LANDING', 'FORM']
    .map(async type => ({ campaignId: c._id, type, content: await gen.generate(type, c as any, 0) }))));
  c.status = 'ASSETS_PENDING';
  await c.save();
  const total = picks.reduce((s, p) => s + estimate(p.budget, CPR[p.channel as Channel]), 0);
  await log(req, c._id, 'PLAN_APPROVED', `${picks.map(p => `${p.channel} $${p.budget}`).join(', ')}; est. ${total} registrations`);
  await log(req, c._id, 'ASSETS_GENERATED');
  res.json(c);
});

// action: edit | regenerate | approve
app.post('/api/campaigns/:id/assets/:type/:action', async (req, res) => {
  const { action, type } = req.params;
  if (!['edit', 'regenerate', 'approve'].includes(action)) throw new HttpError(404, 'Unknown action');
  const c = await load(req.params.id);
  const a = await Asset.findOne({ campaignId: c._id, type });
  if (!a) throw new HttpError(404, 'Asset not found');
  if (action === 'approve') {
    const errors = validateAsset(type, a.content);
    if (errors.length) { a.status = 'INVALID'; await a.save(); throw new HttpError(422, 'Validation failed', errors); }
    a.status = 'APPROVED';
  } else {
    a.content = action === 'edit' ? z.record(z.unknown()).parse(req.body.content) : await gen.generate(type, c as any, Date.now());
    a.status = validateAsset(type, a.content).length ? 'INVALID' : 'DRAFT';
  }
  await a.save();
  const pending = await Asset.countDocuments({ campaignId: c._id, status: { $ne: 'APPROVED' } });
  c.status = pending ? 'ASSETS_PENDING' : 'READY_TO_LAUNCH';
  await c.save();
  await log(req, c._id, `ASSET_${action.toUpperCase()}`, type);
  res.json(a);
});

app.post('/api/campaigns/:id/launch', async (req, res) => {
  if (req.body?.confirm !== true) throw new HttpError(400, 'Confirmation required');
  const c = await load(req.params.id);
  if (!['ASSETS_PENDING', 'READY_TO_LAUNCH'].includes(c.status!)) throw new HttpError(409, 'Approve the campaign plan first');
  const channels = (await Recommendation.find({ campaignId: c._id, selected: true })).map(r => r.channel!);
  const blockers = launchBlockers(channels, await Asset.find({ campaignId: c._id }) as any);
  if (blockers.length) throw new HttpError(409, 'Launch blocked', blockers);
  c.status = 'LAUNCHED';
  c.launch = { at: new Date(), by: req.user.id, channels, simulated: true };
  await c.save();
  await log(req, c._id, 'CAMPAIGN_LAUNCHED', `Simulated: ${channels.join(', ')}`);
  res.json(c);
});

app.get('/api/dashboard', async (_req, res) => {
  const picked = await Recommendation.find({ selected: true });
  const allocation: Record<string, number> = {};
  let estimated = 0;
  for (const r of picked) { allocation[r.channel!] = (allocation[r.channel!] ?? 0) + r.budget!; estimated += estimate(r.budget!, r.cpr!); }
  res.json({ allocation, estimated, pendingAssets: await Asset.countDocuments({ status: { $ne: 'APPROVED' } }) });
});

app.get('/api/audit', async (_req, res) => { res.json(await AuditLog.find().sort({ createdAt: -1 }).limit(200).populate('userId', 'name').populate('campaignId', 'title')); });

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) return void res.status(400).json({ error: 'Invalid input', details: err.issues.map(i => `${i.path}: ${i.message}`) });
  if (err.name === 'CastError') return void res.status(404).json({ error: 'Not found' });
  if (!err.status) console.error(err);
  res.status(err.status ?? 500).json({ error: err.status ? err.message : 'Server error', details: err.details });
});
