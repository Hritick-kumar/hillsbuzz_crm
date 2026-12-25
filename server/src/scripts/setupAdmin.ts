import crypto from 'crypto';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { env } from '../config/env';
import { INITIAL_ROLES } from '../config/roles';
import { Role } from '../models/Role';
import { User } from '../models/User';
import { Department } from '../models/Department';
import { CompanySetting } from '../models/CompanySetting';
import { logger } from '../config/logger';

export const ensureInitialSetup = async () => {
  // 1. Ensure all 11 initial roles exist
  for (const roleDef of INITIAL_ROLES) {
    await Role.findOneAndUpdate(
      { slug: roleDef.slug },
      {
        $setOnInsert: {
          name: roleDef.name,
          slug: roleDef.slug,
          description: roleDef.description,
          isSystem: roleDef.isSystem,
          permissions: roleDef.permissions,
        },
      },
      { upsert: true, new: true }
    );
  }

  // 2. Ensure default departments exist
  const departments = [
    { name: 'Development', code: 'DEV' },
    { name: 'Frontend', code: 'FE' },
    { name: 'Backend', code: 'BE' },
    { name: 'Mobile Development', code: 'MOB' },
    { name: 'AI/ML', code: 'AIML' },
    { name: 'Sales', code: 'SALES' },
    { name: 'Marketing', code: 'MKT' },
    { name: 'HR', code: 'HR' },
    { name: 'Finance', code: 'FIN' },
    { name: 'Support', code: 'SUP' },
  ];
  for (const dept of departments) {
    await Department.findOneAndUpdate(
      { code: dept.code },
      { $setOnInsert: dept },
      { upsert: true, new: true }
    );
  }

  // 3. Ensure CompanySetting exists
  const existingSetting = await CompanySetting.findOne();
  if (!existingSetting) {
    await CompanySetting.create({
      companyName: 'HillsBuzz Private Limited',
      registeredAddress: 'Dehradun, Uttarakhand, India',
      city: 'Dehradun',
      state: 'Uttarakhand',
      stateCode: '05',
      pincode: '248001',
      country: 'India',
      contactEmail: 'contact@hillsbuzz.com',
      website: 'https://hillsbuzz.com',
    });
  }

  // 4. Ensure initial Super Admin account exists
  const superAdminRole = await Role.findOne({ slug: 'super_admin' });
  if (!superAdminRole) throw new Error('Super Admin role missing');

  const existingAdmin = await User.findOne({ email: env.INITIAL_ADMIN_EMAIL.toLowerCase(), isDeleted: false });
  if (!existingAdmin) {
    const generatedPassword = env.INITIAL_ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url');
    await User.create({
      name: env.INITIAL_ADMIN_NAME,
      email: env.INITIAL_ADMIN_EMAIL.toLowerCase(),
      password: generatedPassword,
      role: superAdminRole._id,
      isActive: true,
    });
    logger.info(
      { email: env.INITIAL_ADMIN_EMAIL },
      'Initial Super Admin created. Password sourced from INITIAL_ADMIN_PASSWORD env (or one-time generated).'
    );
    if (!env.INITIAL_ADMIN_PASSWORD) {
      console.log(`\n[ONE-TIME SETUP] Super Admin Email: ${env.INITIAL_ADMIN_EMAIL}`);
      console.log(`[ONE-TIME SETUP] Generated Password: ${generatedPassword}\n`);
    }
  } else {
    logger.info({ email: env.INITIAL_ADMIN_EMAIL }, 'Super Admin already exists');
  }
};

if (require.main === module) {
  connectDatabase()
    .then(() => ensureInitialSetup())
    .then(() => disconnectDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
