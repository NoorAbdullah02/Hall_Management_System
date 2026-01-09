const BREVO_API_KEY = process.env.BREVO_API_KEY || '';
const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

export interface EmailOptions {
    to: string | string[];
    subject: string;
    htmlContent: string;
    textContent?: string;
    senderName?: string;
    senderEmail?: string;
}

export interface EmailResult {
    success: boolean;
    messageId?: string;
    error?: string;
}

export async function sendEmail(options: EmailOptions): Promise<EmailResult> {
    const {
        to,
        subject,
        htmlContent,
        textContent,
        senderName = 'Hall Management System',
        senderEmail = 'noreply@hallmanagement.com',
    } = options;

    // If no API key, log and return mock success
    if (!BREVO_API_KEY) {
        console.log('📧 [MOCK EMAIL] Would send email:', { to, subject });
        return { success: true, messageId: 'mock-' + Date.now() };
    }

    const recipients = Array.isArray(to) ? to : [to];

    try {
        const response = await fetch(BREVO_API_URL, {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json',
                'api-key': BREVO_API_KEY,
            },
            body: JSON.stringify({
                sender: { name: senderName, email: senderEmail },
                to: recipients.map(email => ({ email })),
                subject,
                htmlContent,
                textContent: textContent || htmlContent.replace(/<[^>]*>/g, ''),
            }),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Failed to send email');
        }

        const result = await response.json();
        return { success: true, messageId: result.messageId };
    } catch (error) {
        console.error('Brevo email error:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
        };
    }
}

// Pre-built email templates
export function mealScanConfirmationEmail(studentName: string, mealType: string, date: string) {
    return {
        subject: `Meal Scanned: ${mealType} - ${date}`,
        htmlContent: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #e2e8f0; }
          .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
          .card { background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border: 1px solid #334155; border-radius: 16px; padding: 32px; }
          .title { font-size: 24px; font-weight: bold; color: #22d3ee; margin-bottom: 16px; }
          .meal { font-size: 20px; color: #a5f3fc; text-transform: capitalize; }
          .date { color: #94a3b8; margin-top: 8px; }
          .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #334155; color: #64748b; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="card">
            <div class="title">✅ Meal Confirmed</div>
            <p>Hello <strong>${studentName}</strong>,</p>
            <p>Your meal has been successfully recorded:</p>
            <p class="meal">🍽️ ${mealType}</p>
            <p class="date">📅 ${date}</p>
            <div class="footer">
              Hall Management System - Automated Notification
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
    };
}

export function paymentApprovalEmail(studentName: string, amount: number, month: string, status: 'verified' | 'rejected') {
    const statusColor = status === 'verified' ? '#22c55e' : '#ef4444';
    const statusIcon = status === 'verified' ? '✅' : '❌';

    return {
        subject: `Payment ${status === 'verified' ? 'Approved' : 'Rejected'} - ${month}`,
        htmlContent: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #e2e8f0; }
          .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
          .card { background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border: 1px solid #334155; border-radius: 16px; padding: 32px; }
          .title { font-size: 24px; font-weight: bold; margin-bottom: 16px; color: ${statusColor}; }
          .amount { font-size: 28px; font-weight: bold; color: #22d3ee; }
          .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #334155; color: #64748b; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="card">
            <div class="title">${statusIcon} Payment ${status === 'verified' ? 'Approved' : 'Rejected'}</div>
            <p>Hello <strong>${studentName}</strong>,</p>
            <p>Your payment for <strong>${month}</strong> has been ${status}:</p>
            <p class="amount">৳${amount}</p>
            ${status === 'rejected' ? '<p style="color: #f87171;">Please contact the admin for more details.</p>' : ''}
            <div class="footer">
              Hall Management System - Automated Notification
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
    };
}

export function complaintStatusEmail(studentName: string, complaintTitle: string, status: string, adminNotes?: string) {
    return {
        subject: `Complaint Update: ${complaintTitle}`,
        htmlContent: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #e2e8f0; }
          .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
          .card { background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border: 1px solid #334155; border-radius: 16px; padding: 32px; }
          .title { font-size: 24px; font-weight: bold; color: #22d3ee; margin-bottom: 16px; }
          .status { display: inline-block; padding: 8px 16px; border-radius: 8px; background: #334155; color: #a5f3fc; text-transform: uppercase; font-size: 14px; font-weight: bold; }
          .notes { margin-top: 16px; padding: 16px; background: #1e293b; border-radius: 8px; color: #94a3b8; }
          .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #334155; color: #64748b; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="card">
            <div class="title">📋 Complaint Update</div>
            <p>Hello <strong>${studentName}</strong>,</p>
            <p>Your complaint "<strong>${complaintTitle}</strong>" has been updated:</p>
            <p><span class="status">${status}</span></p>
            ${adminNotes ? `<div class="notes"><strong>Admin Notes:</strong><br/>${adminNotes}</div>` : ''}
            <div class="footer">
              Hall Management System - Automated Notification
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
    };
}
