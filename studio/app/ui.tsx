"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
export function Mark() {
  return (
    <svg
      aria-hidden="true"
      className="mark"
      viewBox="0 0 206 106"
      fill="currentColor"
      fillRule="evenodd"
    >
      <path
        fill="var(--logo-gold)"
        d="M48 20C91 -4 124 5 122 51C117 23 95 14 48 20ZM59 25H88C128 25 128 88 87 88H70L62 78V33Q62 29 59 29ZM77 30V83H84C106 83 106 30 84 30Z"
      />
      <path d="M2 28H34C48 28 57 33 57 45C57 54 51 59 42 61L59 84Q71 98 91 99Q78 108 59 101C48 97 39 79 28 63H24V88Q24 92 32 92V95H2V92Q9 92 9 88V35Q9 31 2 31ZM24 32V58H29Q41 58 41 45Q41 32 29 32Z" />
      <path d="M153 1a4 4 0 0 0-3 7v3l-11 4c-5 2-2 8 0 10l7 16h16l7-16c2-3 5-8 0-10l-12-4V8a4 4 0 0 0-3-7ZM145 45L115 83Q131 75 146 79L151 45ZM155 45L160 82Q181 89 196 86L161 45Z" />
      <path
        fill="var(--logo-gold)"
        d="M143 41H163V45H143ZM152 46L149 80L157 82L154 46ZM107 89Q126 72 164 85Q184 92 203 89Q195 100 163 92Q125 82 107 89Z"
      />
    </svg>
  );
}
export function Dialog({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    node.showModal();
    return () => {
      node.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? "lightbox" : "contactBox"}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogInner">
        <button
          type="button"
          className="circle close"
          aria-label="Close"
          onClick={close}
        >
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
export async function post(path: string, data: unknown) {
  const response = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Radian-Form": "1" },
    body: JSON.stringify(data),
  });
  const result: any = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw new Error(
      result?.error || "Unable to save. Check your connection and try again.",
    );
  return result;
}
