import { useId, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react';
import { Field } from './Field.tsx';
import { controlClasses, describedBy } from './field-styles.ts';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  containerClassName?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({
  label,
  hint,
  error,
  id,
  required,
  className,
  containerClassName,
  rows = 3,
  ref,
  ...props
}: TextareaProps) {
  const autoId = useId();
  const textareaId = id ?? autoId;
  return (
    <Field
      id={textareaId}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={containerClassName}
    >
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(textareaId, error, hint)}
        className={controlClasses(
          Boolean(error),
          `resize-y px-3 py-2 leading-relaxed ${className ?? ''}`,
        )}
        {...props}
      />
    </Field>
  );
}
