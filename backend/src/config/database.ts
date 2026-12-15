import * as mysql from 'mysql2/promise';
import { Pool, PoolConnection } from 'mysql2/promise';
import { env } from './env';
import { logger } from '../utils/logger';

export let pool: Pool | null = null;

/**
 * Inizializza il pool di connessioni MySQL e stampa i dettagli dei parametri usati.
 */
export async function initializeDatabase(): Promise<void> {
  try {
    logger.info('📊 Parametri connessione DB:');
    logger.info(`   Host: ${env.database.host}`);
    logger.info(`   Port: ${env.database.port}`);
    logger.info(`   User: ${env.database.user}`);
    logger.info(`   DB:   ${env.database.name}`);

    pool = mysql.createPool({
      host: env.database.host,
      port: env.database.port,
      user: env.database.user,
      password: env.database.password,
      database: env.database.name,
      connectionLimit: env.database.connectionLimit,
      waitForConnections: env.database.waitForConnections,
      queueLimit: env.database.queueLimit,
      enableKeepAlive: env.database.enableKeepAlive,
      keepAliveInitialDelay: 0,
      connectTimeout: 10000,
      charset: 'utf8mb4',
      // Il server MySQL salva i DATETIME nell'ora locale. Interpretarli come
      // UTC spostava ricoveri e visite di due ore durante l'ora legale.
      timezone: 'local'
    });

    // Test immediato della connessione
    const connection = await pool.getConnection();
    await connection.ping();
    connection.release();

    logger.info(
      `✅ Database connection pool created (${env.database.name} @ ${env.database.host}:${env.database.port})`
    );
  } catch (error: any) {
    logger.error('❌ Failed to initialize database');
    logger.error('Error (string):', String(error));
    logger.error('Error (object):', JSON.stringify(error, null, 2));
    if (error && typeof error === 'object') {
      logger.error('Error.message:', error.message);
      logger.error('Error.code:', error.code);
      logger.error('Error.stack:', error.stack);
    }
    throw error;
  }
}

/**
 * Ottieni una connessione dal pool
 * @returns PoolConnection pronta per query
 */
export async function getConnection(): Promise<PoolConnection> {
  if (!pool) {
    throw new Error('Database pool not initialized. Call initializeDatabase() first.');
  }

  try {
    return await pool.getConnection();
  } catch (error) {
    logger.error('❌ Failed to get database connection', error);
    throw error;
  }
}

/**
 * Esegui query con connection dal pool
 */
export async function query<T = any>(
  sql: string,
  values?: any[]
): Promise<T[]> {
  let connection: PoolConnection | null = null;
  try {
    connection = await getConnection();
    const [rows] = await connection.execute(sql, values);
    return rows as T[];
  } catch (error) {
    logger.error(`❌ Query failed: ${sql}`, error);
    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

/**
 * Esegui query singola (INSERT, UPDATE, DELETE)
 */
export async function queryOne(
  sql: string,
  values?: any[]
): Promise<{ insertId: number; lastInsertId: number; affectedRows: number }> {
  let connection: PoolConnection | null = null;
  try {
    connection = await getConnection();
    const [result] = await connection.execute(sql, values);
    const resultSet = result as any;
    const insertId = resultSet.insertId || 0;
    return {
      insertId,
      lastInsertId: insertId,
      affectedRows: resultSet.affectedRows || 0
    };
  } catch (error) {
    logger.error(`❌ Query failed: ${sql}`, error);
    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

/**
 * Esegui transazione
 */
export async function transaction<T>(
  callback: (connection: PoolConnection) => Promise<T>
): Promise<T> {
  let connection: PoolConnection | null = null;
  try {
    connection = await getConnection();
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    if (connection) await connection.rollback();
    logger.error('❌ Transaction failed and rolled back', error);
    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

/**
 * Chiudi il pool (testing/manual)
 */
export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    logger.info('✅ Database pool closed');
  }
}

export { Pool, PoolConnection };
