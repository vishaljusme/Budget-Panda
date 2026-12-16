import React, {useEffect, useRef} from "react";
import {X} from "lucide-react";

export default function Modal({ title, children, onClose, className }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current,
      prev = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      prev?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-label={title}
    >
      <div className="modalbar">
        <b>{title}</b>
        <button className="iconbtn" aria-label="Close dialog" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
