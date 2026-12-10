import nodemailer from 'nodemailer';
import { convert as htmlToText } from 'html-to-text';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SMTP_TIMEOUTS = {
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isEmailConfigured() {
  if (env.isProduction) {
    return Boolean(env.emailUsername && env.emailPassword);
  }
  return Boolean(
    (env.mailtrapUser && env.mailtrapPass) || (env.emailUsername && env.emailPassword)
  );
}

export default class Email {
  constructor(user, url = '', extraData = {}) {
    this.to = user.email;
    this.firstName = user.name ? user.name.trim().split(/\s+/)[0] : 'there';
    this.url = url;
    this.appName = env.appName || 'MeetFlow';
    this.from = `${this.appName} <${env.emailFrom || 'noreply@meetflow.app'}>`;
    this.extraData = extraData;
  }

  newTransport() {
    if (env.isProduction) {
      if (!env.emailUsername || !env.emailPassword) {
        throw new AppError(
          'Production email credentials (EMAIL_USERNAME, EMAIL_PASSWORD) are not configured.',
          500
        );
      }

      return nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: env.emailUsername,
          pass: env.emailPassword,
        },
        pool: true,
        maxConnections: 1,
        rateLimit: true,
        ...SMTP_TIMEOUTS,
      });
    }

    if (env.mailtrapUser && env.mailtrapPass) {
      return nodemailer.createTransport({
        host: env.mailtrapHost || 'sandbox.smtp.mailtrap.io',
        port: Number(env.mailtrapPort) || 587,
        secure: false,
        auth: {
          user: env.mailtrapUser,
          pass: env.mailtrapPass,
        },
        ...SMTP_TIMEOUTS,
      });
    }

    if (env.emailUsername && env.emailPassword) {
      return nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: env.emailUsername,
          pass: env.emailPassword,
        },
        ...SMTP_TIMEOUTS,
      });
    }

    throw new AppError(
      'Email service is not configured. Set MAILTRAP_USER/MAILTRAP_PASS (or EMAIL_USERNAME/EMAIL_PASSWORD) in server/.env.',
      500
    );
  }

  getHtml(templateName) {
    const templatePath = path.join(__dirname, '../views/email', `${templateName}.html`);
    if (!fs.existsSync(templatePath)) {
      throw new Error(`Email template not found: ${templatePath}`);
    }

    let html = fs.readFileSync(templatePath, 'utf-8');

    html = html
      .replace(/{{firstName}}/g, escapeHtml(this.firstName))
      .replace(/{{url}}/g, escapeHtml(this.url))
      .replace(/{{appName}}/g, escapeHtml(this.appName))
      .replace(/{{logoUrl}}/g, escapeHtml(this.extraData.logoUrl || ''));

    for (const [key, value] of Object.entries(this.extraData)) {
      const regex = new RegExp(`{{${key}}}`, 'g');
      html = html.replace(regex, escapeHtml(value));
    }

    return html;
  }

  async send(templateName, subject) {
    const html = this.getHtml(templateName);

    const mailOptions = {
      from: this.from,
      to: this.to,
      subject,
      html,
      text: htmlToText(html, { wordwrap: 130 }),
    };

    const transport = this.newTransport();
    try {
      return await transport.sendMail(mailOptions);
    } catch (err) {
      console.error('[Email] SMTP error:', err.message);
      throw err;
    } finally {
      if (!env.isProduction && typeof transport?.close === 'function') {
        transport.close();
      }
    }
  }

  async sendPasswordReset() {
    await this.send('passwordReset', `Password Reset for ${this.appName}`);
  }

  async sendWelcome() {
    await this.send('welcome', `Welcome to ${this.appName}`);
  }
}
