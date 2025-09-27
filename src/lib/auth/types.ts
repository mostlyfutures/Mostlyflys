import type { Address } from 'viem';
import type { Web3User } from './web3Auth';
import type { EmailUser } from './emailAuth';
import type { GoogleUser } from './googleAuth';

/**
 * Authentication method types
 */
export enum AuthMethod {
  WEB3 = 'web3',
  EMAIL = 'email',
  GOOGLE = 'google'
}

/**
 * Unified user interface combining all auth methods
 */
export interface UnifiedUser {
  id: string;                    // Unique user identifier
  authMethod: AuthMethod;        // Primary authentication method
  isAuthenticated: boolean;      // Authentication status
  
  // Web3 specific fields
  walletAddress?: Address;       // Ethereum address (if Web3 user)
  chainId?: number;             // Connected chain ID
  ensName?: string;             // ENS name if available
  
  // Email specific fields  
  email?: string;               // Email address (if email/Google user)
  hashedEmail?: string;         // SHA-256 hashed email for privacy
  isEmailVerified?: boolean;    // Email verification status
  
  // Google specific fields
  googleId?: string;            // Google account ID
  name?: string;                // Display name
  picture?: string;             // Profile picture URL
  
  // Unified fields
  displayName: string;          // User's display name
  profileMetadataHash?: string; // SHA-256 hash of profile metadata on Storj
  storjProfilePath?: string;    // Storj path for profile metadata
  
  // Timestamps
  createdAt: number;           // Account creation timestamp
  lastLoginAt: number;         // Last login timestamp
  
  // Permissions and settings
  linkedMethods: AuthMethod[]; // Additional linked auth methods
  preferences: UserPreferences;
}

/**
 * User preferences and settings
 */
export interface UserPreferences {
  theme: 'light' | 'dark' | 'auto';
  language: string;
  notifications: {
    email: boolean;
    browser: boolean;
    fileShares: boolean;
    storageAlerts: boolean;
  };
  privacy: {
    publicProfile: boolean;
    shareAnalytics: boolean;
    encryptMetadata: boolean;
  };
  storage: {
    autoSync: boolean;
    compressionEnabled: boolean;
    redundancyLevel: number; // 1-5 scale
  };
}

/**
 * Authentication session interface
 */
export interface AuthSession {
  sessionId: string;
  userId: string;
  authMethod: AuthMethod;
  createdAt: number;
  expiresAt: number;
  isActive: boolean;
  
  // Session metadata
  ipAddress?: string;
  userAgent?: string;
  location?: string;
  
  // Security
  csrfToken: string;
  refreshToken?: string;
}

/**
 * Authentication result from any method
 */
export interface AuthResult {
  success: boolean;
  user?: UnifiedUser;
  session?: AuthSession;
  error?: string;
  requiresAdditionalAuth?: boolean; // For 2FA or additional verification
}

/**
 * Login request interface
 */
export interface LoginRequest {
  method: AuthMethod;
  
  // Web3 login
  walletAddress?: Address;
  signature?: string;
  message?: string;
  
  // Email login  
  email?: string;
  otpCode?: string;
  sessionId?: string;
  
  // Google login
  idToken?: string;
  authCode?: string;
  state?: string;
}

/**
 * Registration request interface
 */
export interface RegisterRequest {
  method: AuthMethod;
  
  // Common fields
  displayName?: string;
  preferences?: Partial<UserPreferences>;
  
  // Web3 registration
  walletAddress?: Address;
  signature?: string;
  message?: string;
  ensName?: string;
  
  // Email registration
  email?: string;
  otpCode?: string;
  sessionId?: string;
  
  // Google registration
  idToken?: string;
  authCode?: string;
}

/**
 * Account linking request
 */
export interface LinkAccountRequest {
  existingUserId: string;
  newMethod: AuthMethod;
  
  // Verification data for new method
  walletAddress?: Address;
  signature?: string;
  email?: string;
  otpCode?: string;
  idToken?: string;
}

/**
 * File access permissions
 */
export interface FilePermissions {
  canRead: boolean;
  canWrite: boolean;
  canDelete: boolean;
  canShare: boolean;
  expiresAt?: number;
}

/**
 * Shared file access record
 */
export interface SharedFileAccess {
  fileHash: string;
  sharedBy: string;
  sharedWith: string;
  permissions: FilePermissions;
  shareId: string;
  createdAt: number;
  expiresAt?: number;
  accessCount: number;
  lastAccessedAt?: number;
}

/**
 * Authentication error types
 */
export enum AuthErrorType {
  INVALID_CREDENTIALS = 'invalid_credentials',
  EXPIRED_SESSION = 'expired_session',
  INSUFFICIENT_PERMISSIONS = 'insufficient_permissions',
  RATE_LIMITED = 'rate_limited',
  NETWORK_ERROR = 'network_error',
  WALLET_NOT_CONNECTED = 'wallet_not_connected',
  INVALID_SIGNATURE = 'invalid_signature',
  EMAIL_NOT_VERIFIED = 'email_not_verified',
  INVALID_OTP = 'invalid_otp',
  GOOGLE_AUTH_FAILED = 'google_auth_failed',
  ACCOUNT_LOCKED = 'account_locked',
  UNKNOWN_ERROR = 'unknown_error'
}

/**
 * Authentication error class
 */
export class AuthError extends Error {
  constructor(
    public type: AuthErrorType,
    message: string,
    public details?: any
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

/**
 * Helper type guards
 */
export function isWeb3User(user: UnifiedUser): user is UnifiedUser & { walletAddress: Address } {
  return user.authMethod === AuthMethod.WEB3 && !!user.walletAddress;
}

export function isEmailUser(user: UnifiedUser): user is UnifiedUser & { email: string } {
  return (user.authMethod === AuthMethod.EMAIL || user.authMethod === AuthMethod.GOOGLE) && !!user.email;
}

export function isGoogleUser(user: UnifiedUser): user is UnifiedUser & { googleId: string } {
  return user.authMethod === AuthMethod.GOOGLE && !!user.googleId;
}

/**
 * Default user preferences
 */
export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: 'auto',
  language: 'en',
  notifications: {
    email: true,
    browser: true,
    fileShares: true,
    storageAlerts: true
  },
  privacy: {
    publicProfile: false,
    shareAnalytics: false,
    encryptMetadata: true
  },
  storage: {
    autoSync: true,
    compressionEnabled: true,
    redundancyLevel: 3
  }
};