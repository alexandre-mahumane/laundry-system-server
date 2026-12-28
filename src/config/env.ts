import 'dotenv/config';
import { z } from 'zod';

// Toda a aplicação trabalha na hora de Moçambique (CAT, UTC+2, sem horário de verão).
export const APP_TIMEZONE = 'Africa/Maputo';
process.env.TZ = APP_TIMEZONE;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),
  DB_POOL_MAX: z.coerce.number().int().min(1).default(10),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET deve ter pelo menos 16 caracteres'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  // Lista separada por vírgulas. Vazio = aceita qualquer origem (apenas para desenvolvimento).
  CORS_ORIGINS: z.string().default(''),

  // Dias de teste dados a um novo cliente quando não é indicado plano pago.
  SUBSCRIPTION_TRIAL_DAYS: z.coerce.number().int().min(0).default(14),

  // SMS (Pavulla). Se não estiver configurado, os SMS são apenas registados no log.
  SMS_API_URL: z.string().default('https://api.ola.pavulla.com/v1/messages'),
  SMS_API_KEY: z.string().optional(),
  SMS_PROVIDER_ID: z.string().optional(),
  SMS_SENDER: z.string().default('99988'),

  // Dados do dono da plataforma (aparecem nos recibos de subscrição)
  PLATFORM_NAME: z.string().default('Lavandaria SaaS'),
  PLATFORM_NUIT: z.string().default(''),
  PLATFORM_PHONE: z.string().default(''),
  PLATFORM_EMAIL: z.string().default(''),
  PLATFORM_ADDRESS: z.string().default('Maputo, Moçambique'),
  // IVA (%) incluído no preço das subscrições, mostrado nas faturas e cotações. 0 = isento.
  PLATFORM_VAT_RATE: z.coerce.number().min(0).max(100).default(16),
  // Dias de validade de uma cotação.
  QUOTE_VALID_DAYS: z.coerce.number().int().min(1).default(15),
  // URL do frontend (links nos SMS/emails)
  APP_URL: z.string().default('http://localhost:5173'),

  // Email (SMTP). Opcional.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),

  // Web Push (admin). Sem chaves, as push notifications ficam desativadas.
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default('mailto:suporte@exemplo.co.mz'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Variáveis de ambiente inválidas:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
