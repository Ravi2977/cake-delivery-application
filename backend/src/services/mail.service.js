const nodemailer = require('nodemailer');
const settings = require('./settings.service');

let cached = { key: '', transporter: null };

async function getTransporter() {
  const { smtp } = await settings.get('notification');
  if (!smtp.host || !smtp.user || !smtp.pass) return null;
  const key = JSON.stringify(smtp);
  if (cached.key !== key) {
    cached = {
      key,
      transporter: nodemailer.createTransport({
        host: smtp.host,
        port: Number(smtp.port) || 587,
        secure: Boolean(smtp.secure),
        auth: { user: smtp.user, pass: smtp.pass },
      }),
    };
  }
  return cached.transporter;
}

const escapeHtml = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Wrap a plain-text message in the branded email layout. */
async function renderLayout(subject, text) {
  const { general, theme } = await settings.getAll();
  const body = escapeHtml(text).replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" style="color:' + theme.primary + '">$1</a>').replace(/\n/g, '<br>');
  return `<!doctype html><html><body style="margin:0;background:${theme.background};font-family:Arial,Helvetica,sans-serif;color:#3b2a28">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
    <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden">
      <tr><td style="background:${theme.secondary};color:#fff;padding:20px 28px;font-size:20px;font-weight:bold">${escapeHtml(general.siteName)}</td></tr>
      <tr><td style="padding:28px"><h2 style="margin:0 0 14px;font-size:18px;color:${theme.primary}">${escapeHtml(subject)}</h2>
        <div style="font-size:15px;line-height:1.7">${body}</div></td></tr>
      <tr><td style="padding:16px 28px;background:#faf3ec;font-size:12px;color:#8a7570">${escapeHtml(general.address)} | ${escapeHtml(general.phone)}</td></tr>
    </table></td></tr></table></body></html>`;
}

/**
 * Send an email. Returns { status: 'sent' | 'skipped' | 'failed', error? } and never throws,
 * so a mail problem can never break an order.
 */
async function send({ to, subject, text }) {
  if (!to) return { status: 'skipped', error: 'No recipient email' };
  try {
    const transporter = await getTransporter();
    if (!transporter) return { status: 'skipped', error: 'SMTP is not configured' };
    const { smtp } = await settings.get('notification');
    await transporter.sendMail({
      from: `"${smtp.fromName || 'Bakery'}" <${smtp.fromEmail || smtp.user}>`,
      to,
      subject,
      text,
      html: await renderLayout(subject, text),
    });
    return { status: 'sent' };
  } catch (err) {
    return { status: 'failed', error: err.message };
  }
}

module.exports = { send };
