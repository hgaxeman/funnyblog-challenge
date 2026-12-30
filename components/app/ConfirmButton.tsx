"use client";

import type { ReactNode } from "react";

export function ConfirmButton({
  children,
  confirmMessage = "Are you sure?",
  className,
  title,
}: {
  children: ReactNode;
  confirmMessage?: string;
  className?: string;
  title?: string;
}) {
  return (
    <button
      type="submit"
      className={className}
      title={title}
      onClick={(event) => {
        if (!window.confirm(confirmMessage)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
