"use client";

import { useState } from "react";
import RequestForm, { type RequestFormValues, type TopicOption } from "@/components/RequestForm";
import type { BookedSlot } from "@/lib/data/topics";
import CancelRequestButton from "./CancelRequestButton";

type Props = {
  requestId: string;
  today: string;
  slots: BookedSlot[];
  topics: TopicOption[];
  initial: RequestFormValues;
};

// 접수(pending) 상태에서만 보이는 수정·취소
export default function PendingActions({ requestId, today, slots, topics, initial }: Props) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <section className="card space-y-4">
        <h2 className="text-lg font-bold">요청 수정</h2>
        <RequestForm
          mode="edit"
          requestId={requestId}
          today={today}
          slots={slots}
          topics={topics}
          initial={initial}
          onDone={() => setEditing(false)}
          onCancelEdit={() => setEditing(false)}
        />
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <button type="button" className="btn-primary sm:flex-1" onClick={() => setEditing(true)}>
        수정하기
      </button>
      <CancelRequestButton requestId={requestId} />
    </div>
  );
}
