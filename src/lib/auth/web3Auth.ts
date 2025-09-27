import { createPublicClient, createWalletClient, custom, type Address, type Hash } from 'viem';
import { base, baseSepolia, mainnet } from 'viem/chains';
import { injected } from '@wagmi/connectors';
import { hashMessage } from './crypto';

export interface Web3User {
  address: Address;
  chainId: number;
  ensName?: string;
  isConnected: boolean;
}

export interface SignedMessage {
  message: string;
  signature: Hash;
  address: Address;
}

class Web3AuthService {
  private walletClient: any = null;
  private publicClient: any = null;
  private currentUser: Web3User | null = null;

  /**
   * Get supported chains - prioritizing Base for mainnet operations
   */
  getSupportedChains() {
    return [base, baseSepolia, mainnet];
  }

  /**
   * Get current chain configuration
   */
  getCurrentChain() {
    const chainId = this.currentUser?.chainId || 8453; // Default to Base mainnet
    switch (chainId) {
      case 8453:
        return base;
      case 84532:
        return baseSepolia;
      case 1:
        return mainnet;
      default:
        return base;
    }
  }

  /**
   * Initialize Web3 clients for the current chain
   */
  private initializeClients(chainId: number) {
    const chain = this.getCurrentChain();
    
    if (typeof window !== 'undefined' && window.ethereum) {
      this.walletClient = createWalletClient({
        chain,
        transport: custom(window.ethereum)
      });

      this.publicClient = createPublicClient({
        chain,
        transport: custom(window.ethereum)
      });
    }
  }

  /**
   * Connect to Web3 wallet (MetaMask, WalletConnect, etc.)
   */
  async connect(): Promise<Web3User> {
    try {
      if (typeof window === 'undefined' || !window.ethereum) {
        throw new Error('MetaMask or compatible wallet not found');
      }

      // Request account access
      const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts'
      });

      if (!accounts || accounts.length === 0) {
        throw new Error('No accounts found');
      }

      // Get chain ID
      const chainId = await window.ethereum.request({
        method: 'eth_chainId'
      });

      const address = accounts[0] as Address;
      const numericChainId = parseInt(chainId, 16);

      // Initialize clients for the connected chain
      this.initializeClients(numericChainId);

      // Try to get ENS name (only on mainnet)
      let ensName: string | undefined;
      if (numericChainId === 1 && this.publicClient) {
        try {
          ensName = await this.publicClient.getEnsName({ address });
        } catch (error) {
          console.log('ENS resolution failed:', error);
        }
      }

      this.currentUser = {
        address,
        chainId: numericChainId,
        ensName,
        isConnected: true
      };

      // Listen for account/chain changes
      this.setupEventListeners();

      return this.currentUser;
    } catch (error) {
      console.error('Web3 connection failed:', error);
      throw new Error(`Failed to connect wallet: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Switch to Base network
   */
  async switchToBase(): Promise<void> {
    if (!window.ethereum) {
      throw new Error('MetaMask not found');
    }

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0x2105' }] // Base mainnet (8453)
      });
    } catch (error: any) {
      // Chain not added, try to add it
      if (error.code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: '0x2105',
            chainName: 'Base',
            nativeCurrency: {
              name: 'Ethereum',
              symbol: 'ETH',
              decimals: 18
            },
            rpcUrls: ['https://mainnet.base.org'],
            blockExplorerUrls: ['https://basescan.org']
          }]
        });
      } else {
        throw error;
      }
    }
  }

  /**
   * Sign message for authentication
   */
  async signMessage(message: string): Promise<SignedMessage> {
    if (!this.walletClient || !this.currentUser) {
      throw new Error('Wallet not connected');
    }

    try {
      const signature = await this.walletClient.signMessage({
        account: this.currentUser.address,
        message
      });

      return {
        message,
        signature,
        address: this.currentUser.address
      };
    } catch (error) {
      console.error('Message signing failed:', error);
      throw new Error(`Failed to sign message: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate authentication challenge
   */
  generateAuthChallenge(): string {
    const timestamp = Date.now();
    const nonce = Math.random().toString(36).substring(2);
    return `Sign this message to authenticate with Mostlyflys.\n\nTimestamp: ${timestamp}\nNonce: ${nonce}`;
  }

  /**
   * Verify signed message
   */
  async verifySignature(signedMessage: SignedMessage): Promise<boolean> {
    if (!this.publicClient) {
      throw new Error('Public client not initialized');
    }

    try {
      const isValid = await this.publicClient.verifyMessage({
        address: signedMessage.address,
        message: signedMessage.message,
        signature: signedMessage.signature
      });

      return isValid;
    } catch (error) {
      console.error('Signature verification failed:', error);
      return false;
    }
  }

  /**
   * Get current user
   */
  getCurrentUser(): Web3User | null {
    return this.currentUser;
  }

  /**
   * Disconnect wallet
   */
  disconnect(): void {
    this.currentUser = null;
    this.walletClient = null;
    this.publicClient = null;
    
    // Remove event listeners
    if (typeof window !== 'undefined' && window.ethereum) {
      window.ethereum.removeAllListeners?.('accountsChanged');
      window.ethereum.removeAllListeners?.('chainChanged');
    }
  }

  /**
   * Setup event listeners for wallet changes
   */
  private setupEventListeners(): void {
    if (typeof window === 'undefined' || !window.ethereum) return;

    // Account change listener
    window.ethereum.on('accountsChanged', (accounts: string[]) => {
      if (accounts.length === 0) {
        this.disconnect();
      } else if (this.currentUser) {
        this.currentUser.address = accounts[0] as Address;
      }
    });

    // Chain change listener
    window.ethereum.on('chainChanged', (chainId: string) => {
      const numericChainId = parseInt(chainId, 16);
      if (this.currentUser) {
        this.currentUser.chainId = numericChainId;
        this.initializeClients(numericChainId);
      }
    });
  }

  /**
   * Check if wallet is connected
   */
  async isConnected(): Promise<boolean> {
    if (typeof window === 'undefined' || !window.ethereum) {
      return false;
    }

    try {
      const accounts = await window.ethereum.request({
        method: 'eth_accounts'
      });
      return accounts && accounts.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Get wallet balance
   */
  async getBalance(): Promise<bigint> {
    if (!this.publicClient || !this.currentUser) {
      throw new Error('Wallet not connected');
    }

    try {
      const balance = await this.publicClient.getBalance({
        address: this.currentUser.address
      });
      return balance;
    } catch (error) {
      console.error('Failed to get balance:', error);
      throw error;
    }
  }
}

// Singleton instance
export const web3Auth = new Web3AuthService();

// Type declarations for window.ethereum
declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: any[] }) => Promise<any>;
      on: (event: string, callback: (...args: any[]) => void) => void;
      removeAllListeners?: (event: string) => void;
      isMetaMask?: boolean;
    };
  }
}