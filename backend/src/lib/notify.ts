import fetch from 'node-fetch';

export async function sendEmail(to: string, subject: string, text: string) {
  if (!process.env.SENDGRID_API_KEY) {
    console.warn('SENDGRID_API_KEY missing; skipping email send');
    return;
  }
  const body = {
    personalizations: [{ to: [{ email: to }] }],
    from: { email: process.env.NOTIFY_FROM || 'no-reply@yourdomain.com' },
    subject,
    content: [{ type: 'text/plain', value: text }]
  };

  const resp = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`sendEmail failed ${resp.status} ${txt}`);
  }
}
