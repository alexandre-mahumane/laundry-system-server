import bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '../db/connection';
import { users } from '../db/schemasPath';
import { normalizePhone } from '../helpers/phone';

/**
 * Cria (ou atualiza a senha de) um utilizador staff, o super admin da plataforma.
 * Uso: STAFF_EMAIL=... STAFF_PASSWORD=... STAFF_PHONE=... npm run create-staff
 */
async function main() {
  const email = process.env.STAFF_EMAIL?.toLowerCase();
  const password = process.env.STAFF_PASSWORD;
  const phone = normalizePhone(process.env.STAFF_PHONE ?? '');
  if (!email || !password || password.length < 8 || !phone) {
    throw new Error('Defina STAFF_EMAIL, STAFF_PHONE e STAFF_PASSWORD (mínimo 8 caracteres).');
  }

  const hash = await bcrypt.hash(password, 10);
  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (existing) {
    await db.update(users).set({ password: hash, role: 'staff', status: 'active' }).where(eq(users.id, existing.id));
    console.info(`Utilizador staff atualizado: ${email}`);
  } else {
    await db.insert(users).values({ username: 'Suporte', email, phone, password: hash, role: 'staff', adminType: 'none' });
    console.info(`Utilizador staff criado: ${email}`);
  }
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
