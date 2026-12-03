import { DIETS } from '@/lib/recipes/recipe-input';

type RecipeDietFieldsProps = {
  legend: string;
  /** The diets that are ticked at first. */
  selected: string[];
  /** The label of each diet, in the page language. */
  labelFor: (diet: (typeof DIETS)[number]) => string;
  error?: string;
};

/** The diets a recipe is suitable for, as checkboxes under one legend. */
export const RecipeDietFields = ({
  legend,
  selected,
  labelFor,
  error,
}: RecipeDietFieldsProps) => (
  <fieldset
    aria-invalid={error ? true : undefined}
    aria-describedby={error ? 'diets-error' : undefined}
  >
    <legend className="text-sm font-medium">{legend}</legend>
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {DIETS.map(diet => (
        <label key={diet} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="diets"
            value={diet}
            defaultChecked={selected.includes(diet)}
            className="size-4 accent-primary"
          />
          {labelFor(diet)}
        </label>
      ))}
    </div>
    {error && (
      <p
        id="diets-error"
        role="alert"
        className="mt-2 text-sm text-destructive"
      >
        {error}
      </p>
    )}
  </fieldset>
);
