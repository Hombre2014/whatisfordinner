import type { ReactNode } from 'react';

type RecipeFormSectionProps = {
  title: string;
  /** Open at first: the section holds a value or an error the user must see. */
  defaultOpen: boolean;
  children: ReactNode;
};

/**
 * A group of optional fields the user can fold away, so the form is not
 * overwhelming. Folded fields are still submitted.
 */
export const RecipeFormSection = ({
  title,
  defaultOpen,
  children,
}: RecipeFormSectionProps) => (
  <details open={defaultOpen} className="rounded-lg border p-4">
    <summary className="cursor-pointer text-lg font-semibold">{title}</summary>
    <div className="mt-4 space-y-6">{children}</div>
  </details>
);
