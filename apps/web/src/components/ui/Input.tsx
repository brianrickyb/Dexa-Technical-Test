import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { cx } from '../../lib/cx.ts';
import { Field } from './Field.tsx';
import { controlClasses, describedBy } from './field-styles.ts';

/*
 * Hallmark · component: input · genre: modern-minimal · theme: custom Dexa
 * states: default · hover · focus · disabled · read-only · error
 */
export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  /** Icon or text shown inside the left edge. */
  leading?: ReactNode;
  /** Element shown inside the right edge, e.g. a show-password toggle. */
  trailing?: ReactNode;
  containerClassName?: string;
  ref?: Ref<HTMLInputElement>;
}

export function Input({
  label,
  hint,
  error,
  leading,
  trailing,
  id,
  required,
  className,
  containerClassName,
  ref,
  ...props
}: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <Field
      id={inputId}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={containerClassName}
    >
      <div className="relative">
        {leading && (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
            {leading}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(inputId, error, hint)}
          className={controlClasses(
            Boolean(error),
            cx('h-10', leading ? 'pl-9' : 'pl-3', trailing ? 'pr-10' : 'pr-3', className),
          )}
          {...props}
        />
        {trailing && (
          <span className="absolute inset-y-0 right-1 flex items-center">{trailing}</span>
        )}
      </div>
    </Field>
  );
}
