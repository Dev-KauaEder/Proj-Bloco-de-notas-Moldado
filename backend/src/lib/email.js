import nodemailer from 'nodemailer';
import { httpError } from './http.js';
export async function sendRecoveryEmail(to, code) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (![SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM].every(Boolean)) throw httpError(503, 'EMAIL_NOT_CONFIGURED', 'O envio de e-mail não está configurado.');
  const transport = nodemailer.createTransport({ host: SMTP_HOST, port: Number(SMTP_PORT), secure: Number(SMTP_PORT) === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD } });
  await transport.sendMail({ from: SMTP_FROM, to, subject: 'Código de recuperação — Nook', text: `Seu código de recuperação é ${code}. Ele expira em 10 minutos. Se você não solicitou este código, ignore esta mensagem.` });
}
