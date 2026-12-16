// Sends email through SMTP. When SMTP is not set up (normal during
// development) each email is saved as an HTML file in storage/outbox instead.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { getSettings } from './settings.js';

const OUTBOX = path.resolve('storage/outbox');

const transport = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null;

export const isSmtpConfigured = () => Boolean(transport);

export const escapeHtml = (text) =>
  String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const layout = (heading, body) => `<!doctype html>
<html lang="en"><body style="margin:0;background:#f7f1e3;font-family:Arial,sans-serif;color:#34211c">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
  <p style="font-family:Georgia,serif;font-size:24px;letter-spacing:4px;color:#430005;margin:0 0 20px">VINT</p>
  <div style="background:#ffffff;border:1px solid #e6dccb;border-radius:12px;padding:28px">
    <h1 style="font-family:Georgia,serif;font-size:22px;color:#430005;margin:0 0 16px">${escapeHtml(heading)}</h1>
    ${body}
  </div>
  <p style="font-size:12px;color:#6f5c53;margin:20px 0 0">VINT Wine, Avissawella, Sri Lanka. For customers aged 21 and over.</p>
</div></body></html>`;

export const button = (url, label) =>
  `<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="background:#430005;color:#f7f1e3;padding:12px 22px;border-radius:8px;text-decoration:none">${escapeHtml(label)}</a></p>`;

/**
 * Sends one email. A mail problem is logged but never thrown, because an
 * order must not fail just because the email server is down.
 */
export async function sendMail({ to, subject, heading, body, required = false, replyTo }) {
  try {
    const settings = await getSettings('email.');
    if (!required && settings['email.enabled'] !== 'true') return { status: 'DISABLED' };
    const html = layout(heading, body);
    if (transport) {
      await transport.sendMail({
        from: { name: settings['email.fromName'], address: env.SMTP_USER ?? 'no-reply@localhost' },
        to, subject, html, replyTo,
      });
      return { status: 'SENT' };
    }
    if (env.isProduction) {
      console.error(`Email "${subject}" was not sent: SMTP is not configured.`);
      return { status: 'FAILED' };
    }
    if (!env.isTest) {
      await mkdir(OUTBOX, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const file = path.join(OUTBOX, `${stamp}_${to.replace(/[^a-z0-9.@-]/gi, '_')}.html`);
      await writeFile(file, `<!-- To: ${escapeHtml(to)} | Subject: ${escapeHtml(subject)} -->\n${html}`);
      console.log(`Email saved to storage/outbox (SMTP is not set up): ${subject}`);
    }
    return { status: 'SAVED' };
  } catch (error) {
    console.error(`Email "${subject}" could not be sent:`, error.message);
    return { status: 'FAILED' };
  }
}
