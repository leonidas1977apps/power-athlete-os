const PATHS = {
  camera: 'M4 8.5A1.5 1.5 0 0 1 5.500 7h2l1.6-2.2h5.800L16.500 7h2A1.500 1.500 0 0 1 20 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500zM12 16a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
  barcode: 'M3 8V5h3M18 5h3v3M21 16v3h-3M6 19H3v-3M7 8v8M10 8v8M13 8v8M17 8v8',
  pen: 'M4 20l1-4.500L15.500 5a2.100 2.100 0 0 1 3 3L8 18.500zM13.500 7l3 3M12 20c2-2 3.500 1.500 5.500 0s2-.500 3-.500',
  plus: 'M12 5v14M5 12h14',
  mood: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.500 14.500a4.500 4.500 0 0 0 7 0M9 9.500v.1M15 9.500v.1',
  face1: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM7.500 9l3-1.200M16.500 9l-3-1.200M9 11v.1M15 11v.1M8 17c2-3 6-3 8 0',
  face2: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 10v.1M15 10v.1M8.500 16.500c2-2 5-2 7 0',
  face3: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 10v.1M15 10v.1M8.500 15.500h7',
  face4: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 10v.1M15 10v.1M8.500 14.500c2 2 5 2 7 0',
  face5: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 10v.1M15 10v.1M7.500 13.500h9a4.500 4.500 0 0 1-9 0z',
  female: 'M12 14a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11zM12 14v7M8.500 17.500h7',
  male: 'M10 20a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11zM14 10.500l6-6M15 4h5v5',
  water: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9.500 14.500a2.500 2.500 0 0 0 2.500 2.500',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  cross: 'M6 6l12 12M18 6L6 18',
  trash: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12',
  food: 'M7 3v7a2 2 0 0 0 2 2v9M11 3v7a2 2 0 0 1-2 2M9 3v6M17 3c-2 1.500-3 4-3 8h3v10',
  weight: 'M5 6h14v14H5zM8.500 10a5 5 0 0 1 7 0l-2 2.500h-3z',
  training: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
  sound: 'M4 9h4l5-4v14l-5-4H4zM16.500 8.500a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12',
  muted: 'M4 9h4l5-4v14l-5-4H4zM17 9.500l5 5M22 9.500l-5 5',
  chevron: 'M6 9l6 6 6-6',
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, className = 'h-6 w-6' }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`flex-none ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
