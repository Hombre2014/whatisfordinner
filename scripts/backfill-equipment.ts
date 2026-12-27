import { backfillEquipment } from '../lib/equipment/backfill-equipment';
import { isDryRun } from '../lib/ingredients/backfill-ingredients';

const main = async () => {
  const dryRun = isDryRun(process.argv.slice(2));
  const report = await backfillEquipment({ dryRun });
  console.log(
    `Checked ${report.checked} recipes without equipment: ` +
      `${dryRun ? 'would update' : 'updated'} ${report.updated}.`
  );
};

main().then(
  () => process.exit(0),
  error => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
);
