import {
  backfillIngredients,
  isDryRun,
} from '../lib/ingredients/backfill-ingredients';

const main = async () => {
  const dryRun = isDryRun(process.argv.slice(2));
  const report = await backfillIngredients({ dryRun });
  console.log(
    `${dryRun ? 'Would read' : 'Read'} ${report.read} ingredient lines: ` +
      `${report.linked} linked to an ingredient, ${report.withQuantity} with a quantity.`
  );
};

main().then(
  () => process.exit(0),
  error => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
);
