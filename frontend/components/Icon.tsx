import { createElement, type CSSProperties } from 'react';

type IconData = readonly (readonly [string, { readonly [key: string]: string | number }])[];

type Props = {
  icon: IconData;
  size?: number;
  strokeWidth?: number;
  className?: string;
  filled?: boolean;
  style?: CSSProperties;
  'aria-label'?: string;
};

/** Renders Hugeicons icon data as an inline SVG, usable from server or client components. */
export default function Icon({ icon, size = 16, strokeWidth = 1.6, className, filled = false, style, ...rest }: Props) {
  const label = rest['aria-label'];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      className={className}
      style={style}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      focusable="false"
    >
      {icon.map(([tag, attrs], index) =>
        createElement(tag, {
          ...attrs,
          strokeWidth: attrs.stroke !== undefined ? strokeWidth : undefined,
          key: attrs.key ?? index,
        }),
      )}
    </svg>
  );
}
