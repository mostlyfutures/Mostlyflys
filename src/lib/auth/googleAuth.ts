import { OAuth2Client } from 'google-auth-library';
import crypto from 'crypto';

export interface GoogleUser {
  googleId: string;
  email: string;
  name: string;
  picture?: string;
  userId: string;
  isVerified: boolean;
  hashedEmail: string;
}

export interface GoogleAuthResponse {
  user: GoogleUser;
  idToken: string;
  accessToken?: string;
}

class GoogleAuthService {
  private client: OAuth2Client | null = null;
  private clientId: string;
  private clientSecret: string;
  private redirectUri: string;

  constructor() {
    this.clientId = process.env.GOOGLE_CLIENT_ID || '';
    this.clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
    this.redirectUri = `${process.env.VITE_APP_URL || 'http://localhost:5173'}/auth/google/callback`;

    if (this.clientId && this.clientSecret) {
      this.client = new OAuth2Client(
        this.clientId,
        this.clientSecret,
        this.redirectUri
      );
    }
  }

  /**
   * Generate Google OAuth URL for client-side redirect
   */
  getAuthUrl(): string {
    if (!this.client) {
      throw new Error('Google OAuth not configured');
    }

    const scopes = [
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile'
    ];

    const state = crypto.randomBytes(32).toString('hex');
    
    const authUrl = this.client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      state,
      prompt: 'consent'
    });

    return authUrl;
  }

  /**
   * Generate client-side Google Sign-In configuration
   */
  getClientConfig() {
    return {
      clientId: this.clientId,
      redirectUri: this.redirectUri,
      scope: 'email profile',
      responseType: 'code'
    };
  }

  /**
   * Verify Google ID token (server-side)
   */
  async verifyIdToken(idToken: string): Promise<GoogleUser> {
    if (!this.client) {
      throw new Error('Google OAuth not configured');
    }

    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: this.clientId
      });

      const payload = ticket.getPayload();
      if (!payload) {
        throw new Error('Invalid ID token payload');
      }

      if (!payload.email || !payload.sub) {
        throw new Error('Required fields missing from Google token');
      }

      // Generate internal user ID and hash email
      const userId = crypto.randomUUID();
      const hashedEmail = this.hashEmail(payload.email);

      const googleUser: GoogleUser = {
        googleId: payload.sub,
        email: payload.email,
        name: payload.name || payload.email,
        picture: payload.picture,
        userId,
        isVerified: payload.email_verified || false,
        hashedEmail
      };

      return googleUser;
    } catch (error) {
      console.error('Google ID token verification failed:', error);
      throw new Error(`Google authentication failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Exchange authorization code for tokens (server-side)
   */
  async exchangeCodeForTokens(code: string): Promise<GoogleAuthResponse> {
    if (!this.client) {
      throw new Error('Google OAuth not configured');
    }

    try {
      const { tokens } = await this.client.getToken(code);
      
      if (!tokens.id_token) {
        throw new Error('No ID token received from Google');
      }

      // Verify the ID token and get user info
      const user = await this.verifyIdToken(tokens.id_token);

      return {
        user,
        idToken: tokens.id_token,
        accessToken: tokens.access_token || undefined
      };
    } catch (error) {
      console.error('Token exchange failed:', error);
      throw new Error(`Failed to exchange authorization code: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Hash email for privacy (same method as email auth)
   */
  private hashEmail(email: string): string {
    return crypto.createHash('sha256').update(email.toLowerCase().trim()).digest('hex');
  }

  /**
   * Refresh access token
   */
  async refreshAccessToken(refreshToken: string): Promise<{ accessToken: string; expiresAt: number }> {
    if (!this.client) {
      throw new Error('Google OAuth not configured');
    }

    try {
      this.client.setCredentials({
        refresh_token: refreshToken
      });

      const { credentials } = await this.client.refreshAccessToken();
      
      if (!credentials.access_token || !credentials.expiry_date) {
        throw new Error('Failed to refresh token');
      }

      return {
        accessToken: credentials.access_token,
        expiresAt: credentials.expiry_date
      };
    } catch (error) {
      console.error('Token refresh failed:', error);
      throw new Error(`Failed to refresh access token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get user info from Google API using access token
   */
  async getUserInfo(accessToken: string): Promise<any> {
    try {
      const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      if (!response.ok) {
        throw new Error(`Google API error: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get user info:', error);
      throw new Error(`Failed to get user info: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Revoke Google access token
   */
  async revokeToken(token: string): Promise<void> {
    try {
      const response = await fetch(`https://oauth2.googleapis.com/revoke?token=${token}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      });

      if (!response.ok) {
        throw new Error(`Token revocation failed: ${response.statusText}`);
      }
    } catch (error) {
      console.error('Token revocation failed:', error);
      throw new Error(`Failed to revoke token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Validate Google OAuth configuration
   */
  isConfigured(): boolean {
    return !!(this.clientId && this.clientSecret && this.client);
  }

  /**
   * Generate state parameter for CSRF protection
   */
  generateState(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Verify state parameter
   */
  verifyState(receivedState: string, expectedState: string): boolean {
    return crypto.timingSafeEqual(
      Buffer.from(receivedState, 'hex'),
      Buffer.from(expectedState, 'hex')
    );
  }
}

// Singleton instance
export const googleAuth = new GoogleAuthService();