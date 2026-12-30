// What a new password must have. Sign-in does not check these, so older passwords keep working.
export const RULES: [label: string, met: (p: string) => boolean][] = [
  ['At least 6 characters', (p) => p.length >= 6],
  ['At least 1 capital letter', (p) => /\p{Lu}/u.test(p)],
  ['At least 1 number', (p) => /\d/.test(p)],
];
export const strongEnough = (p: string) => RULES.every(([, met]) => met(p));
