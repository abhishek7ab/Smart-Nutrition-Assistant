import React, { useLayoutEffect, useRef } from "react";

export function PlannerDialog({ className, label, onClose, dismissOnBackdrop = false, children }) {
  const dialogRef = useRef(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`planner-dialog ${className}`}
      aria-label={label}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (dismissOnBackdrop && event.target === event.currentTarget) onClose(); }}
    >
      {children}
    </dialog>
  );
}
