import { writable } from 'svelte/store';
import type { AuthState, UserProfile, AuthSession } from '$lib/auth/types';
import { AuthType } from '$lib/constants';
import { Web3AuthService } from '$lib/auth/web3Auth';
import { EmailAuthService } from '$lib/auth/emailAuth';
import { GoogleAuthService } from '$lib/auth/googleAuth';
import { StorjService } from '$lib/services/storj';
import { hashData } from '$lib/utils/crypto';

// Initial auth state
const initialState: AuthState = {
  isAuthenticated: false,
  user: null,
  session: null,
  loading: true,
  error: null
};

// Create the store
function createAuthStore() {
  const { subscribe, set, update } = writable<AuthState>(initialState);
  
  // Service instances
  let web3Auth: Web3AuthService;
  let emailAuth: EmailAuthService;
  let googleAuth: GoogleAuthService;
  let storjService: StorjService;
  
  // Initialize services
  const initializeServices = () => {
    if (!web3Auth) web3Auth = new Web3AuthService();
    if (!emailAuth) emailAuth = new EmailAuthService();
    if (!googleAuth) googleAuth = new GoogleAuthService();
    if (!storjService) storjService = new StorjService();
  };

  return {
    subscribe,
    
    // Initialize the auth system
    async init() {
      initializeServices();
      this.checkAuthStatus();
    },
    
    // Check current authentication status
    async checkAuthStatus() {
      update(state => ({ ...state, loading: true, error: null }));
      
      try {
        // Check for existing session in localStorage
        const sessionData = localStorage.getItem('auth_session');
        if (sessionData) {
          const session: AuthSession = JSON.parse(sessionData);
          
          // Check if session is still valid
          if (new Date() < new Date(session.expiresAt)) {
            set({
              isAuthenticated: true,
              user: session.profile,
              session,
              loading: false,
              error: null
            });
            return;
          } else {
            // Session expired, clear it
            localStorage.removeItem('auth_session');
          }
        }
        
        // No valid session found
        set({
          isAuthenticated: false,
          user: null,
          session: null,
          loading: false,
          error: null
        });
      } catch (error) {
        console.error('Auth status check failed:', error);
        set({
          isAuthenticated: false,
          user: null,
          session: null,
          loading: false,
          error: error instanceof Error ? error.message : 'Authentication check failed'
        });
      }
    },
    
    // Web3 wallet authentication
    async loginWithWallet() {
      update(state => ({ ...state, loading: true, error: null }));
      
      try {
        initializeServices();
        
        // Connect wallet and get auth data
        const authData = await web3Auth.connectWallet();
        
        // Verify signature
        const isValidSignature = await web3Auth.verifySignature(authData);
        if (!isValidSignature) {
          throw new Error('Invalid wallet signature');
        }
        
        // Create user profile
        const profile = await web3Auth.createWeb3Profile(authData);
        
        // Store profile metadata on Storj (hashed)
        await this.storeUserProfile(profile);
        
        // Create session
        const session = await this.createSession(profile);
        
        // Update store
        set({
          isAuthenticated: true,
          user: profile,
          session,
          loading: false,
          error: null
        });
        
        return profile;
      } catch (error) {
        console.error('Web3 login failed:', error);
        const errorMessage = error instanceof Error ? error.message : 'Wallet connection failed';
        
        set({
          isAuthenticated: false,
          user: null,
          session: null,
          loading: false,
          error: errorMessage
        });
        
        throw error;
      }
    },
    
    // Email + OTP authentication
    async sendOTP(email: string) {
      update(state => ({ ...state, loading: true, error: null }));
      
      try {
        initializeServices();
        await emailAuth.sendOTP(email);
        
        update(state => ({ ...state, loading: false }));
      } catch (error) {
        console.error('OTP send failed:', error);
        const errorMessage = error instanceof Error ? error.message : 'Failed to send OTP';
        
        update(state => ({ ...state, loading: false, error: errorMessage }));
        throw error;
      }
    },
    
    async loginWithOTP(email: string, otp: string) {
      update(state => ({ ...state, loading: true, error: null }));
      
      try {
        initializeServices();
        
        // Verify OTP
        const authData = await emailAuth.verifyOTP(email, otp);
        
        // Create user profile
        const profile = await emailAuth.createEmailProfile(authData);
        
        // Store profile metadata on Storj (hashed)
        await this.storeUserProfile(profile);
        
        // Create session
        const session = await this.createSession(profile);
        
        // Update store
        set({
          isAuthenticated: true,
          user: profile,
          session,
          loading: false,
          error: null
        });
        
        return profile;
      } catch (error) {
        console.error('OTP login failed:', error);
        const errorMessage = error instanceof Error ? error.message : 'OTP verification failed';
        
        set({
          isAuthenticated: false,
          user: null,
          session: null,
          loading: false,
          error: errorMessage
        });
        
        throw error;
      }
    },
    
    // Google OAuth authentication
    async loginWithGoogle() {
      update(state => ({ ...state, loading: true, error: null }));
      
      try {
        initializeServices();
        
        // Perform Google sign-in
        const authData = await googleAuth.signIn();
        
        // Create user profile
        const profile = await googleAuth.createGoogleProfile(authData);
        
        // Store profile metadata on Storj (hashed)
        await this.storeUserProfile(profile);
        
        // Create session
        const session = await this.createSession(profile);
        
        // Update store
        set({
          isAuthenticated: true,
          user: profile,
          session,
          loading: false,
          error: null
        });
        
        return profile;
      } catch (error) {
        console.error('Google login failed:', error);
        const errorMessage = error instanceof Error ? error.message : 'Google authentication failed';
        
        set({
          isAuthenticated: false,
          user: null,
          session: null,
          loading: false,
          error: errorMessage
        });
        
        throw error;
      }
    },
    
    // Store user profile metadata on Storj (hashed)
    async storeUserProfile(profile: UserProfile) {
      try {
        if (!storjService) return;
        
        // Profile metadata is already hashed in the auth services
        const metadataPath = profile.storjProfilePath || `profiles/${profile.id}.json`;
        await storjService.storeMetadata(metadataPath, {
          id: profile.id,
          authType: profile.authType,
          displayName: profile.displayName,
          createdAt: profile.createdAt,
          lastLoginAt: profile.lastLoginAt
        });
      } catch (error) {
        console.warn('Failed to store profile metadata on Storj:', error);
        // Don't fail authentication if metadata storage fails
      }
    },
    
    // Create authentication session
    async createSession(profile: UserProfile): Promise<AuthSession> {
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24); // 24 hour session
      
      const sessionData = {
        userId: profile.id,
        authType: profile.authType,
        timestamp: Date.now()
      };
      
      const token = await hashData(JSON.stringify(sessionData));
      
      const session: AuthSession = {
        userId: profile.id,
        authType: profile.authType,
        profile,
        expiresAt,
        token
      };
      
      // Store session in localStorage
      localStorage.setItem('auth_session', JSON.stringify(session));
      
      return session;
    },
    
    // Logout user
    async logout() {
      update(state => ({ ...state, loading: true }));
      
      try {
        // Clear session from localStorage
        localStorage.removeItem('auth_session');
        
        // Disconnect wallet if Web3 auth
        if (web3Auth) {
          await web3Auth.disconnect();
        }
        
        // Sign out from Google if Google auth
        if (googleAuth) {
          await googleAuth.signOut();
        }
        
        // Reset store
        set({
          isAuthenticated: false,
          user: null,
          session: null,
          loading: false,
          error: null
        });
      } catch (error) {
        console.error('Logout failed:', error);
        // Force logout even if cleanup fails
        set({
          isAuthenticated: false,
          user: null,
          session: null,
          loading: false,
          error: null
        });
      }
    },
    
    // Clear error state
    clearError() {
      update(state => ({ ...state, error: null }));
    },
    
    // Update user profile
    async updateProfile(updates: Partial<UserProfile>) {
      update(state => {
        if (!state.user || !state.session) return state;
        
        const updatedUser = { ...state.user, ...updates };
        const updatedSession = { ...state.session, profile: updatedUser };
        
        // Update localStorage
        localStorage.setItem('auth_session', JSON.stringify(updatedSession));
        
        return {
          ...state,
          user: updatedUser,
          session: updatedSession
        };
      });
    }
  };
}

// Export the store instance
export const authStore = createAuthStore();