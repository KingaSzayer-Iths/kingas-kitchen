// src/components/Button/Button.tsx
// Återanvändbar knappkomponent som kan agera antingen som <button> eller <Link>
import { type ReactNode, type ButtonHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import styles from './Button.module.css';

interface CommonButtonProps {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'sm' | 'md';
  className?: string;
}

interface AsButtonProps extends CommonButtonProps, Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  to?: never;
}

interface AsLinkProps extends CommonButtonProps {
  to: string;
  onClick?: () => void;
  'aria-label'?: string;
}

type ButtonProps = AsButtonProps | AsLinkProps;

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  to,
  ...rest
}: ButtonProps) {
  const combinedClassName = `${styles.button} ${styles[variant]} ${styles[size]} ${className}`.trim();

  // Om `to` finns renderas en React Router Link
  if (to) {
    const linkProps = rest as AsLinkProps;
    return (
      <Link to={to} className={combinedClassName} onClick={linkProps.onClick} aria-label={linkProps['aria-label']}>
        {children}
      </Link>
    );
  }

  // Annars renderas en standard HTML-knapp
  const buttonProps = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type={buttonProps.type || 'button'} className={combinedClassName} {...buttonProps}>
      {children}
    </button>
  );
}
