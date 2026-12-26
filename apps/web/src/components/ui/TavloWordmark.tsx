interface TavloWordmarkProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const sizeClasses: Record<NonNullable<TavloWordmarkProps['size']>, string> = {
  sm: 'text-[1.45rem]',
  md: 'text-[1.65rem]',
  lg: 'text-[1.9rem]',
};

/**
 * Shared pixel-inspired lowercase Tavlo wordmark used across marketing, workspace, and auth.
 */
export function TavloWordmark({ className = '', size = 'md' }: TavloWordmarkProps) {
  return (
    <span
      className={`inline-block font-[family-name:var(--font-pixel)] leading-none font-semibold tracking-[-0.02em] select-none ${sizeClasses[size]} ${className}`}
    >
      tavlo
    </span>
  );
}
