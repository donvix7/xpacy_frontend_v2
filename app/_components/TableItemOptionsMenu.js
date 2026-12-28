"use client";

import { useState } from "react";
import Link from "next/link";
import Modal from "./Modal";
import OptionsMenu from "./OptionsMenu";

export default function TableItemOptionsMenu({ actions, menuId = "list" }) {
  const [activeModalIndex, setActiveModalIndex] = useState(null);
  const activeModal =
    activeModalIndex !== null
      ? actions?.[activeModalIndex]?.modal ?? null
      : null;

  return (
    <>
      <OptionsMenu id={menuId}>
        {actions.map((action, i) => {
          const isDisabled = Boolean(action.disabled);
          const content = (
            <div className={`flex items-center px-3.5 py-2.5 gap-3 rounded-lg text-ink transition-colors ${isDisabled ? "opacity-45" : "hover:bg-soft"} ${i !== actions.length - 1 ? "border-b border-line/60" : ""}`}>
              {action.icon && <span className="text-base text-mute">{action.icon}</span>}
              <span className="text-[13px] font-medium text-ink">{action.label}</span>
            </div>
          );

          // Modal action
          if (action.modal) {
            return (
              <button
                key={i}
                type="button"
                disabled={isDisabled}
                title={action.title}
                data-close-menu={isDisabled ? undefined : "true"}
                onClick={() => {
                  if (isDisabled) return;
                  setActiveModalIndex(i);
                }}
                className={`w-full text-left ${isDisabled ? "cursor-not-allowed" : "cursor-pointer"}`}
              >
                {content}
              </button>
            );
          }

          // Link action
          if (action.href) {
            return (
              <Link key={i} href={action.href} data-close-menu="true" className="w-full text-left">
                {content}
              </Link>
            );
          }

          // Button action
          return (
            <button
              key={i}
              type="button"
              disabled={isDisabled}
              title={action.title}
              data-close-menu={isDisabled ? undefined : "true"}
              onClick={isDisabled ? undefined : action.onClick}
              className={`w-full text-left ${isDisabled ? "cursor-not-allowed" : "cursor-pointer"}`}
            >
              {content}
            </button>
          );
        })}
      </OptionsMenu>

      <Modal.Window
        open={Boolean(activeModal)}
        onClose={() => setActiveModalIndex(null)}
      >
        {activeModal}
      </Modal.Window>
    </>
  );
}
