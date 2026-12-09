import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

import "./Tooltip.scss";

interface TooltipProps {
  label: string;
  // The label's background. Without one it is the theme's tooltip colour, #333333 in the light theme.
  color?: string;
  // `end` lines the label up with the right edge, for something near the right edge of a panel.
  align?: "center" | "end";
  // Shows the label without hovering, as when it offers an action.
  open?: boolean;
  // Makes the label a button that runs this when clicked.
  onClick?: () => void;
  // Shows no label at all, for example while something is being dragged.
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

// A small label with a pointer above the element it wraps, shown while the pointer or keyboard
// focus is on it. The wrapper is the positioning box, so give it the size of what it wraps.
function Tooltip({ label, color, align = "center", open = false, onClick, disabled = false, className, children }: TooltipProps) {
  const actionRef = useRef<HTMLButtonElement>(null);

  // An action should be reachable from the keyboard the moment it appears.
  useEffect(() => {
    if (open && onClick) actionRef.current?.focus();
  }, [open, onClick]);

  const classes = ["tooltip", open && "tooltip--open", `tooltip--${align}`, className].filter(Boolean).join(" ");
  const style = color ? ({ "--tooltip-color": color } as CSSProperties) : undefined;

  return (
    <div className={classes} style={style}>
      {children}
      {!disabled && (
        <>
          <span className="tooltip__arrow" aria-hidden="true" />
          {onClick ? (
            <button ref={actionRef} type="button" className="tooltip__label tooltip__label--action" onClick={onClick}>
              {label}
            </button>
          ) : (
            <span className="tooltip__label" aria-hidden="true">
              {label}
            </span>
          )}
        </>
      )}
    </div>
  );
}

export default Tooltip;
