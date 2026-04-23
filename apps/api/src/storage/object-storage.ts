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
import { config } from '../config';

class ObjectStorageError extends Error {
  constructor(message: string, readonly code: string, readonly cause?: unknown) {
    super(message);
    this.name = 'ObjectStorageError';
  }
}

// config.storage.r2 is non-null only when all four R2_* vars passed Zod validation at startup.
// Partial config is impossible here — the schema rejects it before the process boots.
const isR2Enabled = (): boolean => config.storage.r2 !== null;

let s3Client: S3Client | null = null;

const getS3 = (): S3Client => {
  const r2 = config.storage.r2;
  if (!r2) throw new ObjectStorageError('R2 is not configured', 'R2_DISABLED');
  if (!s3Client) {
    s3Client = new S3Client({
      region: 'auto',
      endpoint: `https://${r2.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: r2.accessKeyId,
        secretAccessKey: r2.secretAccessKey
      }
    });
  }
  return s3Client;
};

const localRoot = () =>
  resolve(config.storage.localUploadDir ?? join(process.cwd(), 'uploads', 'objects'));

const localPath = (key: string) => join(localRoot(), key);

export const objectStorage = {
  mode: (): 'r2' | 'local' => (isR2Enabled() ? 'r2' : 'local'),

  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    if (isR2Enabled()) {
      const bucket = config.storage.r2!.bucketName;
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
    if (isR2Enabled()) {
      const bucket = config.storage.r2!.bucketName;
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
    if (!isR2Enabled()) return null;
    const bucket = config.storage.r2!.bucketName;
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
    if (!isR2Enabled()) {
      throw new ObjectStorageError('Presigned upload requires R2', 'R2_PRESIGNED_PUT_UNAVAILABLE');
    }
    const bucket = config.storage.r2!.bucketName;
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
    if (isR2Enabled()) {
      const bucket = config.storage.r2!.bucketName;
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
    if (isR2Enabled()) {
      throw new Error('Streaming reads are only supported for local storage; use presigned URL for R2');
    }
    return createReadStream(localPath(key));
  },

  async readFileBuffer(key: string): Promise<Buffer> {
    if (isR2Enabled()) {
      const bucket = config.storage.r2!.bucketName;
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
