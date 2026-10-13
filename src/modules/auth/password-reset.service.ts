import bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { and, desc, eq, gt, isNull, or, sql } from 'drizzle-orm';
import { db } from '../../db/connection';
import { passwordResets, users } from '../../db/schemasPath';
import { BadRequestError, AppError } from '../../helpers/errors';
import { normalizePhone } from '../../helpers/phone';
import { sendEmail, sendSms } from '../notifications/providers';

const CODE_TTL_MS = 15 * 60_000;
const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_HOUR = 3;

const GENERIC_MESSAGE =
  'Se existir uma conta com estes dados, enviámos um código de 6 dígitos por SMS para o telefone registado.';

async function findUser(identifier: string) {
  const value = identifier.trim().toLowerCase();
  const phone = normalizePhone(value);
  const [user] = await db
    .select()
    .from(users)
    .where(or(eq(users.email, value), phone.length >= 8 ? eq(users.phone, phone) : undefined));
  return user?.status === 'active' ? user : null;
}

/** Mascara o telefone para o utilizador saber para onde foi o código: 84 *** **67 */
function maskPhone(phone: string) {
  return phone.length >= 4 ? `${phone.slice(0, 2)} *** **${phone.slice(-2)}` : '***';
}

export class PasswordResetService {
  async request(identifier: string) {
    const user = await findUser(identifier);
    // Mesma resposta exista ou não a conta (não revela quem está registado)
    if (!user) return { message: GENERIC_MESSAGE };

    const [{ recent }] = await db
      .select({ recent: sql<number>`COUNT(*)::int` })
      .from(passwordResets)
      .where(and(eq(passwordResets.userId, user.id), gt(passwordResets.createdAt, new Date(Date.now() - 3_600_000))));
    if (recent >= MAX_CODES_PER_HOUR) {
      throw new AppError(429, 'Já pedimos vários códigos na última hora. Aguarde um pouco e tente novamente.', 'TOO_MANY_REQUESTS');
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await db.transaction(async (tx) => {
      // Só o código mais recente é válido
      await tx
        .update(passwordResets)
        .set({ usedAt: new Date() })
        .where(and(eq(passwordResets.userId, user.id), isNull(passwordResets.usedAt)));
      await tx.insert(passwordResets).values({
        userId: user.id,
        codeHash: await bcrypt.hash(code, 10),
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
      });
    });

    const text = `O seu codigo para redefinir a palavra-passe e ${code}. Valido por 15 minutos. Nao partilhe este codigo.`;
    const smsSent = await sendSms(user.phone, text);
    if (user.email) {
      void sendEmail(
        user.email,
        'Código para redefinir a palavra-passe',
        `<p>Olá ${user.username},</p><p>O seu código é <strong style="font-size:20px;letter-spacing:4px">${code}</strong>.</p><p>É válido durante 15 minutos. Se não pediu, ignore este email.</p>`,
      );
    }
    if (!smsSent && !user.email) {
      throw new AppError(503, 'Não foi possível enviar o código neste momento. Contacte o suporte.', 'SMS_UNAVAILABLE');
    }

    return { message: GENERIC_MESSAGE, destination: maskPhone(user.phone) };
  }

  async reset(identifier: string, code: string, newPassword: string) {
    const invalid = new BadRequestError('Código inválido ou expirado. Peça um novo código.');
    const user = await findUser(identifier);
    if (!user) throw invalid;

    const [reset] = await db
      .select()
      .from(passwordResets)
      .where(and(eq(passwordResets.userId, user.id), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date())))
      .orderBy(desc(passwordResets.createdAt))
      .limit(1);
    if (!reset || reset.attempts >= MAX_ATTEMPTS) throw invalid;

    if (!(await bcrypt.compare(code, reset.codeHash))) {
      const attempts = reset.attempts + 1;
      await db
        .update(passwordResets)
        .set({ attempts, ...(attempts >= MAX_ATTEMPTS && { usedAt: new Date() }) })
        .where(eq(passwordResets.id, reset.id));
      throw new BadRequestError(
        attempts >= MAX_ATTEMPTS ? 'Demasiadas tentativas. Peça um novo código.' : `Código incorreto. Restam ${MAX_ATTEMPTS - attempts} tentativa(s).`,
      );
    }

    const now = new Date();
    await db.transaction(async (tx) => {
      await tx.update(passwordResets).set({ usedAt: now }).where(eq(passwordResets.id, reset.id));
      await tx
        .update(users)
        .set({ password: await bcrypt.hash(newPassword, 10), passwordChangedAt: now })
        .where(eq(users.id, user.id));
    });
  }
}
