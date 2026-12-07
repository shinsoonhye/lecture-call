"use client";

import { useState } from "react";
import { WEEKDAYS, addMonths, formatKoreanDate, monthGrid, parseYMD, weekdayName } from "@/lib/dates";

export type CalendarValue = { first?: string; second?: string };

type Props = {
  /** 한국 시간 기준 오늘(YYYY-MM-DD). 서버가 요청 시점에 계산해 넘긴다. */
  today: string;
  /** 이미 확정된 날짜. 회색 + "마감", 선택 불가 */
  bookedDates: string[];
  /** view: 보기만 / pick2: 희망일·대체일(요청서) / pick1: 날짜 하나(강사 확정일) */
  mode?: "view" | "pick2" | "pick1";
  value?: CalendarValue;
  onChange?: (value: CalendarValue) => void;
  /** 이번 달에서 몇 달 뒤까지 넘겨 볼 수 있는지 */
  maxMonthsAhead?: number;
};

const FIRST_LABEL = { pick2: "희망", pick1: "선택" } as const;

export default function MonthCalendar({
  today,
  bookedDates,
  mode = "view",
  value = {},
  onChange,
  maxMonthsAhead = 12,
}: Props) {
  const start = parseYMD(today);
  const initial = value.first ? parseYMD(value.first) : start;
  const [view, setView] = useState({ year: initial.year, month: initial.month });

  const booked = new Set(bookedDates);
  const minIndex = start.year * 12 + start.month;
  const viewIndex = view.year * 12 + view.month;
  const canPrev = viewIndex > minIndex;
  const canNext = viewIndex < minIndex + maxMonthsAhead;
  const interactive = mode !== "view" && !!onChange;

  function move(n: number) {
    setView((v) => addMonths(v.year, v.month, n));
  }

  function pick(date: string) {
    if (!onChange) return;
    const { first, second } = value;
    if (mode === "pick1") {
      onChange(first === date ? {} : { first: date });
      return;
    }
    // pick2: 첫 클릭 = 희망일, 두 번째 = 대체일, 같은 날을 다시 누르면 해제
    if (date === first) onChange(second ? { first: second } : {});
    else if (date === second) onChange({ first });
    else if (!first) onChange({ first: date, second });
    else onChange({ first, second: date });
  }

  const cells = monthGrid(view.year, view.month);

  return (
    <div className="w-full">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => move(-1)}
          disabled={!canPrev}
          className="btn-secondary px-3"
          aria-label="이전 달"
        >
          ‹
        </button>
        <p className="text-base font-semibold" aria-live="polite">
          {view.year}년 {view.month}월
        </p>
        <button
          type="button"
          onClick={() => move(1)}
          disabled={!canNext}
          className="btn-secondary px-3"
          aria-label="다음 달"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium">
        {WEEKDAYS.map((w, i) => (
          <div
            key={w}
            className={`py-1 ${i === 0 ? "text-red-500" : i === 6 ? "text-blue-500" : "text-slate-500"}`}
          >
            {w}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((date, i) => {
          if (!date) return <div key={`empty-${i}`} className="min-h-11" aria-hidden="true" />;

          const { day } = parseYMD(date);
          const weekday = i % 7;
          const isPast = date < today;
          const isBooked = booked.has(date);
          const isToday = date === today;
          const isFirst = date === value.first;
          const isSecond = date === value.second;
          const disabled = isPast || isBooked;

          let tag = "";
          if (isBooked) tag = "마감";
          else if (isFirst && mode !== "view") tag = FIRST_LABEL[mode];
          else if (isSecond) tag = "대체";

          const tone = disabled
            ? "bg-slate-100 text-slate-400"
            : isFirst
              ? "bg-blue-600 text-white"
              : isSecond
                ? "bg-blue-100 text-blue-800 ring-1 ring-blue-400"
                : `bg-white ${weekday === 0 ? "text-red-600" : weekday === 6 ? "text-blue-600" : "text-slate-800"}`;

          const label = [
            `${parseYMD(date).month}월 ${day}일 ${weekdayName(date)}요일`,
            isToday && "오늘",
            isBooked && "마감",
            !isBooked && isPast && "지난 날짜",
            isFirst && mode === "pick2" && "희망일로 선택됨",
            isFirst && mode === "pick1" && "선택됨",
            isSecond && "대체일로 선택됨",
          ]
            .filter(Boolean)
            .join(", ");

          const className = `flex min-h-11 flex-col items-center justify-center rounded-lg border text-sm leading-tight ${tone} ${
            isToday ? "border-blue-500 border-2 font-bold" : "border-slate-200"
          } ${interactive && !disabled ? "hover:border-blue-400" : ""}`;

          const content = (
            <>
              <span>{day}</span>
              {tag && <span className="text-[10px] font-semibold">{tag}</span>}
            </>
          );

          return interactive ? (
            <button
              key={date}
              type="button"
              disabled={disabled}
              onClick={() => pick(date)}
              aria-label={label}
              aria-pressed={isFirst || isSecond}
              className={`${className} disabled:cursor-not-allowed`}
            >
              {content}
            </button>
          ) : (
            <div key={date} aria-label={label} role="img" className={className}>
              {content}
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        <span className="flex items-center gap-1">
          <span className="inline-block size-3 rounded border-2 border-blue-500" /> 오늘
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block size-3 rounded bg-slate-200" /> 마감·지난 날짜
        </span>
        {mode === "pick2" && (
          <>
            <span className="flex items-center gap-1">
              <span className="inline-block size-3 rounded bg-blue-600" /> 희망일
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block size-3 rounded bg-blue-100 ring-1 ring-blue-400" /> 대체일
            </span>
          </>
        )}
      </div>

      {mode === "pick2" && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700" aria-live="polite">
          희망일: <strong>{value.first ? formatKoreanDate(value.first) : "선택 안 함"}</strong>
          {" · "}
          대체일: <strong>{value.second ? formatKoreanDate(value.second) : "선택 안 함(선택)"}</strong>
        </p>
      )}
      {mode === "pick1" && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700" aria-live="polite">
          선택한 날짜: <strong>{value.first ? formatKoreanDate(value.first, true) : "선택 안 함"}</strong>
        </p>
      )}
    </div>
  );
}
