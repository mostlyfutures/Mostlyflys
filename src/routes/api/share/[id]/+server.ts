import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { storjService } from '$lib/services/storj';
import { hashData } from '$lib/utils/crypto';

// In a production app, this would be stored in a database or smart contract
// For now, we'll use a simple in-memory store
const sharedFiles = new Map<string, {
  fileHash: string;
  originalName: string;
  size: number;
  mimeType: string;
  sharedBy: string;
  sharedAt: string;
  expiresAt?: string;
  accessCode?: string;
  description?: string;
  storjPath: string;
  userPath: string;
}>();

export const GET: RequestHandler = async ({ params, url }) => {
  try {
    const shareId = params.id;
    const accessCode = url.searchParams.get('code');

    if (!shareId) {
      throw error(400, 'Share ID is required');
    }

    const sharedFile = sharedFiles.get(shareId);
    if (!sharedFile) {
      throw error(404, 'Shared file not found');
    }

    // Check if file has expired
    if (sharedFile.expiresAt && new Date(sharedFile.expiresAt) < new Date()) {
      throw error(410, 'Shared link has expired');
    }

    // Check access code if required
    if (sharedFile.accessCode) {
      if (!accessCode || accessCode !== sharedFile.accessCode) {
        throw error(401, 'Access code required');
      }
    }

    // Return file metadata (not the actual file content)
    return json({
      originalName: sharedFile.originalName,
      size: sharedFile.size,
      mimeType: sharedFile.mimeType,
      sharedBy: sharedFile.sharedBy,
      sharedAt: sharedFile.sharedAt,
      expiresAt: sharedFile.expiresAt,
      description: sharedFile.description
    });

  } catch (err) {
    console.error('Error getting shared file:', err);
    if (err instanceof Error && 'status' in err) {
      throw err;
    }
    throw error(500, 'Internal server error');
  }
};

export const POST: RequestHandler = async ({ params, request }) => {
  try {
    const shareId = params.id;
    const { accessCode } = await request.json();

    if (!shareId) {
      throw error(400, 'Share ID is required');
    }

    const sharedFile = sharedFiles.get(shareId);
    if (!sharedFile) {
      throw error(404, 'Shared file not found');
    }

    // Check if file has expired
    if (sharedFile.expiresAt && new Date(sharedFile.expiresAt) < new Date()) {
      throw error(410, 'Shared link has expired');
    }

    // Check access code if required
    if (sharedFile.accessCode) {
      if (!accessCode || accessCode !== sharedFile.accessCode) {
        throw error(401, 'Invalid access code');
      }
    }

    try {
      // Download file from Storj
      const fileBlob = await storjService.downloadFile(sharedFile.storjPath, sharedFile.userPath);
      
      // Convert blob to array buffer
      const arrayBuffer = await fileBlob.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);

      return new Response(uint8Array, {
        status: 200,
        headers: {
          'Content-Type': sharedFile.mimeType || 'application/octet-stream',
          'Content-Length': sharedFile.size.toString(),
          'Content-Disposition': `attachment; filename="${sharedFile.originalName}"`,
          'Cache-Control': 'no-cache'
        }
      });

    } catch (downloadError) {
      console.error('Error downloading file from Storj:', downloadError);
      throw error(500, 'Failed to download file');
    }

  } catch (err) {
    console.error('Error downloading shared file:', err);
    if (err instanceof Error && 'status' in err) {
      throw err;
    }
    throw error(500, 'Internal server error');
  }
};

// Helper function to create a share link (would be called from the main app)
export async function createShareLink(
  fileHash: string,
  originalName: string,
  size: number,
  mimeType: string,
  storjPath: string,
  userPath: string,
  sharedBy: string,
  options: {
    expiresInHours?: number;
    accessCode?: string;
    description?: string;
  } = {}
): Promise<string> {
  
  // Generate unique share ID
  const shareData = `${fileHash}-${Date.now()}-${Math.random()}`;
  const shareId = await hashData(shareData);
  
  const sharedFile = {
    fileHash,
    originalName,
    size,
    mimeType,
    storjPath,
    userPath,
    sharedBy,
    sharedAt: new Date().toISOString(),
    expiresAt: options.expiresInHours 
      ? new Date(Date.now() + options.expiresInHours * 60 * 60 * 1000).toISOString()
      : undefined,
    accessCode: options.accessCode,
    description: options.description
  };

  sharedFiles.set(shareId, sharedFile);
  
  return shareId;
}