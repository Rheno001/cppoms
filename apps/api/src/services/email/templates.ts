/**
 * Branded HTML email templates matching the CPPOMS frontend design tokens:
 * - primary:       #84BD5A
 * - primary-hover: #72ab49
 * - primary-light: #eef6e7
 * - surface:       #ffffff
 * - background:    #f4f6f8
 * - ink:           #1f2937
 * - muted:         #6b7280
 * - border:        #e5e7eb
 */

export interface EmailCtaButton {
  label: string;
  url: string;
  variant?: 'primary' | 'secondary';
}

export interface EmailDetailRow {
  label: string;
  value: string;
}

export function renderEmailLayout(input: {
  badge?: string;
  title: string;
  greeting?: string;
  intro: string;
  details?: EmailDetailRow[];
  highlightBox?: string;
  buttons?: EmailCtaButton[];
  footerNote?: string;
}): string {
  const detailsHtml =
    input.details && input.details.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0;border:1px solid #e5e7eb;border-radius:10px;border-collapse:separate;overflow:hidden;">
          ${input.details
            .map(
              (d, idx) => `<tr>
                <td style="padding:10px 14px;font-size:12px;font-weight:600;color:#6b7280;background-color:#f9fafb;width:36%;${
                  idx > 0 ? 'border-top:1px solid #e5e7eb;' : ''
                }">${escapeHtml(d.label)}</td>
                <td style="padding:10px 14px;font-size:13px;font-weight:500;color:#1f2937;background-color:#ffffff;${
                  idx > 0 ? 'border-top:1px solid #e5e7eb;' : ''
                }">${escapeHtml(d.value)}</td>
              </tr>`
            )
            .join('')}
        </table>`
      : '';

  const highlightHtml = input.highlightBox
    ? `<div style="margin:16px 0;padding:12px 16px;background-color:#eef6e7;border-left:4px solid #84BD5A;border-radius:8px;color:#1f2937;font-size:13px;line-height:1.5;">
        ${escapeHtml(input.highlightBox)}
      </div>`
    : '';

  const buttonsHtml =
    input.buttons && input.buttons.length > 0
      ? `<div style="margin:24px 0 8px 0;">
          ${input.buttons
            .map((btn) => {
              const isSecondary = btn.variant === 'secondary';
              return `<a href="${escapeHtml(btn.url)}" style="display:inline-block;margin:0 8px 8px 0;padding:11px 20px;border-radius:8px;font-size:13px;font-weight:600;text-decoration:none;${
                isSecondary
                  ? 'background-color:#ffffff;color:#1f2937;border:1px solid #e5e7eb;'
                  : 'background-color:#84BD5A;color:#ffffff;border:1px solid #84BD5A;'
              }">${escapeHtml(btn.label)}</a>`;
            })
            .join('')}
        </div>`
      : '';

  const badgeHtml = input.badge
    ? `<span style="display:inline-block;margin-bottom:10px;padding:4px 10px;border-radius:9999px;background-color:#eef6e7;color:#3f6212;font-size:11px;font-weight:600;letter-spacing:0.02em;">
        ${escapeHtml(input.badge)}
      </span>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(input.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f8;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f2937;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f8;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
          <!-- Brand Header -->
          <tr>
            <td style="background-color:#84BD5A;padding:18px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="font-size:16px;font-weight:700;color:#ffffff;letter-spacing:-0.01em;">
                    CPPOMS
                  </td>
                  <td align="right" style="font-size:11px;font-weight:500;color:#eef6e7;">
                    CPP Abuja Office Operations
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:28px 24px;">
              ${badgeHtml}
              <h1 style="margin:0 0 12px 0;font-size:18px;font-weight:700;color:#1f2937;line-height:1.35;">
                ${escapeHtml(input.title)}
              </h1>
              ${
                input.greeting
                  ? `<p style="margin:0 0 10px 0;font-size:14px;color:#1f2937;">${escapeHtml(input.greeting)}</p>`
                  : ''
              }
              <p style="margin:0 0 16px 0;font-size:14px;color:#4b5563;line-height:1.6;">
                ${escapeHtml(input.intro)}
              </p>
              ${detailsHtml}
              ${highlightHtml}
              ${buttonsHtml}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:16px 24px;background-color:#f9fafb;border-top:1px solid #e5e7eb;font-size:11px;color:#6b7280;line-height:1.5;">
              ${escapeHtml(
                input.footerNote ??
                  'You can reply directly to this email to confirm, or use the action buttons above.'
              )}
              <br />
              © ${new Date().getFullYear()} CPP Abuja Office Operations System &amp; Aurum Tennis Foundation
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderActionConfirmationPage(input: {
  success: boolean;
  title: string;
  message: string;
  appUrl: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(input.title)} — CPPOMS</title>
</head>
<body style="margin:0;padding:40px 16px;background-color:#f4f6f8;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f2937;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
    <div style="background:${input.success ? '#84BD5A' : '#dc2626'};padding:16px 24px;color:#ffffff;font-weight:700;font-size:15px;">
      CPPOMS — ${input.success ? 'Action Confirmed' : 'Action Error'}
    </div>
    <div style="padding:24px;">
      <h2 style="margin:0 0 10px 0;font-size:18px;color:#1f2937;">${escapeHtml(input.title)}</h2>
      <p style="margin:0 0 20px 0;font-size:14px;color:#4b5563;line-height:1.6;">${escapeHtml(input.message)}</p>
      <a href="${escapeHtml(input.appUrl)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#84BD5A;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;">
        Open CPPOMS Dashboard
      </a>
    </div>
  </div>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
