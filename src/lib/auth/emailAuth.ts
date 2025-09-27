import sgMail from '@sendgrid/mail';
import crypto from 'crypto';

export interface EmailUser {
  email: string;
  userId: string;
  isVerified: boolean;
  hashedEmail: string;
}

export interface OTPSession {
  email: string;
  code: string;
  expiresAt: number;
  attempts: number;
  isUsed: boolean;
}

class EmailAuthService {
  private otpSessions = new Map<string, OTPSession>();
  private maxAttempts = 3;
  private otpExpiryMinutes = 5;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    // Initialize SendGrid if API key is available
    if (process.env.SENDGRID_API_KEY) {
      sgMail.setApiKey(process.env.SENDGRID_API_KEY);
    }

    // Start cleanup interval for expired OTPs
    this.startCleanupInterval();
  }

  /**
   * Generate a secure 6-digit OTP code
   */
  private generateOTPCode(): string {
    return crypto.randomInt(100000, 999999).toString();
  }

  /**
   * Hash email for privacy
   */
  hashEmail(email: string): string {
    return crypto.createHash('sha256').update(email.toLowerCase().trim()).digest('hex');
  }

  /**
   * Generate session ID for OTP tracking
   */
  private generateSessionId(email: string): string {
    const timestamp = Date.now().toString();
    const randomBytes = crypto.randomBytes(16).toString('hex');
    return crypto.createHash('sha256').update(`${email}:${timestamp}:${randomBytes}`).digest('hex');
  }

  /**
   * Send OTP code via email
   */
  async sendOTPCode(email: string): Promise<{ sessionId: string; expiresAt: number }> {
    try {
      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        throw new Error('Invalid email format');
      }

      const normalizedEmail = email.toLowerCase().trim();
      
      // Check if there's an active session for this email
      const existingSession = Array.from(this.otpSessions.entries()).find(
        ([_, session]) => session.email === normalizedEmail && !session.isUsed && session.expiresAt > Date.now()
      );

      if (existingSession && existingSession[1].attempts >= this.maxAttempts) {
        throw new Error('Too many OTP attempts. Please try again later.');
      }

      // Generate OTP and session
      const otpCode = this.generateOTPCode();
      const sessionId = this.generateSessionId(normalizedEmail);
      const expiresAt = Date.now() + (this.otpExpiryMinutes * 60 * 1000);

      // Store OTP session
      this.otpSessions.set(sessionId, {
        email: normalizedEmail,
        code: otpCode,
        expiresAt,
        attempts: 0,
        isUsed: false
      });

      // Send email via SendGrid
      if (process.env.SENDGRID_API_KEY) {
        const msg = {
          to: normalizedEmail,
          from: process.env.SENDGRID_FROM_EMAIL || 'noreply@mostlyflys.com',
          subject: 'Your Mostlyflys Login Code',
          html: this.generateOTPEmailHTML(otpCode)
        };

        await sgMail.send(msg);
      } else {
        // Development mode - log OTP to console
        console.log(`🔐 OTP Code for ${normalizedEmail}: ${otpCode}`);
        console.log(`Session ID: ${sessionId}`);
      }

      return { sessionId, expiresAt };
    } catch (error) {
      console.error('Failed to send OTP:', error);
      throw new Error(`Failed to send OTP: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Verify OTP code
   */
  async verifyOTPCode(sessionId: string, code: string): Promise<EmailUser> {
    try {
      const session = this.otpSessions.get(sessionId);
      
      if (!session) {
        throw new Error('Invalid session ID');
      }

      if (session.isUsed) {
        throw new Error('OTP code already used');
      }

      if (session.expiresAt <= Date.now()) {
        this.otpSessions.delete(sessionId);
        throw new Error('OTP code expired');
      }

      if (session.attempts >= this.maxAttempts) {
        throw new Error('Too many failed attempts');
      }

      // Increment attempt counter
      session.attempts++;

      if (session.code !== code) {
        throw new Error('Invalid OTP code');
      }

      // Mark session as used
      session.isUsed = true;

      // Generate user ID and hash email
      const userId = crypto.randomUUID();
      const hashedEmail = this.hashEmail(session.email);

      const emailUser: EmailUser = {
        email: session.email,
        userId,
        isVerified: true,
        hashedEmail
      };

      // Clean up session
      this.otpSessions.delete(sessionId);

      return emailUser;
    } catch (error) {
      console.error('OTP verification failed:', error);
      throw new Error(`OTP verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate HTML template for OTP email
   */
  private generateOTPEmailHTML(otpCode: string): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Mostlyflys Login Code</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
          .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #3b82f6, #0ea5e9); color: white; padding: 30px; text-align: center; }
          .content { padding: 40px 30px; }
          .otp-code { font-size: 32px; font-weight: bold; color: #3b82f6; background: #f0f9ff; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0; letter-spacing: 4px; }
          .footer { background: #f8fafc; padding: 20px 30px; text-align: center; color: #64748b; font-size: 14px; }
          .logo { font-size: 24px; font-weight: bold; margin-bottom: 10px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="logo">🗂️ Mostlyflys</div>
            <p>Your decentralized storage solution</p>
          </div>
          <div class="content">
            <h2>Your Login Code</h2>
            <p>Use this code to sign in to your Mostlyflys account:</p>
            <div class="otp-code">${otpCode}</div>
            <p><strong>⚠️ Important:</strong></p>
            <ul>
              <li>This code expires in ${this.otpExpiryMinutes} minutes</li>
              <li>Don't share this code with anyone</li>
              <li>If you didn't request this, ignore this email</li>
            </ul>
          </div>
          <div class="footer">
            <p>Powered by decentralized storage on Storj & Base blockchain</p>
            <p>This is an automated message, please don't reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Resend OTP code (same session)
   */
  async resendOTPCode(sessionId: string): Promise<{ expiresAt: number }> {
    const session = this.otpSessions.get(sessionId);
    
    if (!session) {
      throw new Error('Invalid session ID');
    }

    if (session.isUsed) {
      throw new Error('Session already used');
    }

    // Generate new code and extend expiry
    const otpCode = this.generateOTPCode();
    const expiresAt = Date.now() + (this.otpExpiryMinutes * 60 * 1000);
    
    session.code = otpCode;
    session.expiresAt = expiresAt;
    session.attempts = 0; // Reset attempts for resend

    // Send new email
    if (process.env.SENDGRID_API_KEY) {
      const msg = {
        to: session.email,
        from: process.env.SENDGRID_FROM_EMAIL || 'noreply@mostlyflys.com',
        subject: 'Your New Mostlyflys Login Code',
        html: this.generateOTPEmailHTML(otpCode)
      };

      await sgMail.send(msg);
    } else {
      console.log(`🔐 New OTP Code for ${session.email}: ${otpCode}`);
    }

    return { expiresAt };
  }

  /**
   * Clean up expired OTP sessions
   */
  private cleanupExpiredSessions(): void {
    const now = Date.now();
    for (const [sessionId, session] of this.otpSessions.entries()) {
      if (session.expiresAt <= now || session.isUsed) {
        this.otpSessions.delete(sessionId);
      }
    }
  }

  /**
   * Start cleanup interval
   */
  private startCleanupInterval(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredSessions();
    }, 60000); // Clean up every minute
  }

  /**
   * Stop cleanup interval
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Get session status (for debugging)
   */
  getSessionStatus(sessionId: string): OTPSession | null {
    return this.otpSessions.get(sessionId) || null;
  }
}

// Singleton instance
export const emailAuth = new EmailAuthService();