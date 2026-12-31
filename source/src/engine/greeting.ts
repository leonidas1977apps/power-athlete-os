// The title on Today, going by the time on the phone.

/** Morning from 5am, afternoon from midday, evening from 6pm and on through the small hours. */
export const partOfDay = (hour: number) => (hour >= 5 && hour < 12 ? 'Morning' : hour >= 12 && hour < 18 ? 'Afternoon' : 'Evening');

export function greeting(hour: number, name?: string) {
  const first = name?.trim();
  return first ? `${partOfDay(hour)}, ${first}` : `Good ${partOfDay(hour).toLowerCase()}`;
}
