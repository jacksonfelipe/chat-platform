"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = sendEmail;
const node_fetch_1 = __importDefault(require("node-fetch"));
async function sendEmail(to, subject, text) {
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
    const resp = await (0, node_fetch_1.default)('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(`sendEmail failed ${resp.status} ${txt}`);
    }
}
