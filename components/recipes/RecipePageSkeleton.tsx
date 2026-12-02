/** Placeholder blocks shown while a recipe page loads its data. */
export const RecipePageSkeleton = () => (
  <div
    aria-hidden
    className="mx-auto max-w-3xl animate-pulse space-y-4 px-4 py-10 sm:px-6"
  >
    <div className="h-9 w-1/2 rounded-lg bg-muted" />
    <div className="h-5 w-3/4 rounded-lg bg-muted" />
    <div className="h-32 rounded-xl bg-muted" />
  </div>
);
