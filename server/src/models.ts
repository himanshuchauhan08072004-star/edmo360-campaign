import { Schema, model, Types } from 'mongoose';
const ref = (r: string) => ({ type: Types.ObjectId, ref: r, required: true, index: true });

export const User = model('User', new Schema({ email: { type: String, unique: true }, name: String, passwordHash: String, role: { type: String, enum: ['MARKETING', 'ADVISOR'] } }));
export const Campaign = model('Campaign', new Schema({
  eventType: String, program: String, title: String, date: String, time: String, audience: String, goal: Number, budget: Number,
  status: { type: String, default: 'BRIEF_CREATED', enum: ['DRAFT', 'BRIEF_CREATED', 'PLAN_APPROVED', 'ASSETS_PENDING', 'READY_TO_LAUNCH', 'LAUNCHED'] },
  launch: Schema.Types.Mixed, createdBy: ref('User'),
}, { timestamps: true }));
export const Recommendation = model('CampaignRecommendation', new Schema({ campaignId: ref('Campaign'), channel: String, audience: String, reason: String, budget: Number, cpr: Number, selected: Boolean }));
export const Asset = model('CampaignAsset', new Schema({ campaignId: ref('Campaign'), type: String, content: Schema.Types.Mixed, status: { type: String, default: 'DRAFT', enum: ['DRAFT', 'APPROVED', 'INVALID'] } }, { minimize: false }));
export const AuditLog = model('AuditLog', new Schema({ userId: ref('User'), role: String, action: String, campaignId: ref('Campaign'), description: String }, { timestamps: true }));
