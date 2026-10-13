import axios from 'axios';
import nodemailer from 'nodemailer';
import { env, isProduction } from '../../config/env';
import { toInternational } from '../../helpers/phone';

export const smsConfigured = Boolean(env.SMS_API_KEY && env.SMS_PROVIDER_ID);

/** Envia um SMS via Pavulla. Sem configuração, apenas regista no log (útil em desenvolvimento). */
export async function sendSms(phone: string, message: string): Promise<boolean> {
  const recipient = toInternational(phone);

  if (!smsConfigured) {
    // Em produção não registamos o conteúdo (pode conter códigos de recuperação)
    if (isProduction) console.warn(`[sms] fornecedor não configurado; SMS para ${recipient} não enviado`);
    else console.info(`[sms:simulado] para ${recipient}: ${message}`);
    return !isProduction;
  }

  try {
    await axios.post(
      env.SMS_API_URL,
      { sender: env.SMS_SENDER, recipient, content: message, provider_id: env.SMS_PROVIDER_ID },
      { headers: { 'Content-Type': 'application/json', Authorization: env.SMS_API_KEY }, timeout: 15_000 },
    );
    return true;
  } catch (error: any) {
    console.error('[sms] falha no envio:', error?.response?.data ?? error?.message);
    return false;
  }
}

const mailer =
  env.SMTP_HOST && env.SMTP_USER
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      })
    : null;

export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  if (!mailer) {
    console.info(`[email:simulado] para ${to}: ${subject}`);
    return true;
  }
  try {
    await mailer.sendMail({ from: env.SMTP_FROM ?? env.SMTP_USER, to, subject, html });
    return true;
  } catch (error: any) {
    console.error('[email] falha no envio:', error?.message);
    return false;
  }
}
