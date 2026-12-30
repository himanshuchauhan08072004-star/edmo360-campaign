export const CPR = { META: 10, LINKEDIN: 20, GOOGLE: 8, RETARGETING: 5, ORGANIC: 2, EMAIL: 3 } as const;
export type Channel = keyof typeof CPR;
export const estimate = (budget: number, cpr: number) => Math.floor(budget / cpr);

const PROMISES = [
  /\bguarantee[ds]?\b/i,
  /\bassured\b/i,
  /\b100\s*%\s*(admission|placement|job|scholarship|success|acceptance)/i,
  /\byou(['’]ll| will)\s+(\w+\s+)?(get|be|land|receive|secure|earn|win)\b.{0,30}\b(admi\w+|accepted|job|hired|scholarship|promot\w+|salary)/i,
];
const strings = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];

export function validateAsset(type: string, content: any): string[] {
  const errors: string[] = [];
  if (!content || strings(content).some(s => !s.trim())) errors.push('Content has empty fields');
  if (type === 'GOOGLE') {
    if ((content?.headline?.length ?? 0) > 30) errors.push('Google headline exceeds 30 characters');
    if ((content?.description?.length ?? 0) > 90) errors.push('Google description exceeds 90 characters');
  }
  if (PROMISES.some(p => strings(content).some(s => p.test(s)))) errors.push('Text promises admission or outcomes');
  if (type === 'FORM' && !content?.fields?.some((f: any) => f.name === 'emailConsent' && f.type === 'checkbox'))
    errors.push('Form needs an email consent checkbox');
  return errors;
}

export function launchBlockers(channels: string[], assets: { type: string; status: string; content: any }[]) {
  if (!channels.length) return ['No channels selected'];
  return [...channels, 'LANDING', 'FORM'].flatMap(type => {
    const a = assets.find(x => x.type === type);
    if (!a) return [`${type}: missing`];
    if (a.status !== 'APPROVED') return [`${type}: not approved`];
    return validateAsset(type, a.content).map(e => `${type}: ${e}`);
  });
}
