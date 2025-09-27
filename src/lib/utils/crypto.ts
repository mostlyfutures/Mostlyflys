import CryptoJS from 'crypto-js';

/**
 * Crypto utilities for Mostlyflys - handles hashing, encryption, and key management
 */

export interface EncryptionResult {
  encrypted: string;
  iv: string;
  salt: string;
}

export interface DecryptionResult {
  decrypted: string;
  success: boolean;
}

export interface FileHash {
  sha256: string;
  md5: string;
  size: number;
}

class CryptoService {
  private defaultKeySize = 256;
  private defaultIterations = 10000;

  /**
   * Generate SHA-256 hash of any string
   */
  sha256(input: string): string {
    return CryptoJS.SHA256(input).toString(CryptoJS.enc.Hex);
  }

  /**
   * Generate MD5 hash (for file integrity checks)
   */
  md5(input: string): string {
    return CryptoJS.MD5(input).toString(CryptoJS.enc.Hex);
  }

  /**
   * Generate secure random string
   */
  generateRandomString(length: number = 32): string {
    const array = new Uint8Array(length);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Generate encryption key from password using PBKDF2
   */
  deriveKeyFromPassword(password: string, salt?: string): { key: string; salt: string } {
    const saltToUse = salt || CryptoJS.lib.WordArray.random(128/8).toString();
    const key = CryptoJS.PBKDF2(password, saltToUse, {
      keySize: this.defaultKeySize / 32,
      iterations: this.defaultIterations
    }).toString();
    
    return { key, salt: saltToUse };
  }

  /**
   * Generate encryption key from wallet address (for Web3 users)
   */
  deriveKeyFromWallet(walletAddress: string, signature?: string): string {
    const input = signature ? `${walletAddress}:${signature}` : walletAddress;
    return this.sha256(input);
  }

  /**
   * Encrypt data using AES-256-CBC
   */
  encrypt(data: string, key: string): EncryptionResult {
    try {
      const iv = CryptoJS.lib.WordArray.random(128/8);
      const salt = CryptoJS.lib.WordArray.random(128/8);
      
      // Derive key with salt
      const derivedKey = CryptoJS.PBKDF2(key, salt, {
        keySize: this.defaultKeySize / 32,
        iterations: this.defaultIterations
      });

      // Encrypt data
      const encrypted = CryptoJS.AES.encrypt(data, derivedKey, {
        iv: iv,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      });

      return {
        encrypted: encrypted.toString(),
        iv: iv.toString(),
        salt: salt.toString()
      };
    } catch (error) {
      console.error('Encryption failed:', error);
      throw new Error(`Encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Decrypt data using AES-256-CBC
   */
  decrypt(encryptedData: string, key: string, iv: string, salt: string): DecryptionResult {
    try {
      // Derive key with salt
      const derivedKey = CryptoJS.PBKDF2(key, salt, {
        keySize: this.defaultKeySize / 32,
        iterations: this.defaultIterations
      });

      // Decrypt data
      const decrypted = CryptoJS.AES.decrypt(encryptedData, derivedKey, {
        iv: CryptoJS.enc.Hex.parse(iv),
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      });

      const decryptedText = decrypted.toString(CryptoJS.enc.Utf8);
      
      if (!decryptedText) {
        return { decrypted: '', success: false };
      }

      return { decrypted: decryptedText, success: true };
    } catch (error) {
      console.error('Decryption failed:', error);
      return { decrypted: '', success: false };
    }
  }

  /**
   * Hash file contents and metadata
   */
  async hashFile(file: File): Promise<FileHash> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = () => {
        try {
          const arrayBuffer = reader.result as ArrayBuffer;
          const wordArray = CryptoJS.lib.WordArray.create(arrayBuffer);
          
          const sha256 = CryptoJS.SHA256(wordArray).toString(CryptoJS.enc.Hex);
          const md5 = CryptoJS.MD5(wordArray).toString(CryptoJS.enc.Hex);
          
          resolve({
            sha256,
            md5,
            size: file.size
          });
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Hash metadata object for Storj storage
   */
  hashMetadata(metadata: object): string {
    const jsonString = JSON.stringify(metadata, Object.keys(metadata).sort());
    return this.sha256(jsonString);
  }

  /**
   * Generate secure file ID
   */
  generateFileId(fileName: string, userAddress: string, timestamp?: number): string {
    const ts = timestamp || Date.now();
    const input = `${fileName}:${userAddress}:${ts}:${this.generateRandomString(16)}`;
    return this.sha256(input);
  }

  /**
   * Encrypt file for Storj storage (chunked for large files)
   */
  async encryptFileForStorage(file: File, key: string): Promise<{
    encryptedChunks: Blob[];
    metadata: {
      iv: string;
      salt: string;
      chunkSize: number;
      totalChunks: number;
      originalSize: number;
      fileName: string;
      mimeType: string;
      hash: FileHash;
    }
  }> {
    try {
      // Hash original file
      const hash = await this.hashFile(file);
      
      // Generate IV and salt
      const iv = CryptoJS.lib.WordArray.random(128/8);
      const salt = CryptoJS.lib.WordArray.random(128/8);
      
      // Derive encryption key
      const derivedKey = CryptoJS.PBKDF2(key, salt, {
        keySize: this.defaultKeySize / 32,
        iterations: this.defaultIterations
      });

      // Chunk size (1MB for large file handling)
      const chunkSize = 1024 * 1024;
      const totalChunks = Math.ceil(file.size / chunkSize);
      const encryptedChunks: Blob[] = [];

      // Process file in chunks
      for (let i = 0; i < totalChunks; i++) {
        const start = i * chunkSize;
        const end = Math.min(start + chunkSize, file.size);
        const chunk = file.slice(start, end);
        
        // Read chunk as array buffer
        const arrayBuffer = await chunk.arrayBuffer();
        const wordArray = CryptoJS.lib.WordArray.create(arrayBuffer);
        
        // Encrypt chunk
        const encryptedChunk = CryptoJS.AES.encrypt(wordArray, derivedKey, {
          iv: iv,
          mode: CryptoJS.mode.CBC,
          padding: CryptoJS.pad.Pkcs7
        });
        
        // Convert to blob
        const encryptedBytes = CryptoJS.enc.Base64.parse(encryptedChunk.toString());
        const uint8Array = new Uint8Array(encryptedBytes.sigBytes);
        for (let j = 0; j < encryptedBytes.sigBytes; j++) {
          uint8Array[j] = (encryptedBytes.words[j >>> 2] >>> (24 - (j % 4) * 8)) & 0xff;
        }
        
        encryptedChunks.push(new Blob([uint8Array]));
      }

      return {
        encryptedChunks,
        metadata: {
          iv: iv.toString(),
          salt: salt.toString(),
          chunkSize,
          totalChunks,
          originalSize: file.size,
          fileName: file.name,
          mimeType: file.type,
          hash
        }
      };
    } catch (error) {
      console.error('File encryption failed:', error);
      throw new Error(`File encryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Decrypt file from Storj storage
   */
  async decryptFileFromStorage(
    encryptedChunks: Blob[],
    metadata: any,
    key: string
  ): Promise<File> {
    try {
      // Derive decryption key
      const derivedKey = CryptoJS.PBKDF2(key, metadata.salt, {
        keySize: this.defaultKeySize / 32,
        iterations: this.defaultIterations
      });

      const decryptedChunks: ArrayBuffer[] = [];

      // Decrypt each chunk
      for (const chunk of encryptedChunks) {
        const arrayBuffer = await chunk.arrayBuffer();
        const uint8Array = new Uint8Array(arrayBuffer);
        
        // Convert to CryptoJS format
        const words: number[] = [];
        for (let i = 0; i < uint8Array.length; i += 4) {
          const word = (uint8Array[i] << 24) | 
                      (uint8Array[i + 1] << 16) | 
                      (uint8Array[i + 2] << 8) | 
                      uint8Array[i + 3];
          words.push(word);
        }
        
        const encryptedWordArray = CryptoJS.lib.WordArray.create(words, uint8Array.length);
        const encryptedString = CryptoJS.enc.Base64.stringify(encryptedWordArray);
        
        // Decrypt chunk
        const decrypted = CryptoJS.AES.decrypt(encryptedString, derivedKey, {
          iv: CryptoJS.enc.Hex.parse(metadata.iv),
          mode: CryptoJS.mode.CBC,
          padding: CryptoJS.pad.Pkcs7
        });

        // Convert back to array buffer
        const decryptedArray = new Uint8Array(decrypted.sigBytes);
        for (let i = 0; i < decrypted.sigBytes; i++) {
          decryptedArray[i] = (decrypted.words[i >>> 2] >>> (24 - (i % 4) * 8)) & 0xff;
        }
        
        decryptedChunks.push(decryptedArray.buffer);
      }

      // Combine chunks and create file
      const combinedBuffer = new Uint8Array(metadata.originalSize);
      let offset = 0;
      
      for (const chunk of decryptedChunks) {
        const chunkArray = new Uint8Array(chunk);
        combinedBuffer.set(chunkArray, offset);
        offset += chunkArray.length;
      }

      return new File([combinedBuffer], metadata.fileName, {
        type: metadata.mimeType
      });
    } catch (error) {
      console.error('File decryption failed:', error);
      throw new Error(`File decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate message for Web3 signing
   */
  generateWeb3AuthMessage(address: string, nonce: string): string {
    return `Welcome to Mostlyflys!

Please sign this message to authenticate your wallet.

Wallet: ${address}
Nonce: ${nonce}
Timestamp: ${Date.now()}

This request will not trigger any blockchain transaction or cost any gas fees.`;
  }

  /**
   * Verify file integrity using hash
   */
  async verifyFileIntegrity(file: File, expectedHash: FileHash): Promise<boolean> {
    try {
      const actualHash = await this.hashFile(file);
      return actualHash.sha256 === expectedHash.sha256 && 
             actualHash.size === expectedHash.size;
    } catch {
      return false;
    }
  }
}

// Singleton instance
export const cryptoService = new CryptoService();

// Export individual functions for convenience
export const {
  sha256,
  md5,
  generateRandomString,
  deriveKeyFromPassword,
  deriveKeyFromWallet,
  encrypt,
  decrypt,
  hashFile,
  hashMetadata,
  generateFileId,
  encryptFileForStorage,
  decryptFileFromStorage,
  generateWeb3AuthMessage,
  verifyFileIntegrity
} = cryptoService;