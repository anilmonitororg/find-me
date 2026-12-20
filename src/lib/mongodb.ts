import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';

interface MongoMemoryInstance {
  getUri(dbName?: string): string;
  stop(): Promise<boolean>;
}

interface MongoGlobalState {
  connPromise: Promise<typeof mongoose> | null;
  mongod: MongoMemoryInstance | null;
  uri: string | null;
  envLoaded: boolean;
}

const globalForMongo = globalThis as unknown as {
  __findMeMongo?: MongoGlobalState;
};

function getMongoState(): MongoGlobalState {
  if (!globalForMongo.__findMeMongo) {
    globalForMongo.__findMeMongo = {
      connPromise: null,
      mongod: null,
      uri: null,
      envLoaded: false,
    };
  }
  return globalForMongo.__findMeMongo;
}

function loadLocalEnvFiles(): void {
  const state = getMongoState();
  if (state.envLoaded) return;
  state.envLoaded = true;

  if (
    process.env.VERCEL === '1' ||
    process.env.NODE_ENV === 'test' ||
    process.env.FINDME_EPHEMERAL_DB === '1'
  ) {
    return;
  }

  for (const fileName of ['.env.local', '.env']) {
    const fullPath = path.join(/*turbopackIgnore: true*/ process.cwd(), fileName);
    if (fs.existsSync(fullPath)) {
      try {
        process.loadEnvFile(fullPath);
      } catch {
        // Ignore parse failures if already loaded
      }
    }
  }
}

export async function connectDB(): Promise<typeof mongoose> {
  loadLocalEnvFiles();
  const state = getMongoState();

  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (state.connPromise) {
    return state.connPromise;
  }

  state.connPromise = (async () => {
    const forceEphemeral =
      process.env.NODE_ENV === 'test' || process.env.FINDME_EPHEMERAL_DB === '1';
    let uri = forceEphemeral ? undefined : process.env.MONGODB_URI?.trim();

    if (!uri) {
      if (process.env.VERCEL === '1') {
        throw new Error(
          'MONGODB_URI environment variable is required on Vercel. Add your MongoDB Atlas URI in Vercel Project Settings -> Environment Variables.'
        );
      }

      const memPkg = 'mongodb-memory-server';
      const { MongoMemoryServer } = (await import(
        /* webpackIgnore: true */ memPkg
      )) as typeof import('mongodb-memory-server');

      const isTest = process.env.NODE_ENV === 'test' || process.env.FINDME_EPHEMERAL_DB === '1';

      if (isTest) {
        state.mongod = await MongoMemoryServer.create();
      } else {
        const dbPath = path.join(/*turbopackIgnore: true*/ process.cwd(), 'data', 'mongo');
        fs.mkdirSync(dbPath, { recursive: true });
        state.mongod = await MongoMemoryServer.create({
          instance: {
            dbPath,
            storageEngine: 'wiredTiger',
            dbName: 'findme',
          },
        });
      }
      uri = state.mongod.getUri('findme');
      console.log(
        `[Pin2Meet] MongoDB ready (${
          isTest ? 'ephemeral test instance' : 'persistent local ./data/mongo'
        })`
      );
    } else if (process.env.NODE_ENV !== 'production') {
      console.log('[Pin2Meet] Connecting to configured MONGODB_URI');
    }

    state.uri = uri;
    let hasExplicitDb = false;
    try {
      const parsed = new URL(uri);
      hasExplicitDb = parsed.pathname.length > 1;
    } catch {
      hasExplicitDb = false;
    }

    await mongoose.connect(uri, {
      ...(hasExplicitDb ? {} : { dbName: 'findme' }),
      bufferCommands: false,
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10,
    });
    return mongoose;
  })();

  try {
    return await state.connPromise;
  } catch (err) {
    state.connPromise = null;
    throw err;
  }
}

export async function disconnectDB(): Promise<void> {
  const state = getMongoState();
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (state.mongod) {
    await state.mongod.stop();
    state.mongod = null;
  }
  state.connPromise = null;
  state.uri = null;
}

export function getMongoModeLabel(): string {
  if (process.env.MONGODB_URI?.trim()) {
    return 'External MongoDB (MONGODB_URI)';
  }
  if (process.env.VERCEL === '1') {
    return 'Vercel (MONGODB_URI required)';
  }
  return 'Local Persistent MongoDB (./data/mongo)';
}
