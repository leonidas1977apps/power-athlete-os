// A starter list for auto-complete. The full open library can be added from the workout tracker.
export interface Suggestion { name: string; kind: 'strength' | 'cardio' }

const strength = `Back squat|Front squat|Goblet squat|Hack squat|Leg press|Leg extension|Seated hamstring curl|Lying leg curl|Romanian deadlift|Deadlift|Trap bar deadlift|Hip thrust|Glute bridge|Walking lunge|Reverse lunge|Bulgarian split squat|Step-up|Standing calf raise|Seated calf raise|Adductor machine|Abductor machine|Bench press|Incline bench press|Dumbbell bench press|Incline dumbbell press|Machine chest press|Press-up|Dip|Cable fly|Pec deck|Overhead press|Seated dumbbell shoulder press|Machine shoulder press|Lateral raise|Cable lateral raise|Rear delt fly|Face pull|Band pull-apart|Cable external rotation|Pull-up|Chin-up|Assisted pull-up|Lat pulldown|Seated cable row|Chest-supported row|Bent-over row|One-arm dumbbell row|Shrug|Barbell curl|Dumbbell curl|Hammer curl|Preacher curl|Triceps pushdown|Overhead triceps extension|Skull crusher|Plank|Side plank|Dead bug|Pallof press|Cable crunch|Hanging knee raise|Back extension|Farmer's carry|Kettlebell swing|Cable pull-through`;

const cardio = `Running|Treadmill run|Incline walk|Walking|Outdoor cycling|Exercise bike|Spin class|Resistance bike|Rowing machine|Elliptical|Stair climber|Ski erg|Assault bike|Swimming|Sled push|Skipping|Hiking|Padel|Tennis|Football|HIIT class|Yoga|Pilates`;

export const EXERCISES: Suggestion[] = [
  ...strength.split('|').map((name) => ({ name, kind: 'strength' as const })),
  ...cardio.split('|').map((name) => ({ name, kind: 'cardio' as const })),
];
