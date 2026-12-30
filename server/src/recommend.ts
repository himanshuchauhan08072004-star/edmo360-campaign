import { CPR, Channel } from './rules';

// Illustrative fit weights per audience (assumptions, not benchmarks). Order: META, LINKEDIN, GOOGLE, RETARGETING, ORGANIC, EMAIL.
const WEIGHTS: Record<string, number[]> = {
  'High School Students': [35, 5, 25, 15, 12, 8],
  'Undergraduate Students': [30, 10, 25, 15, 10, 10],
  'Working Professionals': [15, 35, 25, 10, 5, 10],
  'Graduate Applicants': [15, 25, 30, 12, 6, 12],
  'International Students': [30, 10, 30, 10, 8, 12],
};
const WHY: Record<Channel, (program: string, audience: string, eventType: string) => string> = {
  META: (p, a) => `Interest targeting on Facebook and Instagram to introduce ${p} to ${a}.`,
  LINKEDIN: (p, a) => `Job title and education targeting to reach ${a} who may consider ${p}. Highest cost per registration.`,
  GOOGLE: p => `Captures people already searching for ${p} programs.`,
  RETARGETING: (_p, _a, e) => `Brings back site visitors who have not yet registered for the ${e}.`,
  ORGANIC: (_p, a, e) => `Low-cost posts to share the ${e} with ${a} already following the university.`,
  EMAIL: (p, _a, e) => `Invites opted-in ${p} enquirers to the ${e}.`,
};

export function recommend(b: { audience: string; program: string; eventType: string; budget: number }) {
  return (Object.keys(CPR) as Channel[]).map((channel, i) => ({
    channel, cpr: CPR[channel], audience: b.audience, selected: false,
    budget: Math.floor(b.budget * WEIGHTS[b.audience][i] / 100),
    reason: WHY[channel](b.program, b.audience, b.eventType),
  }));
}
