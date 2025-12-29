import { Resend } from 'resend';
import { env } from '../config/env';
import { createLogger } from './logger';

const logger = createLogger('email');

// Lazy initialization to avoid crash if RESEND_API_KEY is not set
let resend: Resend | null = null;

const getResendClient = (): Resend | null => {
  if (!env.RESEND_API_KEY) {
    logger.warn('RESEND_API_KEY not configured, email sending is disabled');
    return null;
  }
  if (!resend) {
    resend = new Resend(env.RESEND_API_KEY);
  }
  return resend;
};

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export const sendEmail = async (options: EmailOptions): Promise<boolean> => {
  const client = getResendClient();
  
  if (!client) {
    logger.warn({ to: options.to, subject: options.subject }, 'Email not sent - RESEND_API_KEY not configured');
    return false;
  }

  try {
    const result = await client.emails.send({
      from: env.EMAIL_FROM,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });

    if (result.error) {
      logger.error({ error: result.error, to: options.to }, 'Failed to send email');
      return false;
    }

    logger.info({ to: options.to, subject: options.subject }, 'Email sent successfully');
    return true;
  } catch (error) {
    logger.error({ error, to: options.to }, 'Error sending email');
    return false;
  }
};

// Email Templates
export const sendVerificationEmail = async (email: string, token: string): Promise<boolean> => {
  const verificationUrl = `${env.API_BASE_URL}/auth/verify?token=${token}`;
  
  return sendEmail({
    to: email,
    subject: 'Подтвердите ваш email - MoyAI',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .button { display: inline-block; padding: 12px 24px; background-color: #6366f1; color: white; text-decoration: none; border-radius: 8px; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>Добро пожаловать в MoyAI! 🎬</h1>
            <p>Благодарим за регистрацию. Пожалуйста, подтвердите ваш email, нажав на кнопку ниже:</p>
            <p><a href="${verificationUrl}" class="button">Подтвердить email</a></p>
            <p>Или скопируйте эту ссылку в браузер:</p>
            <p>${verificationUrl}</p>
            <p>Ссылка действительна 24 часа.</p>
            <div class="footer">
              <p>С уважением,<br>Команда MoyAI</p>
            </div>
          </div>
        </body>
      </html>
    `,
    text: `Добро пожаловать в MoyAI! Подтвердите ваш email: ${verificationUrl}`,
  });
};

export const sendPasswordResetEmail = async (email: string, token: string): Promise<boolean> => {
  const resetUrl = `${env.API_BASE_URL}/auth/reset?token=${token}`;
  
  return sendEmail({
    to: email,
    subject: 'Сброс пароля - MoyAI',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .button { display: inline-block; padding: 12px 24px; background-color: #6366f1; color: white; text-decoration: none; border-radius: 8px; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>Сброс пароля</h1>
            <p>Вы запросили сброс пароля. Нажмите на кнопку ниже, чтобы создать новый пароль:</p>
            <p><a href="${resetUrl}" class="button">Сбросить пароль</a></p>
            <p>Или скопируйте эту ссылку в браузер:</p>
            <p>${resetUrl}</p>
            <p>Ссылка действительна 1 час.</p>
            <p>Если вы не запрашивали сброс пароля, проигнорируйте это письмо.</p>
            <div class="footer">
              <p>С уважением,<br>Команда MoyAI</p>
            </div>
          </div>
        </body>
      </html>
    `,
    text: `Сброс пароля MoyAI: ${resetUrl}`,
  });
};

export const sendVideoCompletedEmail = async (
  email: string,
  videoTitle: string,
  downloadUrl: string
): Promise<boolean> => {
  return sendEmail({
    to: email,
    subject: `Ваше видео готово! - ${videoTitle}`,
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .button { display: inline-block; padding: 12px 24px; background-color: #10b981; color: white; text-decoration: none; border-radius: 8px; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>Ваше видео готово! 🎉</h1>
            <p>Отличные новости! Генерация вашего видео "<strong>${videoTitle}</strong>" завершена.</p>
            <p><a href="${downloadUrl}" class="button">Скачать видео</a></p>
            <p>Ссылка для скачивания действительна 24 часа.</p>
            <div class="footer">
              <p>С уважением,<br>Команда MoyAI</p>
            </div>
          </div>
        </body>
      </html>
    `,
    text: `Ваше видео "${videoTitle}" готово! Скачать: ${downloadUrl}`,
  });
};
