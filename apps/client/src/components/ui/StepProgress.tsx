import type { CSSProperties } from "react";

export interface StepItem {
  label: string;
  state: "done" | "active" | "todo";
}

export function StepProgress({
  steps,
  progressPercent,
}: {
  steps: StepItem[];
  progressPercent?: number;
}) {
  const style = progressPercent !== undefined ? ({ ["--step-progress" as string]: `${progressPercent}%` } as CSSProperties) : undefined;
  return (
    <div className="step-progress" style={style}>
      {steps.map((step, index) => (
        <div key={`${step.label}-${index}`} className={`step ${step.state === "done" ? "done" : step.state === "active" ? "active" : ""}`}>
          <div className="circle">{index + 1}</div>
          <div className="label">{step.label}</div>
        </div>
      ))}
    </div>
  );
}
