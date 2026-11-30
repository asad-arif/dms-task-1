const STORAGE_KEY = "planogram-tour-v1";

export const TOUR = [
  {
    place: "list",
    title: "Start with a visit",
    body: "Open visits are at the top. To review hides finished ones. Manual is the visit with no machine within 30 m.",
  },
  {
    place: "grid",
    title: "Read the machine",
    body: "Each cell is one slot. Blue, amber, violet, and rose need a look. Click a cell, or use Next slot to review.",
  },
  {
    place: "panel",
    title: "Make the call",
    body: "Confirm the read, pick another product, or mark it unknown. That stays in this browser. Export still uses the original photo.",
  },
] as const;

export type TourPlace = (typeof TOUR)[number]["place"];

export interface TourTipProps {
  title: string;
  body: string;
  index: number;
  total: number;
  onNext: () => void;
  onSkip: () => void;
}

export function tourDone(): boolean {
  return localStorage.getItem(STORAGE_KEY) === "done";
}

export function finishTour(): void {
  localStorage.setItem(STORAGE_KEY, "done");
}

export function TourTip({
  title,
  body,
  index,
  total,
  onNext,
  onSkip,
}: TourTipProps) {
  const last = index === total - 1;
  return (
    <div className="tip" role="status">
      <p className="eyebrow">
        Guide {index + 1} of {total}
      </p>
      <strong>{title}</strong>
      <p>{body}</p>
      <div className="actions">
        <button type="button" className="ghost" onClick={onSkip}>
          Skip
        </button>
        <button type="button" onClick={onNext}>
          {last ? "Done" : "Next"}
        </button>
      </div>
    </div>
  );
}
