"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * cacheComponents 환경에서는 다른 화면으로 이동해도 페이지를 없애지 않고 React <Activity>로 숨겨 두었다가
 * 돌아오면 상태를 그대로 되살린다(Next 문서 "Preserving UI state").
 * 그래서 "보내는 중…" 같은 상태를 남긴 채 이동하면, 다시 들어왔을 때 버튼이 잠긴 채로 보인다.
 *
 * 성공 직후 markReset()을 부르면, 화면이 숨겨질 때(또는 사라질 때) reset()이 한 번 실행된다.
 * 작성 중에 그냥 다른 화면으로 간 경우에는 초안을 그대로 보존한다(markReset을 부르지 않았으므로).
 */
export function useResetOnHide(reset: () => void): () => void {
  const shouldReset = useRef(false);
  const resetRef = useRef(reset);

  useLayoutEffect(() => {
    resetRef.current = reset;
  });

  useLayoutEffect(() => {
    return () => {
      if (shouldReset.current) {
        shouldReset.current = false;
        resetRef.current();
      }
    };
  }, []);

  return () => {
    shouldReset.current = true;
  };
}
