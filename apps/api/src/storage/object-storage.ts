import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createReadStream, promises as fs } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

class ObjectStorageError extends Error {
  constructor(message: string, readonly code: string, readonly cause?: unknown) {
    super(message);
    this.name = 'ObjectStorageError';
  }
}

const getR2Config = () => ({
  accountId: process.env.R2_ACCOUNT_ID?.trim() ?? '',
  accessKeyId: process.env.R2_ACCESS_KEY_ID?.trim() ?? '',
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY?.trim() ?? '',
  bucketName: process.env.R2_BUCKET_NAME?.trim() ?? ''
});

const r2Mode = (): 'enabled' | 'disabled' | 'invalid' => {
  const cfg = getR2Config();
  const values = [cfg.accountId, cfg.accessKeyId, cfg.secretAccessKey, cfg.bucketName];
  const provided = values.filter(Boolean).length;
  if (provided === 0) return 'disabled';
  if (provided === values.length) return 'enabled';
  return 'invalid';
};

let s3Client: S3Client | null = null;

const getS3 = (): S3Client => {
  const mode = r2Mode();
  if (mode === 'invalid') {
    throw new ObjectStorageError(
      'R2 configuration is incomplete. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME.',
      'R2_CONFIG_INCOMPLETE'
    );
  }
  if (mode === 'disabled') throw new ObjectStorageError('R2 is not configured', 'R2_DISABLED');
  if (!s3Client) {
    const cfg = getR2Config();
    s3Client = new S3Client({
      region: 'auto',
      endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey
      }
    });
  }
  return s3Client;
};

const localRoot = () =>
  resolve(process.env.LOCAL_UPLOAD_DIR?.trim() || join(process.cwd(), 'uploads', 'objects'));

const localPath = (key: string) => join(localRoot(), key);

export const objectStorage = {
  mode: (): 'r2' | 'local' => {
    const mode = r2Mode();
    if (mode === 'invalid') {
      throw new ObjectStorageError(
        'R2 configuration is incomplete. Set all four R2_* variables or none.',
        'R2_CONFIG_INCOMPLETE'
      );
    }
    return mode === 'enabled' ? 'r2' : 'local';
  },

  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    if (objectStorage.mode() === 'r2') {
      const bucket = getR2Config().bucketName;
      try {
        await getS3().send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: body,
            ContentType: contentType
          })
        );
        return;
      } catch (error) {
        throw new ObjectStorageError('Failed to upload object to R2', 'R2_PUT_FAILED', error);
      }
    }
    const path = localPath(key);
    await fs.mkdir(dirname(path), { recursive: true });
    await fs.writeFile(path, body);
  },

  async deleteObject(key: string): Promise<void> {
    if (objectStorage.mode() === 'r2') {
      const bucket = getR2Config().bucketName;
      try {
        await getS3().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
        return;
      } catch (error) {
        throw new ObjectStorageError('Failed to delete object from R2', 'R2_DELETE_FAILED', error);
      }
    }
    try {
      await fs.unlink(localPath(key));
    } catch {
      /* ignore */
    }
  },

  async presignedGetUrl(key: string, fileName: string, expiresSeconds = 900): Promise<string | null> {
    if (objectStorage.mode() !== 'r2') return null;
    const bucket = getR2Config().bucketName;
    const cmd = new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${encodeURIComponent(fileName)}"`
    });
    try {
      return getSignedUrl(getS3(), cmd, { expiresIn: expiresSeconds });
    } catch (error) {
      throw new ObjectStorageError('Failed to generate presigned download URL', 'R2_SIGN_FAILED', error);
    }
  },

  /**
   * Presigned PUT for browser → R2 direct upload. Client must send the same Content-Type header.
   */
  async presignedPutUrl(key: string, contentType: string, expiresSeconds = 900): Promise<string> {
    if (objectStorage.mode() !== 'r2') {
      throw new ObjectStorageError('Presigned upload requires R2', 'R2_PRESIGNED_PUT_UNAVAILABLE');
    }
    const bucket = getR2Config().bucketName;
    const cmd = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType
    });
    try {
      return getSignedUrl(getS3(), cmd, { expiresIn: expiresSeconds });
    } catch (error) {
      throw new ObjectStorageError('Failed to generate presigned upload URL', 'R2_SIGN_FAILED', error);
    }
  },

  /** Verify object exists after direct upload; used before persisting DB row. */
  async headObjectMeta(
    key: string
  ): Promise<{ contentLength: number; contentType: string | undefined } | null> {
    if (objectStorage.mode() === 'r2') {
      const bucket = getR2Config().bucketName;
      try {
        const out = await getS3().send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        const len = out.ContentLength;
        if (len === undefined || len < 0) return null;
        return { contentLength: Number(len), contentType: out.ContentType };
      } catch (error: unknown) {
        const meta =
          error && typeof error === 'object' && '$metadata' in error
            ? (error as { $metadata?: { httpStatusCode?: number } }).$metadata
            : undefined;
        if (meta?.httpStatusCode === 404) return null;
        const name = error && typeof error === 'object' && 'name' in error ? String((error as Error).name) : '';
        if (name === 'NotFound' || name === 'NoSuchKey') return null;
        throw new ObjectStorageError('Failed to verify upload in R2', 'R2_HEAD_FAILED', error);
      }
    }
    try {
      const st = await fs.stat(localPath(key));
      return { contentLength: st.size, contentType: undefined };
    } catch {
      return null;
    }
  },

  createReadStream(key: string) {
    if (objectStorage.mode() === 'r2') {
      throw new Error('Streaming reads are only supported for local storage; use presigned URL for R2');
    }
    return createReadStream(localPath(key));
  },

  async readFileBuffer(key: string): Promise<Buffer> {
    if (objectStorage.mode() === 'r2') {
      const bucket = getR2Config().bucketName;
      try {
        const out = await getS3().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        const bytes = await out.Body?.transformToByteArray();
        if (!bytes) throw new ObjectStorageError('Empty object body', 'R2_EMPTY_BODY');
        return Buffer.from(bytes);
      } catch (error) {
        if (error instanceof ObjectStorageError) throw error;
        throw new ObjectStorageError('Failed to read object from R2', 'R2_GET_FAILED', error);
      }
    }
    return fs.readFile(localPath(key));
  }
};
