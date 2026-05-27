import React from 'react';
import { cn } from '../../utils/cn';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  iconRight,
  fullWidth = false,
  children,
  className,
  disabled,
  ...props
}) => {
  const base = 'inline-flex items-center justify-center gap-2 font-semibold rounded-[10px] transition-all duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4FD8] focus-visible:ring-offset-2 active:scale-[0.98]';

  const variants = {
    primary: 'bg-[#1B4FD8] text-white hover:bg-[#1744C0] shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed',
    secondary: 'bg-white text-[#0F1D3C] border-[1.5px] border-[#E2E8F0] hover:border-[#1B4FD8] hover:text-[#1B4FD8] hover:bg-[#EFF6FF] disabled:opacity-50 disabled:cursor-not-allowed',
    ghost: 'bg-transparent text-[#1B4FD8] hover:bg-[#EFF6FF] disabled:opacity-50 disabled:cursor-not-allowed',
    danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] shadow-sm disabled:opacity-50 disabled:cursor-not-allowed',
    success: 'bg-[#0D9488] text-white hover:bg-[#0f766e] shadow-sm disabled:opacity-50 disabled:cursor-not-allowed',
  };

  const sizes = {
    sm: 'h-9 px-4 text-[13px]',
    md: 'h-11 px-5 text-[14px]',
    lg: 'h-[52px] px-6 text-[15px]',
  };

  return (
    <button
      className={cn(
        base,
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <Loader2 size={16} className="animate-spin" />
      ) : (
        icon && <span className="flex-shrink-0">{icon}</span>
      )}
      {!loading && children}
      {!loading && iconRight && <span className="flex-shrink-0">{iconRight}</span>}
    </button>
  );
};

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  size?: number;
  variant?: 'default' | 'primary' | 'danger';
}

export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  size = 40,
  variant = 'default',
  className,
  ...props
}) => {
  const variants = {
    default: 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#64748B]',
    primary: 'bg-[#1B4FD8] hover:bg-[#1744C0] text-white',
    danger: 'bg-[#FEF2F2] hover:bg-[#FECACA] text-[#DC2626]',
  };

  return (
    <button
      style={{ width: size, height: size }}
      className={cn(
        'inline-flex items-center justify-center rounded-full transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4FD8]',
        variants[variant],
        className
      )}
      {...props}
    >
      {icon}
    </button>
  );
};
