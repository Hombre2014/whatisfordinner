import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { RecipeField } from '@/lib/recipes/recipe-input';

type RecipeTextFieldProps = {
  /** The form field name; also the id and the base of the message ids. */
  name: RecipeField;
  label: string;
  defaultValue: string;
  /** The translated error, shown under the field. */
  error?: string;
  hint?: string;
  /** Tells assistive technology the field is required; it does not validate. */
  required?: boolean;
  multiline?: boolean;
  maxLength?: number;
  type?: 'text' | 'number' | 'url';
  min?: number;
  /** A step of `'any'` allows decimals. */
  step?: number | 'any';
};

/** A labeled text, number or URL field with an optional hint and error. */
export const RecipeTextField = ({
  name,
  label,
  defaultValue,
  error,
  hint,
  required = false,
  multiline = false,
  maxLength,
  type = 'text',
  min,
  step,
}: RecipeTextFieldProps) => {
  const hintId = `${name}-hint`;
  const errorId = `${name}-error`;
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') ||
    undefined;

  // Whole numbers get the numeric keypad; decimals need a decimal point.
  let inputMode: 'numeric' | 'decimal' | undefined;
  if (type === 'number') inputMode = step === 'any' ? 'decimal' : 'numeric';

  const shared = {
    id: name,
    name,
    defaultValue,
    maxLength,
    'aria-required': required ? ('true' as const) : undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      {multiline ? (
        <Textarea rows={3} {...shared} />
      ) : (
        <Input
          type={type}
          min={min}
          step={step}
          inputMode={inputMode}
          {...shared}
        />
      )}
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
};
