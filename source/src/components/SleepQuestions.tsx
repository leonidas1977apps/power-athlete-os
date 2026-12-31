import { BACK, LATENCY, WAKES, type SleepHabits } from '../engine/sleepHabits';
import { Segmented } from './ui';

/** Three optional questions about falling asleep and staying there. */
export default function SleepQuestions({ value = {}, onChange }: { value?: SleepHabits; onChange: (v: SleepHabits) => void }) {
  return (
    <>
      <p className="text-xs font-semibold text-muted">How long does it usually take you to fall asleep?</p>
      <Segmented label="Time to fall asleep" options={LATENCY} value={value.latency} onChange={(latency) => onChange({ ...value, latency })} />
      <p className="text-xs font-semibold text-muted">How often do you get up for the toilet in a night?</p>
      <Segmented label="Toilet trips a night" options={WAKES} value={value.wakes} onChange={(wakes) => onChange({ ...value, wakes, back: wakes ? value.back : undefined })} />
      {!!value.wakes && (
        <>
          <p className="text-xs font-semibold text-muted">Do you get back to sleep afterwards?</p>
          <Segmented label="Getting back to sleep" options={BACK} value={value.back} onChange={(back) => onChange({ ...value, back })} />
        </>
      )}
    </>
  );
}
