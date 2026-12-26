import * as stylex from "@stylexjs/stylex";
import { type ReactNode, useId } from "react";
import { useUi } from "@/uiText";
import { fieldStyles } from "./field.styles.ts";
import type { XStyle } from "./sx.ts";

/** What ties a control to the label over it and the line under it. */
export type FieldControlProps = {
  id?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
};

export type FieldProps = {
  label: ReactNode;
  optional?: boolean;
  hint?: ReactNode;
  /** Takes the hint's place. */
  error?: ReactNode;
  xstyle?: XStyle;
  /** The control, given what ties it to the label: `(control) => <Select {...control} … />`. */
  children: (control: Required<Omit<FieldControlProps, "aria-describedby">> & FieldControlProps) => ReactNode;
};

const shows = (v: ReactNode) => v != null && typeof v !== "boolean" && v !== "";

/** A label over a control and a line under it, for a control without its own (`TextField` and `TextArea` have them). */
export function Field({ label, optional = false, hint, error, xstyle, children }: FieldProps) {
  const labels = useUi();
  const id = useId();
  const failed = shows(error);
  const message = failed ? error : shows(hint) ? hint : null;
  return (
    <div {...stylex.props(fieldStyles.root, xstyle)}>
      <div {...stylex.props(fieldStyles.head)}>
        <label {...stylex.props(fieldStyles.label)} id={`${id}-label`} htmlFor={`${id}-control`}>
          {label}
        </label>
        {optional && <span {...stylex.props(fieldStyles.optional)}>{labels.optional}</span>}
      </div>
      {children({ id: `${id}-control`, "aria-labelledby": `${id}-label`, "aria-describedby": message ? `${id}-message` : undefined })}
      {message && (
        <div {...stylex.props(fieldStyles.foot)}>
          <p {...stylex.props(fieldStyles.message, failed && fieldStyles.messageError)} id={`${id}-message`} dir="auto" role={failed ? "alert" : undefined}>
            <span key={failed ? "error" : "hint"} {...stylex.props(fieldStyles.messageText)}>
              {message}
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
