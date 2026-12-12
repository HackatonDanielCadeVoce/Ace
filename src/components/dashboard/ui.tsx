import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  ReactNode,
} from "react";

type DashboardCardProps = HTMLAttributes<HTMLElement> & {
  as?: "article" | "section";
  labelledBy: string;
};

export function DashboardCard({
  as: Element = "section",
  children,
  className = "",
  labelledBy,
  ...props
}: DashboardCardProps) {
  return (
    <Element
      aria-labelledby={labelledBy}
      className={`dashboard-card ${className}`.trim()}
      {...props}
    >
      {children}
    </Element>
  );
}

interface DashboardSectionHeadingProps {
  action?: ReactNode;
  className?: string;
  id: string;
  level?: 2 | 3;
  title: string;
}

export function DashboardSectionHeading({
  action,
  className = "",
  id,
  level = 2,
  title,
}: DashboardSectionHeadingProps) {
  const Heading = level === 2 ? "h2" : "h3";

  return (
    <div className={`dashboard-card-heading ${className}`.trim()}>
      <Heading id={id}>{title}</Heading>
      {action}
    </div>
  );
}

interface DashboardButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "alert-update" | "map-layer" | "subtle";
}

export function DashboardButton({
  children,
  className = "",
  variant = "primary",
  ...props
}: DashboardButtonProps) {
  return (
    <button
      className={`dashboard-button dashboard-button-${variant} ${className}`.trim()}
      type="button"
      {...props}
    >
      {children}
    </button>
  );
}

interface StatusBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant: "success" | "warning" | "danger" | "info" | "attention";
}

export function StatusBadge({
  children,
  className = "",
  variant,
  ...props
}: StatusBadgeProps) {
  return (
    <span
      className={`status-pill status-${variant} ${className}`.trim()}
      {...props}
    >
      {children}
    </span>
  );
}

type DisabledLinkProps = HTMLAttributes<HTMLSpanElement>;

export function DisabledLink({ children, className = "", ...props }: DisabledLinkProps) {
  return (
    <span
      aria-disabled="true"
      className={`dashboard-disabled-link ${className}`.trim()}
      {...props}
    >
      {children}
    </span>
  );
}

interface ProgressBarProps {
  label: string;
  max: number;
  value: number;
}

export function ProgressBar({ label, max, value }: ProgressBarProps) {
  const boundedMax = Math.max(max, 0);
  const boundedValue = Math.min(Math.max(value, 0), boundedMax);
  const progress =
    boundedMax > 0 ? Math.round((boundedValue / boundedMax) * 100) : 0;

  return (
    <div
      aria-label={`${label}: ${value} de ${max}`}
      aria-valuemax={boundedMax}
      aria-valuemin={0}
      aria-valuenow={boundedValue}
      className="recovery-progress-track"
      role="progressbar"
    >
      <span style={{ width: `${progress}%` }} />
    </div>
  );
}
