import { Uplink } from '@storj/uplink';
import { cryptoService, type FileHash, type EncryptionResult } from '../utils/crypto';
import type { UnifiedUser } from '../auth/types';

export interface StorjFile {
  path: string;
  hash: string;
  size: number;
  uploadedAt: number;
  metadata: StorjFileMetadata;
}

export interface StorjFileMetadata {
  fileName: string;
  mimeType: string;
  originalSize: number;
  encryptionIv: string;
  encryptionSalt: string;
  fileHash: FileHash;
  uploadedBy: string;
  chunkCount?: number;
  tags?: string[];
  description?: string;
}

export interface UploadProgress {
  uploadId: string;
  fileName: string;
  progress: number; // 0-100
  status: 'pending' | 'uploading' | 'processing' | 'completed' | 'error';
  error?: string;
}

export interface DownloadProgress {
  downloadId: string;
  fileName: string;
  progress: number; // 0-100
  status: 'pending' | 'downloading' | 'decrypting' | 'completed' | 'error';
  error?: string;
}

class StorjService {
  private uplink: any = null;
  private project: any = null;
  private bucketName: string;
  private isInitialized = false;
  
  // Progress tracking
  private uploadProgressCallbacks = new Map<string, (progress: UploadProgress) => void>();
  private downloadProgressCallbacks = new Map<string, (progress: DownloadProgress) => void>();

  constructor() {
    this.bucketName = process.env.STORJ_BUCKET_NAME || 'mostlyflys-storage';
  }

  /**
   * Initialize Storj connection
   */
  async initialize(): Promise<void> {
    try {
      if (this.isInitialized) return;

      const accessGrant = process.env.STORJ_ACCESS_GRANT;
      if (!accessGrant) {
        throw new Error('STORJ_ACCESS_GRANT not configured');
      }

      // Initialize Uplink
      this.uplink = new Uplink();
      
      // Open project with access grant
      this.project = await this.uplink.openProject(accessGrant);
      
      // Ensure bucket exists
      await this.ensureBucket();
      
      this.isInitialized = true;
      console.log('✅ Storj service initialized successfully');
    } catch (error) {
      console.error('❌ Storj initialization failed:', error);
      throw new Error(`Failed to initialize Storj: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Ensure the bucket exists
   */
  private async ensureBucket(): Promise<void> {
    try {
      // Try to get bucket info
      await this.project.statBucket(this.bucketName);
    } catch (error) {
      // Bucket doesn't exist, create it
      try {
        await this.project.createBucket(this.bucketName);
        console.log(`📦 Created Storj bucket: ${this.bucketName}`);
      } catch (createError) {
        console.error('Failed to create bucket:', createError);
        throw createError;
      }
    }
  }

  /**
   * Generate unique file path for user
   */
  private generateFilePath(user: UnifiedUser, fileHash: string, fileName: string): string {
    const userPrefix = user.walletAddress || cryptoService.sha256(user.id).substring(0, 16);
    const timestamp = Date.now();
    return `users/${userPrefix}/files/${timestamp}_${fileHash.substring(0, 16)}/${fileName}`;
  }

  /**
   * Generate metadata path for user profile
   */
  generateProfilePath(user: UnifiedUser): string {
    const userPrefix = user.walletAddress || cryptoService.sha256(user.id).substring(0, 16);
    return `users/${userPrefix}/profile/metadata.json`;
  }

  /**
   * Upload file to Storj with encryption
   */
  async uploadFile(
    file: File, 
    user: UnifiedUser, 
    encryptionKey: string,
    onProgress?: (progress: UploadProgress) => void
  ): Promise<StorjFile> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const uploadId = cryptoService.generateRandomString(16);
    const updateProgress = (progress: Partial<UploadProgress>) => {
      const fullProgress: UploadProgress = {
        uploadId,
        fileName: file.name,
        progress: 0,
        status: 'pending',
        ...progress
      };
      
      if (onProgress) onProgress(fullProgress);
      const callback = this.uploadProgressCallbacks.get(uploadId);
      if (callback) callback(fullProgress);
    };

    try {
      updateProgress({ status: 'uploading', progress: 10 });

      // Hash the original file
      const fileHash = await cryptoService.hashFile(file);
      updateProgress({ progress: 20 });

      // Encrypt file for storage
      const encryptedData = await cryptoService.encryptFileForStorage(file, encryptionKey);
      updateProgress({ progress: 40 });

      // Generate Storj path
      const storjPath = this.generateFilePath(user, fileHash.sha256, file.name);
      
      // Prepare metadata
      const metadata: StorjFileMetadata = {
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        originalSize: file.size,
        encryptionIv: encryptedData.metadata.iv,
        encryptionSalt: encryptedData.metadata.salt,
        fileHash,
        uploadedBy: user.id,
        chunkCount: encryptedData.metadata.totalChunks
      };

      updateProgress({ status: 'processing', progress: 50 });

      // Upload encrypted chunks
      const chunkPromises = encryptedData.encryptedChunks.map(async (chunk, index) => {
        const chunkPath = `${storjPath}/chunk_${index}`;
        const upload = await this.project.uploadObject(this.bucketName, chunkPath);
        
        return new Promise<void>((resolve, reject) => {
          const reader = chunk.stream().getReader();
          
          const pump = async () => {
            try {
              const { done, value } = await reader.read();
              if (done) {
                await upload.commit();
                resolve();
                return;
              }
              
              await upload.write(value);
              pump();
            } catch (error) {
              await upload.abort();
              reject(error);
            }
          };
          
          pump();
        });
      });

      // Wait for all chunks to upload
      await Promise.all(chunkPromises);
      updateProgress({ progress: 80 });

      // Upload metadata
      const metadataPath = `${storjPath}/metadata.json`;
      const metadataUpload = await this.project.uploadObject(this.bucketName, metadataPath);
      const metadataBuffer = new TextEncoder().encode(JSON.stringify(metadata));
      await metadataUpload.write(metadataBuffer);
      await metadataUpload.commit();

      updateProgress({ progress: 90 });

      // Create StorjFile record
      const storjFile: StorjFile = {
        path: storjPath,
        hash: fileHash.sha256,
        size: file.size,
        uploadedAt: Date.now(),
        metadata
      };

      updateProgress({ status: 'completed', progress: 100 });

      console.log(`✅ File uploaded to Storj: ${file.name}`);
      return storjFile;

    } catch (error) {
      console.error('❌ Storj upload failed:', error);
      updateProgress({ 
        status: 'error', 
        error: error instanceof Error ? error.message : 'Upload failed' 
      });
      throw new Error(`Storj upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Download and decrypt file from Storj
   */
  async downloadFile(
    storjPath: string,
    encryptionKey: string,
    onProgress?: (progress: DownloadProgress) => void
  ): Promise<File> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const downloadId = cryptoService.generateRandomString(16);
    const updateProgress = (progress: Partial<DownloadProgress>) => {
      const fullProgress: DownloadProgress = {
        downloadId,
        fileName: 'unknown',
        progress: 0,
        status: 'pending',
        ...progress
      };
      
      if (onProgress) onProgress(fullProgress);
      const callback = this.downloadProgressCallbacks.get(downloadId);
      if (callback) callback(fullProgress);
    };

    try {
      updateProgress({ status: 'downloading', progress: 10 });

      // Download metadata first
      const metadataPath = `${storjPath}/metadata.json`;
      const metadataDownload = await this.project.downloadObject(this.bucketName, metadataPath);
      const metadataBuffer = await this.streamToBuffer(metadataDownload);
      const metadata: StorjFileMetadata = JSON.parse(new TextDecoder().decode(metadataBuffer));
      
      updateProgress({ fileName: metadata.fileName, progress: 20 });

      // Download all chunks
      const chunks: Blob[] = [];
      const chunkCount = metadata.chunkCount || 1;
      
      for (let i = 0; i < chunkCount; i++) {
        const chunkPath = `${storjPath}/chunk_${i}`;
        const chunkDownload = await this.project.downloadObject(this.bucketName, chunkPath);
        const chunkBuffer = await this.streamToBuffer(chunkDownload);
        chunks.push(new Blob([chunkBuffer]));
        
        updateProgress({ progress: 20 + (60 * (i + 1) / chunkCount) });
      }

      updateProgress({ status: 'decrypting', progress: 85 });

      // Decrypt file
      const decryptedFile = await cryptoService.decryptFileFromStorage(
        chunks,
        metadata,
        encryptionKey
      );

      updateProgress({ progress: 95 });

      // Verify file integrity
      const isValid = await cryptoService.verifyFileIntegrity(decryptedFile, metadata.fileHash);
      if (!isValid) {
        throw new Error('File integrity verification failed');
      }

      updateProgress({ status: 'completed', progress: 100 });

      console.log(`✅ File downloaded from Storj: ${metadata.fileName}`);
      return decryptedFile;

    } catch (error) {
      console.error('❌ Storj download failed:', error);
      updateProgress({ 
        status: 'error', 
        error: error instanceof Error ? error.message : 'Download failed' 
      });
      throw new Error(`Storj download failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Upload hashed metadata to Storj
   */
  async uploadMetadata(
    metadata: object,
    path: string,
    encryptionKey?: string
  ): Promise<{ hash: string; path: string }> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      let dataToUpload = JSON.stringify(metadata);
      
      // Optionally encrypt metadata
      if (encryptionKey) {
        const encrypted = cryptoService.encrypt(dataToUpload, encryptionKey);
        dataToUpload = JSON.stringify(encrypted);
      }

      // Upload to Storj
      const upload = await this.project.uploadObject(this.bucketName, path);
      const buffer = new TextEncoder().encode(dataToUpload);
      await upload.write(buffer);
      await upload.commit();

      // Generate hash
      const hash = cryptoService.hashMetadata(metadata);

      console.log(`✅ Metadata uploaded to Storj: ${path}`);
      return { hash, path };

    } catch (error) {
      console.error('❌ Metadata upload failed:', error);
      throw new Error(`Metadata upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Download and decrypt metadata from Storj
   */
  async downloadMetadata(path: string, encryptionKey?: string): Promise<object> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const download = await this.project.downloadObject(this.bucketName, path);
      const buffer = await this.streamToBuffer(download);
      let dataString = new TextDecoder().decode(buffer);

      // Decrypt if encrypted
      if (encryptionKey) {
        const encryptedData = JSON.parse(dataString);
        const decrypted = cryptoService.decrypt(
          encryptedData.encrypted,
          encryptionKey,
          encryptedData.iv,
          encryptedData.salt
        );
        if (!decrypted.success) {
          throw new Error('Failed to decrypt metadata');
        }
        dataString = decrypted.decrypted;
      }

      return JSON.parse(dataString);

    } catch (error) {
      console.error('❌ Metadata download failed:', error);
      throw new Error(`Metadata download failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Delete file from Storj
   */
  async deleteFile(storjPath: string): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // Get metadata to know chunk count
      const metadataPath = `${storjPath}/metadata.json`;
      
      try {
        const metadataDownload = await this.project.downloadObject(this.bucketName, metadataPath);
        const metadataBuffer = await this.streamToBuffer(metadataDownload);
        const metadata: StorjFileMetadata = JSON.parse(new TextDecoder().decode(metadataBuffer));
        
        // Delete all chunks
        const chunkCount = metadata.chunkCount || 1;
        for (let i = 0; i < chunkCount; i++) {
          const chunkPath = `${storjPath}/chunk_${i}`;
          try {
            await this.project.deleteObject(this.bucketName, chunkPath);
          } catch (error) {
            console.warn(`Failed to delete chunk ${i}:`, error);
          }
        }
      } catch (error) {
        console.warn('Failed to get metadata for deletion:', error);
      }

      // Delete metadata
      try {
        await this.project.deleteObject(this.bucketName, metadataPath);
      } catch (error) {
        console.warn('Failed to delete metadata:', error);
      }

      console.log(`🗑️ File deleted from Storj: ${storjPath}`);

    } catch (error) {
      console.error('❌ Storj deletion failed:', error);
      throw new Error(`Storj deletion failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * List user's files
   */
  async listUserFiles(user: UnifiedUser): Promise<StorjFile[]> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const userPrefix = user.walletAddress || cryptoService.sha256(user.id).substring(0, 16);
      const prefix = `users/${userPrefix}/files/`;
      
      const objects = await this.project.listObjects(this.bucketName, {
        prefix,
        recursive: true
      });

      const files: StorjFile[] = [];
      const processedPaths = new Set<string>();

      for await (const object of objects) {
        if (object.key.endsWith('/metadata.json')) {
          const basePath = object.key.replace('/metadata.json', '');
          
          if (processedPaths.has(basePath)) continue;
          processedPaths.add(basePath);

          try {
            const download = await this.project.downloadObject(this.bucketName, object.key);
            const buffer = await this.streamToBuffer(download);
            const metadata: StorjFileMetadata = JSON.parse(new TextDecoder().decode(buffer));
            
            files.push({
              path: basePath,
              hash: metadata.fileHash.sha256,
              size: metadata.originalSize,
              uploadedAt: object.system?.created?.getTime() || Date.now(),
              metadata
            });
          } catch (error) {
            console.warn(`Failed to process metadata for ${object.key}:`, error);
          }
        }
      }

      return files.sort((a, b) => b.uploadedAt - a.uploadedAt);

    } catch (error) {
      console.error('❌ Failed to list files:', error);
      throw new Error(`Failed to list files: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Helper: Convert stream to buffer
   */
  private async streamToBuffer(stream: any): Promise<ArrayBuffer> {
    const chunks: Uint8Array[] = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    
    const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const result = new Uint8Array(totalLength);
    let offset = 0;
    
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.length;
    }
    
    return result.buffer;
  }

  /**
   * Register progress callback
   */
  onUploadProgress(uploadId: string, callback: (progress: UploadProgress) => void): void {
    this.uploadProgressCallbacks.set(uploadId, callback);
  }

  /**
   * Register download progress callback  
   */
  onDownloadProgress(downloadId: string, callback: (progress: DownloadProgress) => void): void {
    this.downloadProgressCallbacks.set(downloadId, callback);
  }

  /**
   * Clean up service
   */
  async destroy(): void {
    if (this.project) {
      await this.project.close();
    }
    if (this.uplink) {
      await this.uplink.close();
    }
    
    this.uploadProgressCallbacks.clear();
    this.downloadProgressCallbacks.clear();
    this.isInitialized = false;
  }
}

// Singleton instance
export const storjService = new StorjService();