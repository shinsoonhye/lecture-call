"use client";

type Props = {
  /** 첫 번째 선택 상자(시)의 id. 분은 `${id}-minute` */
  id: string;
  /** "시작 시간"처럼 화면에 보이는 이름 */
  label: string;
  /** "HH:MM". 안 골랐으면 "", 분만 골랐으면 ":MM"(저장할 때 검증에서 걸린다) */
  value: string;
  /** 지금 DB에 저장된 "HH:MM". 10분 단위가 아니어도 그 분을 고를 수 있게 한다 */
  savedValue: string | null;
  onChange: (value: string) => void;
  /** 오류 문구의 id. 있으면 오류 표시 */
  errorId?: string;
};

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0"));
const MINUTES = ["00", "10", "20", "30", "40", "50"];

// <input type="time">은 브라우저 설정에 따라 오전/오후로 보여서, 항상 24시간제로 보이는 선택 상자를 쓴다.
export default function TimeSelect({ id, label, value, savedValue, onChange, errorId }: Props) {
  const [hour = "", minute = ""] = value.split(":");
  const savedMinute = savedValue?.split(":")[1];
  const minutes = savedMinute && !MINUTES.includes(savedMinute) ? [...MINUTES, savedMinute].sort() : MINUTES;
  const className = `input ${errorId ? "border-red-400" : ""}`;

  return (
    <div role="group" aria-labelledby={`${id}-label`}>
      <label id={`${id}-label`} htmlFor={id} className="label">
        {label}
      </label>
      <div className="flex gap-2">
        <select
          id={id}
          aria-label={`${label} 시`}
          aria-describedby={errorId}
          className={className}
          value={hour}
          // 시를 먼저 고르면 분은 00으로 채운다. "시"로 되돌리면 시간 전체를 비운다.
          onChange={(e) => onChange(e.target.value ? `${e.target.value}:${minute || "00"}` : "")}
        >
          <option value="">시</option>
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}시
            </option>
          ))}
        </select>
        <select
          id={`${id}-minute`}
          aria-label={`${label} 분`}
          aria-describedby={errorId}
          className={className}
          value={minute}
          onChange={(e) => onChange(`${hour}:${e.target.value}`)}
        >
          {!minute && <option value="">분</option>}
          {minutes.map((m) => (
            <option key={m} value={m}>
              {m}분
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
