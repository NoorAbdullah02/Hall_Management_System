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

export function registrationConfirmationEmail(userName: string, email: string, role: string) {
  return {
    subject: 'Welcome to Hall Management System',
    htmlContent: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #e2e8f0; }
          .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
          .card { background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border: 1px solid #334155; border-radius: 16px; padding: 32px; }
          .title { font-size: 28px; font-weight: bold; color: #22d3ee; margin-bottom: 16px; }
          .role-badge { display: inline-block; padding: 8px 16px; border-radius: 8px; background: #06b6d4; color: #0f172a; font-weight: bold; text-transform: capitalize; }
          .creds { margin-top: 20px; padding: 16px; background: #1e293b; border-radius: 8px; font-family: monospace; }
          .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #334155; color: #64748b; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="card">
            <div class="title">🎉 Welcome ${userName}!</div>
            <p>Hello <strong>${userName}</strong>,</p>
            <p>Your account has been successfully created in the Hall Management System.</p>
            <p>Your Role: <span class="role-badge">${role}</span></p>
            <div class="creds">
              <strong>Email:</strong> ${email}<br/>
              <strong>Status:</strong> Active ✅
            </div>
            <p style="margin-top: 20px;">You can now log in to the system and access all your features. If you have any questions, please contact the admin.</p>
            <div class="footer">
              Hall Management System - Welcome Email
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
  };
}

export function roomAssignmentEmail(studentName: string, roomNumber: string, hallName: string, floorName: string) {
  return {
    subject: `Room Assignment Confirmed - ${roomNumber}`,
    htmlContent: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #e2e8f0; }
          .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
          .card { background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border: 1px solid #334155; border-radius: 16px; padding: 32px; }
          .title { font-size: 24px; font-weight: bold; color: #22d3ee; margin-bottom: 16px; }
          .room-info { margin: 20px 0; padding: 16px; background: #1e293b; border-radius: 8px; }
          .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #334155; }
          .info-row:last-child { border-bottom: none; }
          .label { color: #94a3b8; }
          .value { color: #22d3ee; font-weight: bold; }
          .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #334155; color: #64748b; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="card">
            <div class="title">🏠 Room Assignment</div>
            <p>Hello <strong>${studentName}</strong>,</p>
            <p>Your room has been successfully assigned!</p>
            <div class="room-info">
              <div class="info-row">
                <span class="label">🚪 Room Number:</span>
                <span class="value">${roomNumber}</span>
              </div>
              <div class="info-row">
                <span class="label">🏢 Hall:</span>
                <span class="value">${hallName}</span>
              </div>
              <div class="info-row">
                <span class="label">📍 Floor:</span>
                <span class="value">${floorName}</span>
              </div>
            </div>
            <p style="margin-top: 20px;">Please report to your assigned room as per the schedule. If you have any issues, contact the floor admin.</p>
            <div class="footer">
              Hall Management System - Room Assignment
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
  };
}

export function complaintReceivedEmail(studentName: string, complaintTitle: string, complaintId: string, ticketNumber: string) {
  return {
    subject: `Complaint Received - Ticket #${ticketNumber}`,
    htmlContent: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #e2e8f0; }
          .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
          .card { background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border: 1px solid #334155; border-radius: 16px; padding: 32px; }
          .title { font-size: 24px; font-weight: bold; color: #22d3ee; margin-bottom: 16px; }
          .ticket { display: inline-block; padding: 8px 16px; border-radius: 8px; background: #1e293b; color: #a5f3fc; font-family: monospace; font-weight: bold; }
          .info { margin: 20px 0; padding: 16px; background: #1e293b; border-radius: 8px; }
          .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #334155; color: #64748b; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="card">
            <div class="title">📝 Complaint Received</div>
            <p>Hello <strong>${studentName}</strong>,</p>
            <p>We have received your complaint. Here are your details:</p>
            <div class="info">
              <p><strong>Ticket Number:</strong> <span class="ticket">#${ticketNumber}</span></p>
              <p><strong>Title:</strong> ${complaintTitle}</p>
              <p><strong>Status:</strong> <span style="color: #fbbf24;">Pending Review</span></p>
            </div>
            <p>Our admin team will review your complaint and get back to you soon. You can track the status using your ticket number.</p>
            <div class="footer">
              Hall Management System - Complaint Tracking
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
  };
}

export function noticePublishedEmail(recipientName: string, noticeTitle: string, noticeContent: string, hallName?: string) {
  return {
    subject: `📢 New Notice: ${noticeTitle}`,
    htmlContent: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #e2e8f0; }
          .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
          .card { background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border: 1px solid #334155; border-radius: 16px; padding: 32px; }
          .title { font-size: 24px; font-weight: bold; color: #22d3ee; margin-bottom: 16px; }
          .notice { margin: 20px 0; padding: 16px; background: #1e293b; border-left: 4px solid #22d3ee; border-radius: 8px; }
          .notice-title { font-size: 18px; font-weight: bold; color: #a5f3fc; margin-bottom: 12px; }
          .notice-content { color: #e2e8f0; line-height: 1.6; }
          .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #334155; color: #64748b; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="card">
            <div class="title">📢 New Notice</div>
            <p>Hello <strong>${recipientName}</strong>,</p>
            <p>${hallName ? `A new notice has been posted in <strong>${hallName}</strong>:` : 'A new global notice has been posted:'}</p>
            <div class="notice">
              <div class="notice-title">${noticeTitle}</div>
              <div class="notice-content">${noticeContent.replace(/\n/g, '<br/>')}</div>
            </div>
            <p>Please check the Notice Board for more details.</p>
            <div class="footer">
              Hall Management System - Notice Broadcast
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
  };
}

export function paymentReminderEmail(studentName: string, amount: number, month: string, dueDate: string) {
  return {
    subject: `Payment Reminder - ${month}`,
    htmlContent: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #0f172a; color: #e2e8f0; }
          .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
          .card { background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border: 1px solid #334155; border-radius: 16px; padding: 32px; }
          .title { font-size: 24px; font-weight: bold; color: #fbbf24; margin-bottom: 16px; }
          .amount { font-size: 32px; font-weight: bold; color: #22d3ee; margin: 20px 0; }
          .due-date { padding: 12px; background: #1e293b; border-radius: 8px; color: #94a3b8; }
          .info { margin-top: 20px; padding: 16px; background: #1e293b; border-left: 4px solid #fbbf24; border-radius: 8px; }
          .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #334155; color: #64748b; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="card">
            <div class="title">⏰ Payment Reminder</div>
            <p>Hello <strong>${studentName}</strong>,</p>
            <p>This is a reminder about your pending payment for <strong>${month}</strong>:</p>
            <div class="amount">৳${amount}</div>
            <div class="due-date">
              <strong>📅 Due Date:</strong> ${dueDate}
            </div>
            <div class="info">
              <p>Please submit your payment before the due date to avoid late charges. You can make the payment through the payment portal in your dashboard.</p>
            </div>
            <p style="color: #f87171;">If you have already paid, please disregard this email.</p>
            <div class="footer">
              Hall Management System - Payment Reminder
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
  };
}
