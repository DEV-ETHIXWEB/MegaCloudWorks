/// <reference types="node" />

export const config = { runtime: 'edge' }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SITE_URL = 'https://www.megacloudworks.com/'

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

/** Fires one SMTP2GO send and reports whether SMTP2GO actually accepted it
 *  (checks the real per-message accept count, not just HTTP 200). */
async function sendViaSmtp2go(
  apiKey: string,
  payload: { to: string[]; sender: string; reply_to?: string; subject: string; html_body: string; text_body: string },
): Promise<{ ok: true } | { ok: false; status: number; data: unknown }> {
  const res = await fetch('https://api.smtp2go.com/v3/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ api_key: apiKey, ...payload }),
  })
  const data = (await res.json()) as { data?: { succeeded?: number } }
  if (!res.ok || !data?.data?.succeeded) {
    return { ok: false, status: res.status, data }
  }
  return { ok: true }
}

/* ------------------------------------------------------------------ *
 * Email template
 *
 * Table-based HTML so it renders consistently in Outlook desktop (which
 * uses Word's rendering engine and ignores most modern CSS/flexbox), Gmail,
 * and Apple Mail alike. No external assets: the wordmark is styled text,
 * not an image, so there is nothing that can fail to load. Every color
 * below is the site's own brand token, inlined, since email clients strip
 * <style> blocks and CSS custom properties unpredictably.
 * ------------------------------------------------------------------ */

const BRAND = '#f5333b'
const INK = '#101014'
const INK_SOFT = '#56575f'
const INK_FAINT = '#63646a'
const PAPER = '#ffffff'
const PAPER_2 = '#f7f7f8'
const LINE = '#e6e6e9'

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

function wordmark() {
  // the site's own header lockup (cloud mark + wordmark, one image), rasterized
  // from public/logo-resized.svg — SVG has unreliable support in Outlook
  // desktop, so email uses a PNG export of the exact same artwork instead
  return `<img src="${SITE_URL}logo-email.png" width="170" height="23" alt="MegaCloudWorks" style="display:block;width:170px;height:23px;">`
}

function emailShell(opts: { preheader: string; body: string }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>MegaCloudWorks</title>
</head>
<body style="margin:0;padding:0;background-color:${PAPER_2};font-family:${FONT_STACK};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(opts.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${PAPER_2};padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:${PAPER};border:1px solid ${LINE};border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px;border-bottom:1px solid ${LINE};">
              ${wordmark()}
            </td>
          </tr>
          ${opts.body}
          <tr>
            <td style="padding:24px 32px;background-color:${PAPER_2};border-top:1px solid ${LINE};">
              <p style="margin:0;font-family:${FONT_STACK};font-size:13px;font-weight:700;color:${INK};">MegaCloudWorks</p>
              <p style="margin:4px 0 0;font-family:${FONT_STACK};font-size:12px;color:${INK_FAINT};">
                <a href="mailto:hello@megacloudworks.com" style="color:${INK_FAINT};text-decoration:none;">hello@megacloudworks.com</a>
                &nbsp;&middot;&nbsp;
                <a href="${SITE_URL}" style="color:${INK_FAINT};text-decoration:none;">megacloudworks.com</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function infoRow(label: string, value: string) {
  return `<tr>
    <td style="padding:10px 0;border-bottom:1px solid ${LINE};">
      <p style="margin:0 0 2px;font-family:${FONT_STACK};font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${INK_FAINT};">${label}</p>
      <p style="margin:0;font-family:${FONT_STACK};font-size:14px;color:${INK};word-break:break-word;">${value}</p>
    </td>
  </tr>`
}

function buildLeadEmailHtml(name: string, email: string, subject: string, message: string) {
  const safeName = escapeHtml(name)
  const safeEmail = escapeHtml(email)
  const safeSubject = escapeHtml(subject)
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br>')

  const body = `
    <tr>
      <td style="padding:32px;">
        <p style="margin:0 0 8px;font-family:${FONT_STACK};font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:${BRAND};">New website inquiry</p>
        <h1 style="margin:0 0 12px;font-family:${FONT_STACK};font-size:22px;font-weight:800;letter-spacing:-0.02em;color:${INK};">New contact form submission</h1>
        <p style="margin:0 0 24px;font-family:${FONT_STACK};font-size:14px;line-height:1.6;color:${INK_SOFT};">A new inquiry has been submitted through the MegaCloudWorks website.</p>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${PAPER_2};border:1px solid ${LINE};border-radius:12px;padding:16px 20px;margin:0 0 20px;">
          ${infoRow('Name', safeName)}
          ${infoRow('Email', safeEmail)}
          ${infoRow('Subject', safeSubject)}
        </table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${PAPER};border:1px solid ${LINE};border-radius:12px;padding:16px 20px;margin:0 0 24px;">
          <tr>
            <td>
              <p style="margin:0 0 8px;font-family:${FONT_STACK};font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${INK_FAINT};">Message</p>
              <p style="margin:0;font-family:${FONT_STACK};font-size:14px;line-height:1.65;color:${INK};">${safeMessage}</p>
            </td>
          </tr>
        </table>

        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="border-radius:10px;background-color:${BRAND};">
              <a href="mailto:${encodeURIComponent(email)}" style="display:inline-block;padding:12px 22px;font-family:${FONT_STACK};font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">Reply to ${safeName}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:0 32px 28px;">
        <p style="margin:0;font-family:${FONT_STACK};font-size:12px;color:${INK_FAINT};">This message was generated from the MegaCloudWorks website contact form.</p>
      </td>
    </tr>`

  return emailShell({ preheader: `A new contact form submission has been received from ${name}.`, body })
}

function buildLeadEmailText(name: string, email: string, subject: string, message: string) {
  return `New website inquiry\n\nName: ${name}\nEmail: ${email}\nSubject: ${subject}\n\nMessage:\n${message}\n\n---\nReply directly to this email to respond to ${name}.\nThis message was generated from the MegaCloudWorks website contact form.`
}

// the visitor copy goes to whatever address was typed into the form, so it
// carries only fixed text plus a validated first name; echoing the subject or
// message would let anyone use this domain to send their own text to a stranger
const FIRST_NAME_RE = /^[A-Za-z\u00C0-\u024F' -]{1,40}$/

function safeFirstName(name: string): string | null {
  const first = name.split(/\s+/)[0] ?? ''
  return FIRST_NAME_RE.test(first) ? first : null
}

function buildConfirmationEmailHtml(name: string) {
  const firstName = safeFirstName(name)
  const greeting = firstName ? `Thanks for reaching out, ${escapeHtml(firstName)}.` : 'Thanks for reaching out.'

  const body = `
    <tr>
      <td style="padding:32px;">
        <p style="margin:0 0 8px;font-family:${FONT_STACK};font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:${BRAND};">Message received</p>
        <h1 style="margin:0 0 12px;font-family:${FONT_STACK};font-size:22px;font-weight:800;letter-spacing:-0.02em;color:${INK};">${greeting}</h1>
        <p style="margin:0 0 24px;font-family:${FONT_STACK};font-size:14px;line-height:1.65;color:${INK_SOFT};">
          Thank you for contacting MegaCloudWorks. We've successfully received your message and our team will review it shortly.
          Someone from our team will get back to you as soon as possible.
        </p>

        <p style="margin:0 0 24px;font-family:${FONT_STACK};font-size:14px;line-height:1.65;color:${INK_SOFT};">We appreciate you getting in touch and look forward to speaking with you.</p>

        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="border-radius:10px;background-color:${INK};">
              <a href="${SITE_URL}" style="display:inline-block;padding:12px 22px;font-family:${FONT_STACK};font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">Visit MegaCloudWorks</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:0 32px 28px;">
        <p style="margin:0;font-family:${FONT_STACK};font-size:12px;color:${INK_FAINT};">You received this email because you submitted the contact form on the MegaCloudWorks website.</p>
      </td>
    </tr>`

  return emailShell({ preheader: "Thanks for reaching out to MegaCloudWorks. We've received your message.", body })
}

function buildConfirmationEmailText(name: string) {
  const firstName = safeFirstName(name)
  const greeting = firstName ? `Thanks for reaching out, ${firstName}.` : 'Thanks for reaching out.'
  return `${greeting}\n\nThank you for contacting MegaCloudWorks.\n\nWe've received your message and our team will review it and get back to you as soon as possible.\n\nWe appreciate you getting in touch and look forward to speaking with you.\n\nMegaCloudWorks\nhello@megacloudworks.com\n${SITE_URL}`
}

/* ------------------------------------------------------------------ *
 * Abuse limits
 *
 * Best-effort per-IP limit kept in memory: it resets when the function
 * instance recycles, which is fine for stopping a single source from
 * hammering the form. Vercel sets x-forwarded-for / x-real-ip itself.
 * ------------------------------------------------------------------ */

const RATE_LIMIT = 5
const RATE_WINDOW_MS = 10 * 60 * 1000
const hits = new Map<string, number[]>()

function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')
  const first = fwd ? fwd.split(',')[0].trim() : ''
  return first || req.headers.get('x-real-ip') || 'unknown'
}

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS)
  if (recent.length >= RATE_LIMIT) {
    hits.set(ip, recent)
    return true
  }
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) {
    for (const [key, times] of hits) {
      if (times.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(key)
    }
  }
  return false
}

const LIMITS = { name: 200, email: 254, subject: 300, message: 10000 }

function str(v: unknown): string | null {
  if (v === undefined || v === null) return ''
  return typeof v === 'string' ? v : null
}

export default async function handler(req: Request) {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 })
  }

  const ip = clientIp(req)
  if (ip !== 'unknown' && isRateLimited(ip)) {
    return new Response(JSON.stringify({ error: 'Too many requests. Please try again later.' }), { status: 429 })
  }

  let body: Record<string, unknown>
  try {
    const parsed: unknown = await req.json()
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object')
    body = parsed as Record<string, unknown>
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request body' }), { status: 400 })
  }

  const rawName = str(body.name)
  const rawEmail = str(body.email)
  const rawSubject = str(body.subject)
  const rawMessage = str(body.message)
  const honeypot = str(body.hp_field)
  if (rawName === null || rawEmail === null || rawSubject === null || rawMessage === null || honeypot === null) {
    return new Response(JSON.stringify({ error: 'Invalid form data' }), { status: 400 })
  }

  // hidden field real visitors never see; only bots fill it
  if (honeypot !== '') {
    return new Response(JSON.stringify({ error: 'Invalid form data' }), { status: 400 })
  }

  const name = rawName.trim()
  const email = rawEmail.trim()
  const subject = rawSubject.trim()
  const message = rawMessage.trim()

  if (
    name.length < 2 ||
    name.length > LIMITS.name ||
    email.length > LIMITS.email ||
    !EMAIL_RE.test(email) ||
    subject.length < 2 ||
    subject.length > LIMITS.subject ||
    message.length < 10 ||
    message.length > LIMITS.message
  ) {
    return new Response(JSON.stringify({ error: 'Invalid form data' }), { status: 400 })
  }

  const apiKey = process.env.SMTP2GO_API_KEY
  const toEmail = process.env.CONTACT_TO_EMAIL
  const fromEmail = process.env.CONTACT_FROM_EMAIL
  if (!apiKey || !toEmail || !fromEmail) {
    console.error('Missing SMTP2GO_API_KEY, CONTACT_TO_EMAIL, or CONTACT_FROM_EMAIL')
    return new Response(JSON.stringify({ error: 'Server is not configured to send email' }), { status: 500 })
  }

  try {
    // the business notification is the critical send: the visitor only sees
    // success once this lead has actually reached hello@megacloudworks.com
    const leadResult = await sendViaSmtp2go(apiKey, {
      to: [toEmail],
      sender: fromEmail,
      reply_to: email,
      subject: `New Website Inquiry — ${subject.replace(/[\r\n]+/g, ' ')}`,
      html_body: buildLeadEmailHtml(name, email, subject, message),
      text_body: buildLeadEmailText(name, email, subject, message),
    })

    if (leadResult.ok === false) {
      console.error('SMTP2GO lead send failed', leadResult.status, leadResult.data)
      return new Response(JSON.stringify({ error: 'Failed to send message' }), { status: 502 })
    }

    // the customer confirmation is best-effort: the lead is already in the
    // business's inbox, so a failure here must not fail the request and
    // send the visitor back to resubmit (which would create a duplicate lead)
    try {
      const confirmationResult = await sendViaSmtp2go(apiKey, {
        to: [email],
        sender: fromEmail,
        reply_to: fromEmail,
        subject: 'We received your message | MegaCloudWorks',
        html_body: buildConfirmationEmailHtml(name),
        text_body: buildConfirmationEmailText(name),
      })

      if (confirmationResult.ok === false) {
        console.error('SMTP2GO customer confirmation failed', confirmationResult.status, confirmationResult.data)
      }
    } catch (err) {
      console.error('SMTP2GO customer confirmation request error', err)
    }

    return new Response(JSON.stringify({ ok: true }), { status: 200 })
  } catch (err) {
    console.error('SMTP2GO request error', err)
    return new Response(JSON.stringify({ error: 'Failed to send message' }), { status: 502 })
  }
}
