import nodemailer, { type Transporter } from 'nodemailer'
import { logoAttachment } from '@/lib/email-template'
import { logger } from '@/lib/logger'
import { hashIdentifier } from '@/lib/security-events'

// SMTP mail. In development without SMTP_HOST the mail is printed to the
// console (so OTP sign-in works locally); in production a missing SMTP config
// is an error - never silently drop a sign-in code. `html` is expected to be
// built with brandedShell() (src/lib/email-template.ts); the logo it references
// as cid:logo is attached here.
//
// Every mail leaves one log line (`mail.sent` / `mail.failed`), so "did it go out?" has an answer: `kind`
// (a short fixed label, never user data) and the hashed address. Never the address, subject or text -
// a sign-in code is in the subject. "sent" means the SMTP server accepted it, not that it was delivered.
// Failures are logged here; callers only decide whether they may fail (`.catch(() => {})`).

let transporter: Transporter | undefined

export async function sendMail({ kind, ...mail }: { kind: string; to: string; subject: string; text: string; html?: string }): Promise<void> {
  if (!process.env.SMTP_HOST && process.env.NODE_ENV !== 'production') {
    // Deliberate dev-only exception: codes are printed in the `pnpm dev` console and must never go through the log pipeline.
    console.info(`[mailer] (dev, not sent) to=${mail.to} subject="${mail.subject}"\n${mail.text}`)
    return
  }
  const trace = { kind, toHash: hashIdentifier(mail.to) }
  try {
    if (!process.env.SMTP_HOST) throw new Error('SMTP is not configured (SMTP_HOST missing)')
    // Pooled: bulk sends (registration approvals, stage advances) share a few connections instead of one each.
    transporter ??= nodemailer.createTransport({
      pool: true,
      maxConnections: 5,
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    })
    const info = await transporter.sendMail({
      from: process.env.MAIL_FROM || 'team1 Ecosystem Hub <hub@team1.network>',
      ...mail,
      attachments: mail.html ? [logoAttachment()] : undefined,
    })
    logger.info({ event: 'mail.sent', ...trace, messageId: info.messageId }, 'mail')
  } catch (err) {
    logger.error({ err, event: 'mail.failed', ...trace }, 'mail')
    throw err
  }
}
