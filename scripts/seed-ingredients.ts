import { seedIngredients } from '../lib/ingredients/seed-ingredients';

const main = async () => {
  const report = await seedIngredients();
  console.log(
    `Ingredients: ${report.ingredientsAdded} added, ${report.ingredients - report.ingredientsAdded} already there.`
  );
  console.log(
    `Names: ${report.namesAdded} added, ${report.names - report.namesAdded} already there.`
  );
};

main().then(
  () => process.exit(0),
  error => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
);
