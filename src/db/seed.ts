import { getDb } from './index';
import { seedDatabase } from './bootstrap';

async function main() {
  const force = process.argv.includes('--force');
  const db = await getDb();
  await seedDatabase(db, force);
  console.log(`SMOLA database seeded${force ? ' (forced)' : ''}.`);
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
