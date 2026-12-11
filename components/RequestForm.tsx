"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useResetOnHide } from "@/lib/use-reset-on-hide";
import MonthCalendar, { type CalendarValue } from "@/components/MonthCalendar";
import type { BookedSlot } from "@/lib/data/topics";
import { validateRequestInput, type FieldErrors, type RequestField } from "@/lib/validate";
import { FORMAT_LABEL, type LectureFormat } from "@/lib/labels";

export type TopicOption = { id: string; title: string; duration_hours: number };

export type RequestFormValues = {
  topic_id: string;
  organization: string;
  contact_name: string;
  contact_phone: string;
  audience: string;
  headcount: string;
  format: LectureFormat | "";
  location: string;
  preferred_date: string;
  alt_date: string;
  duration_hours: string;
  budget: string;
  message: string;
};

type Props = {
  mode: "create" | "edit";
  today: string;
  /** 이미 확정된 강의 일정(날짜·시간만). 그날도 선택할 수 있고, 시간만 보여 준다. */
  slots: BookedSlot[];
  topics: TopicOption[];
  initial: RequestFormValues;
  requestId?: string;
  onDone?: () => void;
  onCancelEdit?: () => void;
};

// 화면에 보이는 순서(첫 오류 칸으로 포커스할 때 사용)
const FIELD_ORDER: RequestField[] = [
  "topic_id",
  "preferred_date",
  "alt_date",
  "organization",
  "contact_name",
  "contact_phone",
  "audience",
  "headcount",
  "format",
  "location",
  "duration_hours",
  "budget",
  "message",
];

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {hint && <span className="ml-1 font-normal text-slate-500">{hint}</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default function RequestForm({
  mode,
  today,
  slots,
  topics,
  initial,
  requestId,
  onDone,
  onCancelEdit,
}: Props) {
  const router = useRouter();
  const [v, setV] = useState<RequestFormValues>(initial);
  const [fields, setFields] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  // 숨겨진 화면(Activity)도 DOM에 남으므로 id가 화면마다 달라야 한다(요청서·수정 폼이 동시에 존재할 수 있음)
  const uid = useId();
  const fid = (field: string) => `${uid}-f-${field}`;

  // 보내기에 성공한 뒤 이 화면이 숨겨지면 처음 상태로 되돌린다.
  // (그대로 두면 다시 들어왔을 때 "보내는 중…"으로 잠긴 버튼과 지난 입력값이 되살아난다)
  const markReset = useResetOnHide(() => {
    setV(initial);
    setFields({});
    setError("");
    setPending(false);
  });

  function set<K extends keyof RequestFormValues>(key: K, value: RequestFormValues[K]) {
    setV((prev) => ({ ...prev, [key]: value }));
    setFields((prev) => ({ ...prev, [key]: undefined }));
  }

  function changeTopic(id: string) {
    const topic = topics.find((t) => t.id === id);
    setV((prev) => ({ ...prev, topic_id: id, duration_hours: topic ? String(topic.duration_hours) : prev.duration_hours }));
    setFields((prev) => ({ ...prev, topic_id: undefined }));
  }

  function changeDates(value: CalendarValue) {
    setV((prev) => ({ ...prev, preferred_date: value.first ?? "", alt_date: value.second ?? "" }));
    setFields((prev) => ({ ...prev, preferred_date: undefined, alt_date: undefined }));
  }

  function focusFirstError(errs: FieldErrors) {
    const first = FIELD_ORDER.find((f) => errs[f]);
    if (!first) return;
    const el = document.getElementById(fid(first));
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el && "focus" in el) (el as HTMLElement).focus({ preventScroll: true });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError("");

    // 1차 검증(안내용). 최종 검증은 API와 DB가 한다.
    const check = validateRequestInput(v, today);
    if (!check.ok) {
      setFields(check.fields);
      setError(Object.keys(check.fields).length ? "입력 내용을 확인해 주세요." : check.error);
      focusFirstError(check.fields);
      return;
    }

    setPending(true);
    try {
      const res = await fetch(mode === "create" ? "/api/requests" : `/api/requests/${requestId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(check.value),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "잠시 후 다시 시도해 주세요.");
        if (data.fields && typeof data.fields === "object") {
          setFields(data.fields);
          focusFirstError(data.fields);
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        setPending(false);
        return;
      }
      if (mode === "create") {
        markReset();
        router.push(`/me/requests/${data.id}`);
      } else {
        router.refresh();
        onDone?.();
        setPending(false);
      }
    } catch {
      setError("네트워크 오류가 발생했습니다. 연결을 확인하고 다시 시도해 주세요.");
      setPending(false);
    }
  }

  const describedBy = (f: RequestField) => (fields[f] ? `${fid(f)}-error` : undefined);
  const inputClass = (f: RequestField) => `input ${fields[f] ? "border-red-400 focus:border-red-500 focus:ring-red-200" : ""}`;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      {error && (
        <p role="alert" className="alert-error">
          {error}
        </p>
      )}

      {/* 1. 주제 */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">1. 강의 주제</h2>
        <Field id={fid("topic_id")} label="주제" error={fields.topic_id}>
          <select
            id={fid("topic_id")}
            className={inputClass("topic_id")}
            value={v.topic_id}
            onChange={(e) => changeTopic(e.target.value)}
            aria-describedby={describedBy("topic_id")}
          >
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title} ({t.duration_hours}시간)
              </option>
            ))}
            <option value="">기타·맞춤 주제 (요청 메시지에 적어 주세요)</option>
          </select>
        </Field>
      </section>

      {/* 2. 날짜 */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold">2. 희망 날짜</h2>
          <p className="text-sm text-slate-600">
            첫 번째로 누른 날이 희망일, 두 번째가 대체일(선택)입니다. 같은 날을 다시 누르면 선택이 풀립니다.
            시간이 표시된 날은 이미 다른 강의가 있는 날이지만, 시간이 겹치지 않으면 요청할 수 있어요.
          </p>
        </div>
        <div
          id={fid("preferred_date")}
          tabIndex={-1}
          className={`card outline-none ${fields.preferred_date || fields.alt_date ? "border-red-400" : ""}`}
        >
          <MonthCalendar
            today={today}
            slots={slots}
            mode="pick2"
            value={{ first: v.preferred_date || undefined, second: v.alt_date || undefined }}
            onChange={changeDates}
          />
        </div>
        <div id={fid("alt_date")} tabIndex={-1} className="outline-none">
          {fields.preferred_date && <p className="text-sm text-red-600">{fields.preferred_date}</p>}
          {fields.alt_date && <p className="text-sm text-red-600">{fields.alt_date}</p>}
        </div>
      </section>

      {/* 3. 요청 정보 */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold">3. 요청 정보</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={fid("organization")} label="기관·회사·모임 이름" error={fields.organization}>
            <input
              id={fid("organization")}
              className={inputClass("organization")}
              value={v.organization}
              onChange={(e) => set("organization", e.target.value)}
              maxLength={100}
              autoComplete="organization"
              aria-describedby={describedBy("organization")}
            />
          </Field>
          <Field id={fid("contact_name")} label="담당자 이름" error={fields.contact_name}>
            <input
              id={fid("contact_name")}
              className={inputClass("contact_name")}
              value={v.contact_name}
              onChange={(e) => set("contact_name", e.target.value)}
              maxLength={30}
              autoComplete="name"
              aria-describedby={describedBy("contact_name")}
            />
          </Field>
          <Field id={fid("contact_phone")} label="연락처" hint="(선택)" error={fields.contact_phone}>
            <input
              id={fid("contact_phone")}
              type="tel"
              inputMode="tel"
              className={inputClass("contact_phone")}
              placeholder="010-0000-0000"
              value={v.contact_phone}
              onChange={(e) => set("contact_phone", e.target.value)}
              maxLength={15}
              autoComplete="tel"
              aria-describedby={describedBy("contact_phone")}
            />
          </Field>
          <Field id={fid("audience")} label="대상" hint="(예: 직장인, 교사)" error={fields.audience}>
            <input
              id={fid("audience")}
              className={inputClass("audience")}
              value={v.audience}
              onChange={(e) => set("audience", e.target.value)}
              maxLength={100}
              aria-describedby={describedBy("audience")}
            />
          </Field>
          <Field id={fid("headcount")} label="인원(명)" error={fields.headcount}>
            <input
              id={fid("headcount")}
              type="number"
              inputMode="numeric"
              min={1}
              max={1000}
              className={inputClass("headcount")}
              value={v.headcount}
              onChange={(e) => set("headcount", e.target.value)}
              aria-describedby={describedBy("headcount")}
            />
          </Field>
          <Field id={fid("duration_hours")} label="강의 시간(시간)" error={fields.duration_hours}>
            <input
              id={fid("duration_hours")}
              type="number"
              inputMode="numeric"
              min={1}
              max={40}
              className={inputClass("duration_hours")}
              value={v.duration_hours}
              onChange={(e) => set("duration_hours", e.target.value)}
              aria-describedby={describedBy("duration_hours")}
            />
          </Field>
        </div>

        <fieldset>
          <legend className="label">강의 방식</legend>
          <div id={fid("format")} tabIndex={-1} className="flex flex-wrap gap-2 outline-none" role="radiogroup">
            {(Object.keys(FORMAT_LABEL) as LectureFormat[]).map((f) => (
              <label
                key={f}
                className={`btn cursor-pointer border ${
                  v.format === f ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                <input
                  type="radio"
                  name="format"
                  value={f}
                  checked={v.format === f}
                  onChange={() => set("format", f)}
                  className="sr-only"
                />
                {FORMAT_LABEL[f]}
              </label>
            ))}
          </div>
          {fields.format && <p className="mt-1 text-sm text-red-600">{fields.format}</p>}
        </fieldset>

        <Field
          id={fid("location")}
          label="장소"
          hint={v.format === "online" ? "(온라인은 선택)" : "(오프라인·혼합은 필수)"}
          error={fields.location}
        >
          <input
            id={fid("location")}
            className={inputClass("location")}
            placeholder={v.format === "online" ? "예: Zoom 링크는 확정 후 안내" : "예: ○○구 ○○센터 3층 강의실"}
            value={v.location}
            onChange={(e) => set("location", e.target.value)}
            maxLength={200}
            aria-describedby={describedBy("location")}
          />
        </Field>

        <Field id={fid("budget")} label="예산" hint="(선택)" error={fields.budget}>
          <input
            id={fid("budget")}
            className={inputClass("budget")}
            placeholder="예: 기관 규정에 따름"
            value={v.budget}
            onChange={(e) => set("budget", e.target.value)}
            maxLength={100}
            aria-describedby={describedBy("budget")}
          />
        </Field>

        <Field id={fid("message")} label="요청 메시지" hint="(선택)" error={fields.message}>
          <textarea
            id={fid("message")}
            rows={5}
            className={`${inputClass("message")} py-2`}
            placeholder="원하는 내용, 수강생 수준, 준비물 등을 적어 주세요."
            value={v.message}
            onChange={(e) => set("message", e.target.value)}
            maxLength={2000}
            aria-describedby={describedBy("message")}
          />
          <p className="mt-1 text-right text-xs text-slate-400">{[...v.message].length} / 2000</p>
        </Field>
      </section>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" className="btn-primary sm:flex-1" disabled={pending}>
          {pending ? "보내는 중…" : mode === "create" ? "요청서 보내기" : "수정 내용 저장"}
        </button>
        {mode === "edit" && onCancelEdit && (
          <button type="button" className="btn-secondary sm:flex-1" onClick={onCancelEdit} disabled={pending}>
            수정 그만두기
          </button>
        )}
      </div>
    </form>
  );
}
