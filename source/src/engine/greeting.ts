// The title on Today, going by the time on the phone.

/** Morning from midnight, afternoon from midday, evening from 6pm. */
export const partOfDay = (hour: number) => (hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening');

export function greeting(hour: number, name?: string) {
  const first = name?.trim();
  return first ? `${partOfDay(hour)}, ${first}` : `Good ${partOfDay(hour).toLowerCase()}`;
}
