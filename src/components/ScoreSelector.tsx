"use client";

interface ScoreSelectorProps {
  label: string;
  description: string;
  value: number;
  onChange: (value: number) => void;
}

const SCORE_LABELS: Record<number, string> = {
  1: "Needs Support",
  2: "Developing",
  3: "Meets Bar",
  4: "Strong",
  5: "Exceptional",
};

export function ScoreSelector({
  label,
  description,
  value,
  onChange,
}: ScoreSelectorProps) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-[#171a1b]">{label}</div>
          <div className="text-xs text-[#524F4C]">{description}</div>
        </div>
        <span className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-semibold text-[#171a1b]">
          {value}/5 · {SCORE_LABELS[value]}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((num) => {
          const isSelected = value === num;
          return (
            <button
              key={num}
              type="button"
              onClick={() => onChange(num)}
              className={`flex flex-col items-center justify-center rounded-xl border py-2.5 text-center transition cursor-pointer ${
                isSelected
                  ? "border-[#171a1b] bg-[#171a1b] text-white shadow-xs"
                  : "border-neutral-200 bg-white text-[#171a1b] hover:border-[#171a1b]/40 hover:bg-neutral-100"
              }`}
            >
              <span className="text-sm font-semibold">{num}</span>
              <span
                className={`mt-0.5 text-[10px] leading-tight hidden sm:block ${
                  isSelected ? "text-white/80" : "text-[#524F4C]"
                }`}
              >
                {SCORE_LABELS[num].split(" ")[0]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
