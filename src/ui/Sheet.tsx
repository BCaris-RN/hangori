import { useEffect, useId, useRef, type ReactNode } from "react";

export interface SheetProps {
  title: string;
  children: ReactNode;
  onClose: () => void;
  testId?: string;
}

/**
 * A bottom sheet over the screen, with a Close button. Escape and a tap outside also
 * close it. Focus moves to Close when it opens and goes back to the button that opened it.
 */
export default function Sheet({ title, children, onClose, testId }: SheetProps) {
  const titleId = useId();
  const closeButton = useRef<HTMLButtonElement>(null);
  const latestOnClose = useRef(onClose);

  useEffect(() => {
    latestOnClose.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") latestOnClose.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, []);

  return (
    <div className="sheet" role="presentation" onClick={onClose} data-testid={testId}>
      <div
        className="sheet__card panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId} className="sheet__title">
          {title}
        </h2>
        {children}
        <button ref={closeButton} type="button" className="btn" onClick={onClose} data-testid="sheet-close">
          Close
        </button>
      </div>
    </div>
  );
}
