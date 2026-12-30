import { useRolled } from '../lib/motion';

/** Just the figure, so only it redraws while it rolls. */
export default function Rolled({ id, value, format }: { id: string; value: number; format: (n: number) => string }) {
  return <>{format(useRolled(value, id))}</>;
}
