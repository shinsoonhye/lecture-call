"use client";

import { useState } from "react";
import { WEEKDAYS, addMonths, formatKoreanDate, monthGrid, parseYMD, weekdayName } from "@/lib/dates";
import type { BookedSlot } from "@/lib/data/topics";

export type CalendarValue = { first?: string; second?: string };

type Props = {
  /** 한국 시간 기준 오늘(YYYY-MM-DD). 서버가 요청 시점에 계산해 넘긴다. */
  today: string;
  /** 이미 확정된 강의 일정(날짜·시간만). 그날 칸에 시간을 보여 준다. 하루에 여러 강의가 가능해 선택은 막지 않는다. */
  slots?: BookedSlot[];
  /** view: 보기만 / pick2: 희망일·대체일(요청서) / pick1: 날짜 하나(강사 확정일) */
  mode?: "view" | "pick2" | "pick1";
  value?: CalendarValue;
  onChange?: (value: CalendarValue) => void;
  /** 이번 달에서 몇 달 뒤까지 넘겨 볼 수 있는지 */
  maxMonthsAhead?: number;
};

const FIRST_LABEL = { pick2: "희망", pick1: "선택" } as const;
// 칸 안에는 2건까지 시간을 보여 주고, 나머지는 "+N"으로 줄인다(전체는 달력 아래 목록에 있음)
const MAX_IN_CELL = 2;

function groupByDate(slots: BookedSlot[]): Map<string, BookedSlot[]> {
  const map = new Map<string, BookedSlot[]>();
  for (const s of slots) {
    const list = map.get(s.date) ?? [];
    list.push(s);
    map.set(s.date, list);
  }
  return map;
}

export default function MonthCalendar({
  today,
  slots = [],
  mode = "view",
  value = {},
  onChange,
  maxMonthsAhead = 12,
}: Props) {
  const start = parseYMD(today);
  const initial = value.first ? parseYMD(value.first) : start;
  const [view, setView] = useState({ year: initial.year, month: initial.month });

  const byDate = groupByDate(slots);
  const minIndex = start.year * 12 + start.month;
  const viewIndex = view.year * 12 + view.month;
  const canPrev = viewIndex > minIndex;
  const canNext = viewIndex < minIndex + maxMonthsAhead;
  const interactive = mode !== "view" && !!onChange;

  const monthPrefix = `${view.year}-${String(view.month).padStart(2, "0")}-`;
  const monthSlots = slots.filter((s) => s.date.startsWith(monthPrefix));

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
          const daySlots = byDate.get(date) ?? [];
          const hasLecture = daySlots.length > 0;
          const isToday = date === today;
          const isFirst = date === value.first;
          const isSecond = date === value.second;
          const disabled = isPast;

          let tag = "";
          if (isFirst && mode !== "view") tag = FIRST_LABEL[mode];
          else if (isSecond) tag = "대체";

          const tone = disabled
            ? "bg-slate-100 text-slate-400"
            : isFirst
              ? "bg-blue-600 text-white"
              : isSecond
                ? "bg-blue-100 text-blue-800 ring-1 ring-blue-400"
                : `${hasLecture ? "bg-amber-50" : "bg-white"} ${
                    weekday === 0 ? "text-red-600" : weekday === 6 ? "text-blue-600" : "text-slate-800"
                  }`;
          const timeTone = isFirst ? "text-blue-50" : disabled ? "text-slate-400" : "text-amber-800";

          const label = [
            `${parseYMD(date).month}월 ${day}일 ${weekdayName(date)}요일`,
            isToday && "오늘",
            isPast && "지난 날짜",
            hasLecture && `강의 ${daySlots.map((s) => `${s.start}~${s.end}`).join(", ")}`,
            isFirst && mode === "pick2" && "희망일로 선택됨",
            isFirst && mode === "pick1" && "선택됨",
            isSecond && "대체일로 선택됨",
          ]
            .filter(Boolean)
            .join(", ");

          const className = `flex min-h-11 flex-col items-center justify-start rounded-lg border px-0.5 py-1 text-sm leading-tight ${tone} ${
            isToday ? "border-blue-500 border-2 font-bold" : "border-slate-200"
          } ${interactive && !disabled ? "hover:border-blue-400" : ""}`;

          const content = (
            <>
              <span>{day}</span>
              {daySlots.slice(0, MAX_IN_CELL).map((s) => (
                <span
                  key={`${s.start}-${s.end}`}
                  className={`mt-0.5 block text-[9px] font-medium tabular-nums sm:text-[10px] ${timeTone}`}
                  aria-hidden="true"
                >
                  {/* 좁은 화면은 두 줄(10:00 / ~13:00), sm 이상은 한 줄 */}
                  <span className="block sm:inline">{s.start}</span>
                  <span className="block sm:inline">~{s.end}</span>
                </span>
              ))}
              {daySlots.length > MAX_IN_CELL && (
                <span className={`text-[9px] font-semibold ${timeTone}`} aria-hidden="true">
                  +{daySlots.length - MAX_IN_CELL}
                </span>
              )}
              {tag && (
                <span className="text-[10px] font-semibold" aria-hidden="true">
                  {tag}
                </span>
              )}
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
          <span className="inline-block size-3 rounded bg-slate-200" /> 지난 날짜
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block size-3 rounded border border-amber-200 bg-amber-50" /> 강의 있음(시간 표시)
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

      {/* 칸 안의 시간은 작고 줄여 보이므로 글자로도 보여 준다(날짜·시간만, 기관명 등은 없음) */}
      <div className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-sm">
        <p className="font-semibold text-slate-700">{view.month}월 강의 일정</p>
        {monthSlots.length === 0 ? (
          <p className="text-slate-500">이 달에는 확정된 강의가 없습니다.</p>
        ) : (
          <ul className="mt-1 space-y-0.5 text-slate-700">
            {monthSlots.map((s) => (
              <li key={`${s.date}-${s.start}-${s.end}`} className="tabular-nums">
                {formatKoreanDate(s.date)} {s.start}~{s.end}
              </li>
            ))}
          </ul>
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
