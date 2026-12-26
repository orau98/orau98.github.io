import { useEffect, useRef } from "react";

const isEditableElement = (element) => {
  if (!element) return false;
  if (typeof HTMLElement !== "undefined" && !(element instanceof HTMLElement)) {
    return false;
  }
  const tagName = element.tagName || "";
  return (
    element.isContentEditable ||
    tagName === "INPUT" ||
    tagName === "TEXTAREA" ||
    tagName === "SELECT"
  );
};

/**
 * 「/」と Ctrl/Cmd + K で検索窓へ移るショートカット。
 * 検索窓はヒーローと固定ヘッダーの2つあるので、固定ヘッダーが出ている間はそちらを選ぶ。
 * 返す2つの ref は、それぞれの検索窓の入力欄に渡す。
 */
export default function useSearchFocusShortcut(isStickyHeaderVisible) {
  const heroSearchInputRef = useRef(null);
  const stickySearchInputRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const handleShortcut = (event) => {
      if (event.defaultPrevented || event.isComposing) return;
      const key = String(event.key || "");
      const isSlashShortcut =
        key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey;
      const isCommandShortcut =
        !event.altKey &&
        (event.metaKey || event.ctrlKey) &&
        key.toLowerCase() === "k";
      if (!isSlashShortcut && !isCommandShortcut) return;
      if (isEditableElement(event.target)) return;

      const targetInput = isStickyHeaderVisible
        ? stickySearchInputRef.current || heroSearchInputRef.current
        : heroSearchInputRef.current || stickySearchInputRef.current;
      if (!targetInput) return;

      event.preventDefault();
      targetInput.focus();
      if (typeof targetInput.select === "function") {
        targetInput.select();
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [isStickyHeaderVisible]);

  return { heroSearchInputRef, stickySearchInputRef };
}
