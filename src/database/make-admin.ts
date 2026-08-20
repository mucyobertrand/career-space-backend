/**
 * Promotes a user to admin.
 *
 *   npm run make-admin -- bertrand@example.com
 *   npm run make-admin -- bertrand@example.com --demote
 *
 * Deliberately a CLI script rather than an endpoint: any self-service route
 * that grants admin is a privilege-escalation hole, however it is guarded.
 * Granting admin should require shell access to the server.
 */

import 'reflect-metadata';
import { UserRole } from '../common/enums';
import { AppDataSource } from './data-source';
import { User } from './entities/user.entity';

async function main() {
  const args = process.argv.slice(2);
  const email = args
    .find((a) => !a.startsWith('--'))
    ?.trim()
    .toLowerCase();
  const demote = args.includes('--demote');

  if (!email) {
    console.error('Usage: npm run make-admin -- <email> [--demote]');
    process.exit(1);
  }

  const ds = await AppDataSource.initialize();
  try {
    const repo = ds.getRepository(User);
    const user = await repo.findOne({ where: { email } });

    if (!user) {
      console.error(`✗ No user with email ${email}`);
      console.error(
        '  They must register first — this promotes, it does not create.',
      );
      process.exit(1);
    }

    const role = demote ? UserRole.User : UserRole.Admin;
    if (user.role === role) {
      console.log(`• ${email} is already ${role}. Nothing to do.`);
      return;
    }

    user.role = role;
    await repo.save(user);
    console.log(`✓ ${email} is now ${role}`);

    if (!demote) {
      console.log(
        '  Their NEXT request has admin rights — the role is read from',
      );
      console.log('  the database per request, so no re-login is needed.');
    }
  } finally {
    await ds.destroy();
  }
}

main().catch((e) => {
  console.error('✗ failed:', e);
  process.exit(1);
});
