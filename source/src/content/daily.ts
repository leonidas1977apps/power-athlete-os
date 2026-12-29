// Our own lines and coaching tips, one pair a day. No borrowed quotations, and nothing that urges eating less.
export const QUOTES = [
  'Small steps, taken often, travel a long way.',
  'You do not need a perfect day. You need another one.',
  'Strong is built quietly, on ordinary mornings.',
  'Rest is part of the plan, not a break from it.',
  'Be the kind of coach to yourself that you would be to a friend.',
  'The best session is the one you can recover from.',
  'Progress is allowed to be slow. It only has to be yours.',
  'Show up as you are. Adjust from there.',
  'Consistency beats intensity on most days of the year.',
  'One meal, one walk, one early night. That is how it starts.',
  'A wobble is information, not failure.',
  'Listen early to a niggle and it rarely has to shout.',
  'What you repeat matters more than what you do once.',
  'Today counts, even if it is a small one.',
];

export const TIPS = [
  'Put a source of protein in each meal, so you are not chasing it all evening.',
  'Weigh yourself at the same time and in the same way, then watch the weekly line rather than the daily number.',
  'Warm up the joint that complains most for two extra minutes.',
  'Keep a water bottle in sight. Thirst often arrives late.',
  'Log food as you eat it. Memory at bedtime is generous.',
  'Aim to finish lifting sets with one or two good reps still in you.',
  'A ten-minute walk after a meal is an easy win for digestion and blood sugar.',
  'Set a wind-down alarm, not just a wake-up one.',
  'Add one extra vegetable or fruit today. Fibre helps you feel full.',
  'Short on time? Twenty focused minutes is a real session.',
  'Plan tomorrow\'s first meal tonight, and the morning gets easier.',
  'Check the label on sauces and drinks: that is where sugar and salt often hide.',
  'Sharp or worsening pain is a stop sign. Get it looked at.',
  'Note how you slept. It explains more good and bad days than you would think.',
  'A meal out is part of life. Enjoy it, log roughly and carry on as normal.',
];

/** The same pair all day, and a new one tomorrow. */
export function daily(date: string) {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  return { quote: QUOTES[day % QUOTES.length], tip: TIPS[day % TIPS.length] };
}
