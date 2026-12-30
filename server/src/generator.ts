export interface Brief { eventType: string; program: string; title: string; date: string; time: string; audience: string }
/** Add an LLM provider by implementing this interface. */
export interface TextGenerator { generate(type: string, brief: Brief, variant: number): Promise<any> }

const clip = (s: string, n: number) => s.length <= n ? s : s.slice(0, n + 1).replace(/\s+\S*$/, '').slice(0, n);

export const templateGenerator: TextGenerator = {
  async generate(type, b, variant) {
    const cta = ['Register now', 'Save your seat', 'Sign up today'][variant % 3];
    const when = `${b.date} at ${b.time}`;
    const headline = `${b.title} | Connected University`;
    const pitch = `Explore ${b.program} at our ${b.eventType} on ${when}. Built for ${b.audience}.`;
    switch (type) {
      case 'GOOGLE': return { headline: clip(`${b.program} ${b.eventType}`, 30), description: clip(`${cta}: ${b.eventType} on ${b.date} from Connected University.`, 90) };
      case 'META': return { primaryText: pitch, headline, cta };
      case 'LINKEDIN': return { introText: `Considering ${b.program}? ${pitch}`, headline, cta };
      case 'RETARGETING': return { headline: `Still considering ${b.program}?`, description: pitch, cta };
      case 'ORGANIC': return { caption: pitch, hashtags: `#ConnectedUniversity #${b.program.replace(/\s/g, '')}`, cta };
      case 'EMAIL': return { subject: `${cta}: ${b.title}`, body: `Hello,\n\n${pitch}\n\nConnected University Admissions`, cta };
      case 'LANDING': return {
        hero: headline, title: b.title, description: pitch, program: b.program, when,
        benefits: [`Learn what the ${b.program} program covers`, 'Ask the admissions team your questions', 'Understand how to apply'],
        cta, registration: 'Complete the form to register.', footer: 'Connected University · admissions@example.edu',
      };
      default: return { fields: [
        ...['firstName', 'lastName', 'email', 'phone', 'program'].map(name => ({ name, type: name === 'email' ? 'email' : 'text' })),
        { name: 'emailConsent', type: 'checkbox', label: 'I agree to receive emails from Connected University' },
      ] };
    }
  },
};
