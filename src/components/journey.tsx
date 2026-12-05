import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

export function PrimaryButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={"button " + (props.className || "")} />;
}
export function SecondaryButton(
  props: ButtonHTMLAttributes<HTMLButtonElement>,
) {
  return (
    <button
      {...props}
      className={"button secondary " + (props.className || "")}
    />
  );
}
export function BackButton({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link className="back-link" to={to}>
      <ArrowLeft size={18} />
      {children}
    </Link>
  );
}
export function BottomActionBar({
  summary,
  children,
}: {
  summary: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="sticky-actions">
      <p>{summary}</p>
      {children}
    </div>
  );
}
export function ProgressIndicator({
  value,
  total,
}: {
  value: number;
  total: number;
}) {
  return (
    <div className="shopping-progress">
      <p>
        {value} of {total} items collected
      </p>
      <progress
        aria-label="Items collected"
        value={value}
        max={Math.max(1, total)}
      />
    </div>
  );
}
