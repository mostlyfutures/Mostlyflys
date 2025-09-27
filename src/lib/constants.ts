import { base, baseSepolia } from 'viem/chains';

// Contract configuration - Update after deployment
export const REGISTRY_CONTRACT_ADDRESS = '0x0000000000000000000000000000000000000000';

// Contract ABI - Will be updated after compilation
export const REGISTRY_CONTRACT_ABI = [
  // Add ABI after contract compilation
] as const;

// Supported networks with Base as primary
export const SUPPORTED_NETWORKS = {
  [base.id]: {
    ...base,
    name: 'Base Mainnet',
    currency: 'ETH',
    rpcUrl: 'https://mainnet.base.org',
    blockExplorer: 'https://basescan.org'
  },
  [baseSepolia.id]: {
    ...baseSepolia, 
    name: 'Base Sepolia',
    currency: 'ETH',
    rpcUrl: 'https://sepolia.base.org',
    blockExplorer: 'https://sepolia.basescan.org'
  },
  31337: {
    id: 31337,
    name: 'Hardhat Local',
    currency: 'ETH',
    rpcUrl: 'http://127.0.0.1:8545',
    blockExplorer: 'http://localhost:8545'
  }
} as const;

// File upload constraints
export const MAX_FILE_SIZE = 5 * 1024 * 1024 * 1024; // 5GB
export const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB chunks for resumable uploads
export const SUPPORTED_FILE_TYPES = [
  'image/*',
  'video/*', 
  'audio/*',
  'application/*',
  'text/*'
];

// Storage configuration
export const STORAGE_COST_PER_BYTE = 1e12; // 1000 gwei per byte (matches contract)
export const MIN_DEPOSIT = 0.001; // Minimum deposit in ETH
export const FREE_STORAGE_LIMIT = 5 * 1024 * 1024 * 1024; // 5GB free tier

// Authentication types
export enum AuthType {
  WEB3 = 'web3',
  EMAIL_OTP = 'email_otp', 
  GOOGLE_OAUTH = 'google_oauth'
}

// OTP configuration
export const OTP_EXPIRY_MINUTES = 5;
export const OTP_LENGTH = 6;

// Encryption settings
export const ENCRYPTION_ALGORITHM = 'AES-GCM';
export const HASH_ALGORITHM = 'SHA-256';

// Storj configuration
export const STORJ_CONFIG = {
  satellite: 'https://us1.storj.io',
  bucket: 'mostlyflys-storage',
  maxConcurrentUploads: 3
} as const;

// UI Configuration
export const DROPBOX_LIKE_COLORS = {
  primary: '#0061ff',
  secondary: '#0047b3', 
  success: '#00d084',
  warning: '#ff6900',
  error: '#ff1744',
  gray: {
    50: '#f7f8fa',
    100: '#ebeef2',
    200: '#dde1e6',
    500: '#697077',
    900: '#1e1e1e'
  }
} as const;