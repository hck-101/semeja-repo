import type { Metadata } from "next";
import { TimerPreview } from "./_study/timer-preview";

export const metadata: Metadata = { title: "Timer" };

export default function TimerPage() {
  return <TimerPreview />;
}
