'use client';

import { useState } from 'react';
import { XIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

type RecipeRowFieldsProps = {
  /** The form field name; every row is submitted under it. */
  name: 'ingredients' | 'steps';
  legend: string;
  hint?: string;
  /** Rows to start with; one empty row is added when there are none. */
  initialRows: string[];
  /** One line (an ingredient) or a paragraph (a step). */
  multiline?: boolean;
  rowLabel: (number: number) => string;
  removeLabel: (number: number) => string;
  addLabel: string;
  error?: string;
};

type Row = { id: number; value: string };

/** A list of text rows the user can add to and remove from. */
export const RecipeRowFields = ({
  name,
  hint,
  error,
  legend,
  addLabel,
  rowLabel,
  initialRows,
  removeLabel,
  multiline = false,
}: RecipeRowFieldsProps) => {
  const [rows, setRows] = useState<Row[]>(() =>
    (initialRows.length > 0 ? initialRows : ['']).map((value, id) => ({
      id,
      value,
    }))
  );
  // Ids are never reused, so a row keeps its text when another one is removed.
  const [nextId, setNextId] = useState(rows.length);
  const errorId = `${name}-error`;
  const Field = multiline ? Textarea : Input;

  return (
    <fieldset
      className="space-y-3"
      aria-describedby={error ? errorId : undefined}
    >
      <legend className="text-sm font-medium">{legend}</legend>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      {rows.map((row, index) => (
        <div key={row.id} className="flex items-start gap-2">
          <Field
            name={name}
            defaultValue={row.value}
            aria-label={rowLabel(index + 1)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
          />
          <Button
            size="icon"
            type="button"
            variant="ghost"
            disabled={rows.length === 1}
            aria-label={removeLabel(index + 1)}
            onClick={() =>
              setRows(current => current.filter(item => item.id !== row.id))
            }
          >
            <XIcon />
          </Button>
        </div>
      ))}
      {error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button
        size="sm"
        type="button"
        variant="outline"
        onClick={() => {
          setRows(current => [...current, { id: nextId, value: '' }]);
          setNextId(current => current + 1);
        }}
      >
        {addLabel}
      </Button>
    </fieldset>
  );
};
