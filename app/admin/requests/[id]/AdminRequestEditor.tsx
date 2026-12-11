"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import MonthCalendar from "@/components/MonthCalendar";
import type { BookedSlot } from "@/lib/data/topics";
import { useResetOnHide } from "@/lib/use-reset-on-hide";
import { ADMIN_NOTE_MAX, charLength, validateAdminUpdate, type AdminFieldErrors } from "@/lib/validate";
import { formatKoreanDate, formatTime } from "@/lib/dates";
import { STATUS_BADGE, STATUS_LABEL, type RequestStatus } from "@/lib/labels";

export type EditableRequest = {
  id: string;
  status: RequestStatus;
  preferred_date: string;
  alt_date: string | null;
  confirmed_date: string | null;
  /** "HH:MM" */
  confirmed_start: string | null;
  confirmed_end: string | null;
  admin_note: string | null;
};

type Props = {
  request: EditableRequest;
  today: string;
  /** 다른 수락 건의 일정(이 요청 자신은 뺀 것) */
  slots: BookedSlot[];
};

// 강사가 고를 수 있는 상태('취소'는 요청자만)
const ADMIN_STATUSES: RequestStatus[] = ["pending", "reviewing", "accepted", "rejected", "completed"];

const STATUS_HINT: Partial<Record<RequestStatus, string>> = {
  pending: "요청자가 아직 수정·취소할 수 있는 상태입니다.",
  reviewing: "검토를 시작하면 요청자는 더 이상 수정·취소할 수 없습니다.",
  accepted: "확정 날짜와 시작·종료 시간이 필요합니다. 다른 강의와 시간이 겹치면 저장되지 않습니다.",
  rejected: "거절 이유를 답변에 적어 주면 요청자에게 보입니다.",
  completed: "수락한 요청만 완료로 바꿀 수 있고, 확정 일정은 그대로 남습니다(달력에서는 빠집니다).",
};

export default function AdminRequestEditor({ request, today, slots }: Props) {
  const router = useRouter();
  const uid = useId();
  const fid = (f: string) => `${uid}-${f}`;
  const errorRef = useRef<HTMLParagraphElement>(null);

  // base = 지금 DB에 저장된 값(저장에 성공하면 응답으로 바꾼다)
  const [base, setBase] = useState(request);
  const [status, setStatus] = useState<RequestStatus>(request.status);
  const [date, setDate] = useState(request.confirmed_date ?? "");
  const [start, setStart] = useState(request.confirmed_start ?? "");
  const [end, setEnd] = useState(request.confirmed_end ?? "");
  const [note, setNote] = useState(request.admin_note ?? "");
  const [fields, setFields] = useState<AdminFieldErrors>({});
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [pending, setPending] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // 삭제 후 목록으로 이동하면 이 화면은 숨겨진 채 남는다(cacheComponents). 숨겨질 때 잠금 상태를 푼다.
  const markReset = useResetOnHide(() => {
    setDeleting(false);
    setPending(false);
  });

  const canceled = base.status === "canceled";
  const needsSchedule = status === "accepted" || status === "completed";
  const noteLength = charLength(note);

  function clearFeedback() {
    setSaved("");
    setError("");
  }

  function changeStatus(next: RequestStatus) {
    setStatus(next);
    setFields({});
    clearFeedback();
  }

  function pickDate(value: string) {
    setDate(value);
    setFields((p) => ({ ...p, confirmed_date: undefined }));
    clearFeedback();
  }

  function showError(message: string, errs: AdminFieldErrors = {}) {
    setError(message);
    setFields(errs);
    requestAnimationFrame(() => errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (pending || deleting) return;
    clearFeedback();

    const body = {
      status: canceled ? "canceled" : status,
      confirmed_date: needsSchedule ? date || null : null,
      confirmed_start: needsSchedule ? start || null : null,
      confirmed_end: needsSchedule ? end || null : null,
      admin_note: note,
    };

    // 1차 검증(안내용). 최종 검증은 API와 DB가 한다.
    const check = validateAdminUpdate(body, today, base);
    if (!check.ok) {
      showError(check.error, check.fields);
      return;
    }

    setPending(true);
    try {
      const res = await fetch(`/api/requests/${base.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(check.value),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const fieldErrs = data.fields && typeof data.fields === "object" ? (data.fields as AdminFieldErrors) : {};
        showError(typeof data.error === "string" ? data.error : "잠시 후 다시 시도해 주세요.", fieldErrs);
        // 409(시간 겹침·상태 충돌)는 다른 일정이 바뀐 것일 수 있어 화면을 새로 불러온다
        if (res.status === 409) router.refresh();
        setPending(false);
        return;
      }
      const next: EditableRequest = {
        ...base,
        status: data.status,
        confirmed_date: data.confirmed_date ?? null,
        confirmed_start: data.confirmed_start ? formatTime(data.confirmed_start) : null,
        confirmed_end: data.confirmed_end ? formatTime(data.confirmed_end) : null,
        admin_note: data.admin_note ?? null,
      };
      setBase(next);
      setStatus(next.status);
      setDate(next.confirmed_date ?? "");
      setStart(next.confirmed_start ?? "");
      setEnd(next.confirmed_end ?? "");
      setNote(next.admin_note ?? "");
      setFields({});
      setSaved("저장했습니다. 요청자 화면에도 바로 반영됩니다.");
      setPending(false);
      router.refresh();
    } catch {
      showError("네트워크 오류가 발생했습니다. 연결을 확인하고 다시 시도해 주세요.");
      setPending(false);
    }
  }

  async function handleDelete() {
    if (pending || deleting) return;
    if (!window.confirm("이 요청을 삭제할까요? 삭제하면 되돌릴 수 없고, 요청자 화면에서도 사라집니다.")) return;
    clearFeedback();
    setDeleting(true);
    try {
      const res = await fetch(`/api/requests/${base.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError(typeof data.error === "string" ? data.error : "잠시 후 다시 시도해 주세요.");
        setDeleting(false);
        return;
      }
      markReset();
      router.push("/admin");
      router.refresh();
    } catch {
      showError("네트워크 오류가 발생했습니다. 연결을 확인하고 다시 시도해 주세요.");
      setDeleting(false);
    }
  }

  const errText = (f: keyof AdminFieldErrors) =>
    fields[f] ? (
      <p id={fid(`${f}-error`)} className="mt-1 text-sm text-red-600">
        {fields[f]}
      </p>
    ) : null;

  return (
    <form onSubmit={handleSave} noValidate className="card space-y-6">
      <h2 className="text-lg font-bold">요청 처리</h2>

      {error && (
        <p ref={errorRef} role="alert" className="alert-error">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {saved}
        </p>
      )}

      {/* 1. 상태 */}
      <fieldset className="space-y-2">
        <legend className="label">상태</legend>
        {canceled ? (
          <p className="alert-info">요청자가 취소한 요청입니다. 상태는 바꿀 수 없고, 답변을 남기거나 삭제할 수 있습니다.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {ADMIN_STATUSES.map((s) => {
                const active = s === status;
                // 완료는 저장된 상태가 수락·완료일 때만
                const locked = s === "completed" && base.status !== "accepted" && base.status !== "completed";
                return (
                  <label
                    key={s}
                    className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${
                      locked
                        ? "cursor-not-allowed border-slate-200 opacity-50"
                        : active
                          ? "cursor-pointer border-blue-600 ring-2 ring-blue-200"
                          : "cursor-pointer border-slate-300 hover:border-blue-400"
                    }`}
                    title={locked ? "수락한 요청만 완료로 바꿀 수 있습니다" : undefined}
                  >
                    <input
                      type="radio"
                      name={fid("status")}
                      value={s}
                      checked={active}
                      disabled={locked}
                      onChange={() => changeStatus(s)}
                      className="size-4"
                    />
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[s]}`}>
                      {STATUS_LABEL[s]}
                    </span>
                  </label>
                );
              })}
            </div>
            {STATUS_HINT[status] && <p className="text-sm text-slate-600">{STATUS_HINT[status]}</p>}
            {errText("status")}
          </>
        )}
      </fieldset>

      {/* 2. 확정 일정 (수락) */}
      {!canceled && status === "accepted" && (
        <section className="space-y-4">
          <div>
            <h3 className="label">확정 날짜</h3>
            <p className="text-sm text-slate-600">
              달력에 시간이 적힌 날은 이미 다른 강의가 있는 날입니다. 시간이 겹치지 않으면 같은 날도 확정할 수 있어요.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-secondary"
              disabled={base.preferred_date < today}
              onClick={() => pickDate(base.preferred_date)}
            >
              희망일로 ({formatKoreanDate(base.preferred_date)})
            </button>
            {base.alt_date && (
              <button
                type="button"
                className="btn-secondary"
                disabled={base.alt_date < today}
                onClick={() => pickDate(base.alt_date!)}
              >
                대체일로 ({formatKoreanDate(base.alt_date)})
              </button>
            )}
          </div>
          <div
            id={fid("confirmed_date")}
            className={`rounded-xl border p-3 ${fields.confirmed_date ? "border-red-400" : "border-slate-200"}`}
          >
            <MonthCalendar
              today={today}
              slots={slots}
              mode="pick1"
              value={{ first: date || undefined }}
              onChange={(v) => pickDate(v.first ?? "")}
            />
          </div>
          {errText("confirmed_date")}

          <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
            <div>
              <label htmlFor={fid("confirmed_start")} className="label">
                시작 시간
              </label>
              <input
                id={fid("confirmed_start")}
                type="time"
                step={600}
                className={`input ${fields.confirmed_start ? "border-red-400" : ""}`}
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  setFields((p) => ({ ...p, confirmed_start: undefined, confirmed_end: undefined }));
                  clearFeedback();
                }}
                aria-describedby={fields.confirmed_start ? fid("confirmed_start-error") : undefined}
              />
              {errText("confirmed_start")}
            </div>
            <div>
              <label htmlFor={fid("confirmed_end")} className="label">
                종료 시간
              </label>
              <input
                id={fid("confirmed_end")}
                type="time"
                step={600}
                className={`input ${fields.confirmed_end ? "border-red-400" : ""}`}
                value={end}
                onChange={(e) => {
                  setEnd(e.target.value);
                  setFields((p) => ({ ...p, confirmed_end: undefined }));
                  clearFeedback();
                }}
                aria-describedby={fields.confirmed_end ? fid("confirmed_end-error") : undefined}
              />
              {errText("confirmed_end")}
            </div>
          </div>
        </section>
      )}

      {/* 완료: 확정 일정을 그대로 둔다 */}
      {!canceled && status === "completed" && (
        <section className="space-y-1">
          <h3 className="label">확정 일정</h3>
          <p className="text-sm text-slate-700">
            {base.confirmed_date ? (
              <>
                {formatKoreanDate(base.confirmed_date, true)}
                {base.confirmed_start && base.confirmed_end && ` ${base.confirmed_start}~${base.confirmed_end}`}
                <span className="block text-xs text-slate-500">
                  일정을 바꾸려면 &lsquo;수락&rsquo;을 선택해 저장해 주세요.
                </span>
              </>
            ) : (
              "확정 일정이 없습니다. 먼저 '수락'으로 확정 일정을 저장해 주세요."
            )}
          </p>
          {errText("confirmed_date")}
          {errText("confirmed_start")}
          {errText("confirmed_end")}
        </section>
      )}

      {!canceled && !needsSchedule && base.confirmed_date && (
        <p className="text-sm text-amber-700">이 상태로 저장하면 확정 일정이 지워지고 달력에서도 빠집니다.</p>
      )}

      {/* 3. 답변 */}
      <div>
        <label htmlFor={fid("admin_note")} className="label">
          답변 <span className="font-normal text-slate-500">(요청자에게 보입니다, 선택)</span>
        </label>
        <textarea
          id={fid("admin_note")}
          rows={5}
          className={`input ${fields.admin_note ? "border-red-400" : ""}`}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setFields((p) => ({ ...p, admin_note: undefined }));
            clearFeedback();
          }}
          aria-describedby={fields.admin_note ? fid("admin_note-error") : fid("admin_note-count")}
        />
        <p
          id={fid("admin_note-count")}
          className={`mt-1 text-right text-xs ${noteLength > ADMIN_NOTE_MAX ? "text-red-600" : "text-slate-500"}`}
        >
          {noteLength}/{ADMIN_NOTE_MAX}자
        </p>
        {errText("admin_note")}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" className="btn-primary sm:flex-1" disabled={pending || deleting}>
          {pending ? "저장하는 중…" : "저장"}
        </button>
        <button type="button" className="btn-danger sm:flex-1" onClick={handleDelete} disabled={pending || deleting}>
          {deleting ? "삭제하는 중…" : "요청 삭제"}
        </button>
      </div>
    </form>
  );
}
