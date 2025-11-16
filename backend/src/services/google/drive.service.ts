import { google, drive_v3 } from 'googleapis';
import { JWT } from 'google-auth-library';
import { Readable } from 'stream';
import config from '../../config';
import logger from '../../utils/logger';
import fs from 'fs';

export class GoogleDriveService {
  private drive: drive_v3.Drive;
  private auth: JWT;
  private rootFolderId: string;

  constructor() {
    this.auth = new JWT({
      keyFile: config.google.credentialsPath,
      scopes: ['https://www.googleapis.com/auth/drive'],
    });
    this.drive = google.drive({ version: 'v3', auth: this.auth });
    this.rootFolderId = config.google.driveFolderId;
  }

  /**
   * Get or create client folder structure
   * /ShiezenAI/clients/<client_id>/
   *   - media/
   *   - assessments/
   *   - plans/
   *   - weekly_reports/
   */
  async getOrCreateClientFolder(clientId: string): Promise<string> {
    // Check if client folder exists
    const query = `name='${clientId}' and '${this.rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const existingFolders = await this.drive.files.list({
      q: query,
      fields: 'files(id, name)',
    });

    if (existingFolders.data.files && existingFolders.data.files.length > 0) {
      return existingFolders.data.files[0].id!;
    }

    // Create client folder
    const clientFolder = await this.drive.files.create({
      requestBody: {
        name: clientId,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [this.rootFolderId],
      },
      fields: 'id',
    });

    const clientFolderId = clientFolder.data.id!;

    // Create subfolders
    const subfolders = ['media', 'assessments', 'plans', 'weekly_reports'];
    for (const subfolder of subfolders) {
      await this.drive.files.create({
        requestBody: {
          name: subfolder,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [clientFolderId],
        },
      });
    }

    logger.info(`Created folder structure for client: ${clientId}`);
    return clientFolderId;
  }

  async uploadFile(
    clientId: string,
    subfolder: 'media' | 'assessments' | 'plans' | 'weekly_reports',
    fileName: string,
    fileBuffer: Buffer,
    mimeType: string
  ): Promise<{ fileId: string; webViewLink: string }> {
    // Get client folder
    const clientFolderId = await this.getOrCreateClientFolder(clientId);

    // Get subfolder
    const subfolderQuery = `name='${subfolder}' and '${clientFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const subfolderResult = await this.drive.files.list({
      q: subfolderQuery,
      fields: 'files(id)',
    });

    if (!subfolderResult.data.files || subfolderResult.data.files.length === 0) {
      throw new Error(`Subfolder ${subfolder} not found`);
    }

    const subfolderId = subfolderResult.data.files[0].id!;

    // Upload file
    const fileMetadata: drive_v3.Schema$File = {
      name: fileName,
      parents: [subfolderId],
    };

    const media = {
      mimeType,
      body: Readable.from(fileBuffer),
    };

    const file = await this.drive.files.create({
      requestBody: fileMetadata,
      media,
      fields: 'id, webViewLink',
    });

    logger.info(`Uploaded file: ${fileName} for client: ${clientId}`);

    return {
      fileId: file.data.id!,
      webViewLink: file.data.webViewLink!,
    };
  }

  async uploadFromPath(
    clientId: string,
    subfolder: 'media' | 'assessments' | 'plans' | 'weekly_reports',
    fileName: string,
    filePath: string,
    mimeType: string
  ): Promise<{ fileId: string; webViewLink: string }> {
    const fileBuffer = fs.readFileSync(filePath);
    return this.uploadFile(clientId, subfolder, fileName, fileBuffer, mimeType);
  }

  async downloadFile(fileId: string): Promise<Buffer> {
    const response = await this.drive.files.get(
      {
        fileId,
        alt: 'media',
      },
      { responseType: 'arraybuffer' }
    );

    return Buffer.from(response.data as ArrayBuffer);
  }

  async getFileMetadata(fileId: string): Promise<drive_v3.Schema$File> {
    const response = await this.drive.files.get({
      fileId,
      fields: 'id, name, mimeType, size, createdTime, modifiedTime, webViewLink',
    });

    return response.data;
  }

  async listFiles(
    clientId: string,
    subfolder?: 'media' | 'assessments' | 'plans' | 'weekly_reports'
  ): Promise<drive_v3.Schema$File[]> {
    const clientFolderId = await this.getOrCreateClientFolder(clientId);

    let parentFolderId = clientFolderId;

    if (subfolder) {
      const subfolderQuery = `name='${subfolder}' and '${clientFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
      const subfolderResult = await this.drive.files.list({
        q: subfolderQuery,
        fields: 'files(id)',
      });

      if (subfolderResult.data.files && subfolderResult.data.files.length > 0) {
        parentFolderId = subfolderResult.data.files[0].id!;
      }
    }

    const filesQuery = `'${parentFolderId}' in parents and trashed=false`;
    const filesResult = await this.drive.files.list({
      q: filesQuery,
      fields: 'files(id, name, mimeType, size, createdTime, webViewLink)',
      orderBy: 'createdTime desc',
    });

    return filesResult.data.files || [];
  }

  async deleteFile(fileId: string): Promise<void> {
    await this.drive.files.delete({ fileId });
    logger.info(`Deleted file: ${fileId}`);
  }

  async makePublic(fileId: string): Promise<void> {
    await this.drive.permissions.create({
      fileId,
      requestBody: {
        role: 'reader',
        type: 'anyone',
      },
    });

    logger.info(`Made file public: ${fileId}`);
  }

  async getPublicUrl(fileId: string): Promise<string> {
    await this.makePublic(fileId);
    return `https://drive.google.com/uc?export=view&id=${fileId}`;
  }
}

export default new GoogleDriveService();
