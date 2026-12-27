"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
export function Mark() {
  return (
    <svg
      aria-hidden="true"
      className="mark"
      viewBox="0 0 76 60"
      fill="currentColor"
    >
      <path
        fillRule="evenodd"
        d="M2 3H26C38 3 46 7 46 15.7c0 7.2-7 12.1-16 13.1 6 1 8 4.3 10.7 8.6 5.4 9.5 8.4 14.4 15.3 14.4v1.4c-10.6.5-14.2-2.9-19.9-12C31 32.3 29.6 29.7 23 29.7h-7.6v16.5H22v1.3H2v-1.3h6.3V4.3H2zM15.4 4.3v24h9.5C34 28.3 38 24 38 15.8S33 4.3 24.6 4.3z"
      />
      <path
        fillRule="evenodd"
        d="M22.6 13h20.6c18 0 29 8.2 29 22.4 0 14.7-11.3 22.6-28.4 22.6H22.6v-1.3h6.1V14.3h-6.1zm12.4 1.3v42.4h8.8c13 0 20.8-6.5 20.8-21.3 0-14.3-7.9-21.1-21.4-21.1Z"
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
