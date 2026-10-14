import readline from 'readline';
import { Buffer } from 'node:buffer';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { PrismaClient, Role, AccountStatus } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

const adminInputSchema = z.object({
  email: z.string().trim().email('Invalid email address format.'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters.'),
  password: z
    .string()
    .min(12, 'Password must be at least 12 characters.')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
    .regex(/[0-9]/, 'Password must contain at least one number.')
    .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special symbol.'),
});

function parseArgs(): { email?: string; name?: string; password?: string; force?: boolean } {
  const args = process.argv.slice(2);
  const parsed: { email?: string; name?: string; password?: string; force?: boolean } = {};

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--email' && args[i + 1]) parsed.email = args[++i];
    else if (args[i] === '--name' && args[i + 1]) parsed.name = args[++i];
    else if (args[i] === '--password' && args[i + 1]) parsed.password = args[++i];
    else if (args[i] === '--force') parsed.force = true;
  }

  return parsed;
}

async function promptQuestion(query: string, hidden = false): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    if (hidden && process.stdin.isTTY) {
      // Prompt with hidden text for passwords
      process.stdout.write(query);
      let input = '';
      const onData = (char: Buffer) => {
        const c = char.toString('utf-8');
        switch (c) {
          case '\n':
          case '\r':
          case '\u0004':
            process.stdin.removeListener('data', onData);
            process.stdout.write('\n');
            rl.close();
            resolve(input.trim());
            break;
          case '\u0003':
            process.exit(1);
            break;
          case '\u007f':
          case '\b':
            if (input.length > 0) {
              input = input.slice(0, -1);
            }
            break;
          default:
            input += c;
            break;
        }
      };
      process.stdin.on('data', onData);
    } else {
      rl.question(query, (ans) => {
        rl.close();
        resolve(ans.trim());
      });
    }
  });
}

export async function provisionAdmin(): Promise<void> {
  console.log('===============================================================');
  console.log('  Thakral Global Learning (TGL) LMS - Initial Admin Provision  ');
  console.log('===============================================================');

  const cliArgs = parseArgs();

  const email =
    cliArgs.email ||
    process.env.INITIAL_ADMIN_EMAIL ||
    (await promptQuestion('Enter Administrator Email Address: '));

  const name =
    cliArgs.name ||
    process.env.INITIAL_ADMIN_NAME ||
    (await promptQuestion('Enter Administrator Full Name: '));

  const password =
    cliArgs.password ||
    process.env.INITIAL_ADMIN_PASSWORD ||
    (await promptQuestion('Enter Administrator Password (min 12 chars, upper, lower, digit, symbol): ', true));

  const validation = adminInputSchema.safeParse({ email, name, password });
  if (!validation.success) {
    console.error('\n[PROVISIONING FAILED] Validation errors:');
    for (const err of validation.error.errors) {
      console.error(`  - ${err.path.join('.')}: ${err.message}`);
    }
    process.exit(1);
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { email: validation.data.email },
    });

    const passwordHash = await bcrypt.hash(validation.data.password, 12);

    if (existing) {
      if (existing.role === Role.ADMIN && !cliArgs.force) {
        console.log(`\n[INFO] Administrator user "${validation.data.email}" already exists with Role.ADMIN.`);
        console.log('Pass --force to reset their credentials.');
        return;
      }

      await prisma.user.update({
        where: { id: existing.id },
        data: {
          name: validation.data.name,
          role: Role.ADMIN,
          accountStatus: AccountStatus.ACTIVE,
          passwordHash,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: existing.id,
          action: 'ADMIN_PROVISION_UPDATED',
          entityType: 'USER',
          entityId: existing.id,
          metadata: JSON.stringify({ email: validation.data.email, promotedToAdmin: true }),
        },
      });

      console.log(`\n[SUCCESS] Existing account "${validation.data.email}" updated and assigned Role.ADMIN.`);
    } else {
      const created = await prisma.user.create({
        data: {
          email: validation.data.email,
          name: validation.data.name,
          role: Role.ADMIN,
          accountStatus: AccountStatus.ACTIVE,
          passwordHash,
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: created.id,
          action: 'ADMIN_PROVISION_CREATED',
          entityType: 'USER',
          entityId: created.id,
          metadata: JSON.stringify({ email: validation.data.email }),
        },
      });

      console.log(`\n[SUCCESS] New Administrator account provisioned successfully!`);
      console.log(`  User ID: ${created.id}`);
      console.log(`  Email:   ${created.email}`);
      console.log(`  Role:    ${created.role}`);
      console.log(`  Status:  ${created.accountStatus}`);
    }
    console.log('===============================================================\n');
  } catch (err) {
    console.error('\n[FATAL] Error provisioning administrator account:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Execute if run directly from CLI
if (process.argv[1]?.endsWith('provisionAdmin.ts') || process.argv[1]?.endsWith('provisionAdmin.js')) {
  provisionAdmin();
}
