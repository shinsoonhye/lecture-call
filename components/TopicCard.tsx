import Link from "next/link";
import type { Topic } from "@/lib/data/topics";
import { hoursLabel } from "@/lib/labels";

export default function TopicCard({ topic }: { topic: Topic }) {
  return (
    <Link
      href={`/topics/${topic.id}`}
      className="card block transition-colors hover:border-blue-300 hover:bg-blue-50/40"
    >
      <div className="mb-2 flex items-start justify-between gap-3">
        <h3 className="font-semibold text-slate-900">{topic.title}</h3>
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
          {hoursLabel(topic.duration_hours)}
        </span>
      </div>
      {topic.summary && <p className="line-clamp-2 text-sm text-slate-600">{topic.summary}</p>}
      <p className="mt-3 text-sm font-medium text-blue-700">자세히 보기 →</p>
    </Link>
  );
}
