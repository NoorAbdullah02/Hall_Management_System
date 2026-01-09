import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// For query purposes
// For query purposes
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    throw new Error('DATABASE_URL is not defined in environment variables');
}

// Singleton pattern for database connection in development to prevent exhaustion
const globalQueryClient = global as unknown as { queryClient: postgres.Sql<{}> };

const queryClient = globalQueryClient.queryClient || postgres(connectionString, { ssl: 'require' });

if (process.env.NODE_ENV !== 'production') {
    globalQueryClient.queryClient = queryClient;
}

export const db = drizzle(queryClient, { schema });

export type Database = typeof db;
