// PostToolUse 훅: Claude가 파일을 저장(Edit/Write)할 때마다 실행된다.
// 1) 비밀키가 코드에 들어갔는지 검사 → 발견하면 exit 2로 Claude에게 알려 고치게 한다
// 2) 어떤 파일을 언제 고쳤는지 .claude/logs/edits.log에 한 줄 기록한다 (AI 활용 기록 근거)
import { readFileSync, appendFileSync, mkdirSync, existsSync } from "node:fs";
import { join, relative, basename } from "node:path";

let input = "";
for await (const chunk of process.stdin) input += chunk;

let data;
try { data = JSON.parse(input); } catch { process.exit(0); }

const projectDir = process.env.CLAUDE_PROJECT_DIR || data.cwd || process.cwd();
const filePath = data?.tool_input?.file_path;
if (!filePath || !existsSync(filePath)) process.exit(0);

const rel = relative(projectDir, filePath).replaceAll("\\", "/");
const name = basename(filePath);

// 기록
try {
  const logDir = join(projectDir, ".claude", "logs");
  mkdirSync(logDir, { recursive: true });
  const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" });
  appendFileSync(join(logDir, "edits.log"), `${stamp}\t${data.tool_name}\t${rel}\n`);
} catch { /* 기록 실패는 작업을 막지 않는다 */ }

// .env 파일과 이 훅 자신은 검사하지 않는다
if (name.startsWith(".env") || rel.startsWith(".claude/hooks/")) process.exit(0);

const text = readFileSync(filePath, "utf8");
const rules = [
  [/sb_secret_[A-Za-z0-9_-]{10,}/, "Supabase secret 키(sb_secret_)"],
  [/eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/, "JWT 형태의 키(anon/service_role 키 원문)"],
  [/SUPABASE_SERVICE_ROLE_KEY/, "service_role 키 사용 (이 프로젝트 규칙상 금지)"],
  [/https:\/\/[a-z0-9]{15,}\.supabase\.co/, "Supabase 프로젝트 URL 하드코딩 (환경변수로 옮길 것)"],
  [/(password|passwd|secret)\s*[:=]\s*["'][^"']{6,}["']/i, "비밀번호/비밀값 하드코딩"],
];

const found = rules.filter(([re]) => re.test(text)).map(([, label]) => label);
if (found.length) {
  console.error(
    `[check-secrets] ${rel} 에서 노출 위험 발견: ${found.join(", ")}.\n` +
    `값을 코드에서 지우고 process.env.NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 같은 환경변수로 바꿔 주세요. (CLAUDE.md 규칙 1)`
  );
  process.exit(2);
}
process.exit(0);
