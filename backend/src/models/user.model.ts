/**
 * User Model - Database access layer
 * Query builder per tabella users
 * 
 * La tabella `users` contiene gli account applicativi. I profili
 * professionali, ad esempio quello del medico, restano separati.
 */

import { PoolConnection } from 'mysql2/promise';
import { query, queryOne } from '../config/database';
import { User, UserRole, UserStatus } from '../types';
import { logger } from '../utils/logger';

/**
 * CREATE TABLE users (
 *   id INT PRIMARY KEY AUTO_INCREMENT,
 *   email VARCHAR(100) UNIQUE NOT NULL,
 *   name VARCHAR(100) NOT NULL,
 *   surname VARCHAR(100) NOT NULL,
 *   password_hash VARCHAR(255) NOT NULL,
 *   role ENUM('admin', 'director', 'head_doctor', 'doctor', 'nurse', 'receptionist') NOT NULL,
 *   status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
 *   created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 *   updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 *   last_login DATETIME,
 *   INDEX idx_email (email),
 *   INDEX idx_role (role),
 *   INDEX idx_status (status)
 * );
 */

interface UserRow {
  id: number;
  email: string;
  name: string;
  surname: string;
  password_hash: string;
  role: UserRole;
  status: UserStatus;
  created_at: Date;
  updated_at: Date;
  last_login: Date | null;
}

/**
 * Mappa row database a User interface
 */
function mapRowToUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    surname: row.surname,
    role: row.role,
    status: row.status,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastLogin: row.last_login || undefined
  };
}

/**
 * Crea nuovo utente
 */
export async function createUser(
  email: string,
  name: string,
  surname: string,
  passwordHash: string,
  role: UserRole,
  status: UserStatus = UserStatus.ACTIVE,
  connection?: PoolConnection
): Promise<User> {
  const sql = `
    INSERT INTO users (email, name, surname, password_hash, role, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  const values = [email, name, surname, passwordHash, role, status];
  const result = connection
    ? ((await connection.execute(sql, values))[0] as any)
    : await queryOne(sql, values);

  if (result.affectedRows === 0) {
    throw new Error('Failed to create user');
  }

  // Recupera l'utente appena creato
  const newUser = await getUserById(result.lastInsertId || result.insertId, connection);
  if (!newUser) {
    throw new Error('User created but could not be retrieved');
  }

  logger.info(`✅ User created: ${email} (ID: ${newUser.id})`);
  return newUser;
}

/**
 * Trova utente per ID
 */
export async function getUserById(id: number, connection?: PoolConnection): Promise<User | null> {
  const sql = 'SELECT * FROM users WHERE id = ?';
  const rows = connection
    ? ((await connection.execute(sql, [id]))[0] as UserRow[])
    : await query<UserRow>(sql, [id]);

  if (rows.length === 0) {
    return null;
  }

  return mapRowToUser(rows[0]);
}

/**
 * Trova utente per email
 * Usato per login
 */
export async function getUserByEmail(email: string): Promise<User | null> {
  const sql = 'SELECT * FROM users WHERE email = ?';
  const rows = await query<UserRow>(sql, [email]);

  if (rows.length === 0) {
    return null;
  }

  return mapRowToUser(rows[0]);
}

/**
 * Elenca utenti con filtri opzionali
 */
export async function listUsers(
  filters?: {
    role?: UserRole;
    status?: UserStatus;
    limit?: number;
    offset?: number;
  }
): Promise<{ users: User[]; total: number }> {
  let sql = 'SELECT * FROM users WHERE 1=1';
  const params: any[] = [];

  if (filters?.role) {
    sql += ' AND role = ?';
    params.push(filters.role);
  }

  if (filters?.status) {
    sql += ' AND status = ?';
    params.push(filters.status);
  }

  // Count totale
  const countSql = sql.replace('SELECT *', 'SELECT COUNT(*) as count');
  const countRows = await query<{ count: number }>(countSql, params);
  const total = countRows[0]?.count || 0;

  // Applica pagination
  const limit = filters?.limit || 50;
  const offset = filters?.offset || 0;
  sql += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
  params.push(limit, offset);

  const rows = await query<UserRow>(sql, params);
  const users = rows.map(mapRowToUser);

  return { users, total };
}

/**
 * Aggiorna utente
 */
export async function updateUser(
  id: number,
  updates: Partial<{
    email: string;
    name: string;
    surname: string;
    role: UserRole;
    status: UserStatus;
    passwordHash: string;
  }>,
  connection?: PoolConnection
): Promise<User> {
  const fields: string[] = [];
  const values: any[] = [];

  if (updates.email !== undefined) {
    fields.push('email = ?');
    values.push(updates.email);
  }
  if (updates.name !== undefined) {
    fields.push('name = ?');
    values.push(updates.name);
  }
  if (updates.surname !== undefined) {
    fields.push('surname = ?');
    values.push(updates.surname);
  }
  if (updates.role !== undefined) {
    fields.push('role = ?');
    values.push(updates.role);
  }
  if (updates.status !== undefined) {
    fields.push('status = ?');
    values.push(updates.status);
  }
  if (updates.passwordHash !== undefined) {
    fields.push('password_hash = ?');
    values.push(updates.passwordHash);
  }

  if (fields.length === 0) {
    const user = await getUserById(id, connection);
    if (!user) throw new Error('User not found');
    return user;
  }

  values.push(id);
  const sql = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;

  const result = connection
    ? ((await connection.execute(sql, values))[0] as any)
    : await queryOne(sql, values);

  if (result.affectedRows === 0) {
    throw new Error(`User with ID ${id} not found`);
  }

  const updatedUser = await getUserById(id, connection);
  if (!updatedUser) throw new Error('Failed to retrieve updated user');

  logger.info(`✅ User updated: ID ${id}`);
  return updatedUser;
}

/**
 * Registra ultimo login
 * Chiamato dopo login riuscito
 */
export async function recordLastLogin(id: number): Promise<void> {
  const sql = 'UPDATE users SET last_login = NOW() WHERE id = ?';
  await queryOne(sql, [id]);
}

/**
 * Verifica se email esiste
 */
export async function emailExists(email: string): Promise<boolean> {
  const user = await getUserByEmail(email);
  return user !== null;
}

/**
 * Elimina utente (soft delete via status)
 */
export async function deactivateUser(id: number): Promise<void> {
  await updateUser(id, { status: UserStatus.INACTIVE });
  logger.info(`✅ User deactivated: ID ${id}`);
}
