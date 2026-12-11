"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Topic } from "@/lib/data/topics";
import { validateTopicInput, type TopicFieldErrors, type TopicInput } from "@/lib/validate";
import { hoursLabel } from "@/lib/labels";

type FormValues = { title: string; summary: string; duration_hours: string; sort_order: string };

const EMPTY: FormValues = { title: "", summary: "", duration_hours: "2", sort_order: "0" };

function toValues(t: Topic): FormValues {
  return {
    title: t.title,
    summary: t.summary,
    duration_hours: String(t.duration_hours),
    sort_order: String(t.sort_order),
  };
}

async function send(url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true as const, data };
    return {
      ok: false as const,
      error: typeof data.error === "string" ? data.error : "잠시 후 다시 시도해 주세요.",
      fields: (data.fields && typeof data.fields === "object" ? data.fields : {}) as TopicFieldErrors,
    };
  } catch {
    return { ok: false as const, error: "네트워크 오류가 발생했습니다. 연결을 확인하고 다시 시도해 주세요.", fields: {} };
  }
}

// 등록·수정이 같이 쓰는 주제 폼
// partial: 수정은 폼에 있는 4칸만 보낸다(is_active를 빼야 숨긴 주제가 수정 저장으로 다시 공개되지 않음)
function TopicForm({
  initial,
  partial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: FormValues;
  partial: boolean;
  submitLabel: string;
  onSubmit: (
    value: Partial<TopicInput>,
  ) => Promise<{ ok: true } | { ok: false; error: string; fields: TopicFieldErrors }>;
  onCancel?: () => void;
}) {
  const uid = useId();
  const fid = (f: string) => `${uid}-${f}`;
  const [v, setV] = useState(initial);
  const [fields, setFields] = useState<TopicFieldErrors>({});
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function set<K extends keyof FormValues>(key: K, value: string) {
    setV((p) => ({ ...p, [key]: value }));
    setFields((p) => ({ ...p, [key]: undefined }));
    setError("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const check = validateTopicInput(v, { partial });
    if (!check.ok) {
      setFields(check.fields);
      setError(check.error);
      return;
    }
    setPending(true);
    const result = await onSubmit(check.value);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      setFields(result.fields);
      return;
    }
    setV(initial);
    setFields({});
  }

  const cls = (f: keyof TopicFieldErrors) => `input ${fields[f] ? "border-red-400" : ""}`;
  const err = (f: keyof TopicFieldErrors) =>
    fields[f] ? (
      <p id={fid(`${f}-error`)} className="mt-1 text-sm text-red-600">
        {fields[f]}
      </p>
    ) : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}
      <div>
        <label htmlFor={fid("title")} className="label">
          제목
        </label>
        <input
          id={fid("title")}
          className={cls("title")}
          value={v.title}
          maxLength={100}
          onChange={(e) => set("title", e.target.value)}
          aria-describedby={fields.title ? fid("title-error") : undefined}
        />
        {err("title")}
      </div>
      <div>
        <label htmlFor={fid("summary")} className="label">
          설명 <span className="font-normal text-slate-500">(선택, 2000자 이하)</span>
        </label>
        <textarea
          id={fid("summary")}
          rows={3}
          className={cls("summary")}
          value={v.summary}
          onChange={(e) => set("summary", e.target.value)}
          aria-describedby={fields.summary ? fid("summary-error") : undefined}
        />
        {err("summary")}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
        <div>
          <label htmlFor={fid("duration_hours")} className="label">
            강의 시간(시간)
          </label>
          <input
            id={fid("duration_hours")}
            type="number"
            inputMode="numeric"
            min={1}
            max={40}
            className={cls("duration_hours")}
            value={v.duration_hours}
            onChange={(e) => set("duration_hours", e.target.value)}
            aria-describedby={fields.duration_hours ? fid("duration_hours-error") : undefined}
          />
          {err("duration_hours")}
        </div>
        <div>
          <label htmlFor={fid("sort_order")} className="label">
            정렬 순서
          </label>
          <input
            id={fid("sort_order")}
            type="number"
            inputMode="numeric"
            className={cls("sort_order")}
            value={v.sort_order}
            onChange={(e) => set("sort_order", e.target.value)}
            aria-describedby={fields.sort_order ? fid("sort_order-error") : fid("sort_order-hint")}
          />
          <p id={fid("sort_order-hint")} className="mt-1 text-xs text-slate-500">
            작을수록 앞에 보입니다.
          </p>
          {err("sort_order")}
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" className="btn-primary sm:flex-1" disabled={pending}>
          {pending ? "저장하는 중…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-secondary sm:flex-1" onClick={onCancel} disabled={pending}>
            수정 취소
          </button>
        )}
      </div>
    </form>
  );
}

function TopicRow({ topic }: { topic: Topic }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<"" | "toggle" | "delete">("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function toggleActive() {
    if (busy) return;
    setBusy("toggle");
    setError("");
    setNotice("");
    const result = await send(`/api/topics/${topic.id}`, "PATCH", { is_active: !topic.is_active });
    setBusy("");
    if (!result.ok) return setError(result.error);
    setNotice(topic.is_active ? "숨겼습니다. 첫 화면과 요청서에 보이지 않습니다." : "다시 공개했습니다.");
    router.refresh();
  }

  async function remove() {
    if (busy) return;
    if (!window.confirm(`'${topic.title}' 주제를 삭제할까요? 삭제하면 되돌릴 수 없습니다.`)) return;
    setBusy("delete");
    setError("");
    setNotice("");
    const result = await send(`/api/topics/${topic.id}`, "DELETE");
    setBusy("");
    if (!result.ok) return setError(result.error);
    router.refresh();
  }

  if (editing) {
    return (
      <li className="card space-y-3">
        <h3 className="font-bold">주제 수정</h3>
        <TopicForm
          initial={toValues(topic)}
          partial
          submitLabel="수정 저장"
          onCancel={() => setEditing(false)}
          onSubmit={async (value) => {
            const result = await send(`/api/topics/${topic.id}`, "PATCH", value);
            if (!result.ok) return result;
            setEditing(false);
            setNotice("수정했습니다.");
            router.refresh();
            return { ok: true };
          }}
        />
      </li>
    );
  }

  return (
    <li className={`card space-y-2 ${topic.is_active ? "" : "bg-slate-50"}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className={`font-semibold ${topic.is_active ? "text-slate-900" : "text-slate-500"}`}>{topic.title}</h3>
        <div className="flex shrink-0 gap-1">
          {!topic.is_active && (
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-600">숨김</span>
          )}
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
            {hoursLabel(topic.duration_hours)}
          </span>
        </div>
      </div>
      {topic.summary && <p className="line-clamp-2 text-sm text-slate-600">{topic.summary}</p>}
      <p className="text-xs text-slate-500">정렬 순서 {topic.sort_order}</p>

      {notice && (
        <p role="status" className="text-sm text-green-700">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" className="btn-secondary" onClick={() => setEditing(true)} disabled={!!busy}>
          수정
        </button>
        <button type="button" className="btn-secondary" onClick={toggleActive} disabled={!!busy}>
          {busy === "toggle" ? "바꾸는 중…" : topic.is_active ? "숨김" : "공개"}
        </button>
        <button type="button" className="btn-danger" onClick={remove} disabled={!!busy}>
          {busy === "delete" ? "삭제하는 중…" : "삭제"}
        </button>
      </div>
    </li>
  );
}

export default function TopicManager({ topics }: { topics: Topic[] }) {
  const router = useRouter();
  const [created, setCreated] = useState("");

  return (
    <div className="space-y-6">
      <section className="card space-y-3">
        <h2 className="text-lg font-bold">새 주제 등록</h2>
        {created && (
          <p role="status" className="text-sm text-green-700">
            {created}
          </p>
        )}
        <TopicForm
          initial={EMPTY}
          partial={false}
          submitLabel="주제 등록"
          onSubmit={async (value) => {
            setCreated("");
            const result = await send("/api/topics", "POST", value);
            if (!result.ok) return result;
            setCreated("등록했습니다. 첫 화면에 바로 보입니다.");
            router.refresh();
            return { ok: true };
          }}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">등록된 주제 ({topics.length})</h2>
        {topics.length === 0 ? (
          <p className="card text-center text-sm text-slate-500">아직 등록된 주제가 없습니다. 위에서 첫 주제를 등록해 보세요.</p>
        ) : (
          <ul className="space-y-3">
            {topics.map((t) => (
              <TopicRow key={t.id} topic={t} />
            ))}
          </ul>
        )}
        <p className="text-sm text-slate-500">
          이미 요청이 들어온 주제는 삭제할 수 없습니다. 더 받지 않을 주제는 &lsquo;숨김&rsquo;을 사용해 주세요.
        </p>
      </section>
    </div>
  );
}
