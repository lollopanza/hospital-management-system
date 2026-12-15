import fs from 'fs';
import path from 'path';
import { pool } from './config/database';
import { logger } from './utils/logger';
import * as bcrypt from 'bcryptjs';

/**
 * Migration Runner
 * Executes all SQL migration files in order
 */

async function runMigrations() {
  const migrationsDir = path.join(__dirname, 'migrations');
  
  if (!fs.existsSync(migrationsDir)) {
    logger.error('Migrations directory not found:', migrationsDir);
    process.exit(1);
  }

  try {
    // Get all SQL files, sorted by name
    const files = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();

    logger.info(`Found ${files.length} migration files`);

    for (const file of files) {
      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, 'utf-8');

      logger.info(`Running migration: ${file}`);

      // Split by semicolon and execute each statement
      const statements = sql.split(';')
        .map(stmt => stmt.trim())
        .filter(stmt => stmt.length > 0);

      for (const statement of statements) {
        try {
          const conn = await pool!.getConnection();
          await conn.query(statement);
          conn.release();
        } catch (error) {
          if (error instanceof Error && error.message.includes('already exists')) {
            logger.warn(`Skipped (already exists): ${file}`);
          } else {
            throw error;
          }
        }
      }

      logger.info(`✅ Completed: ${file}`);
    }

    // Insert demo users
    await insertDemoUsers();

    logger.info('✅ All migrations completed successfully!');
    process.exit(0);
  } catch (error) {
    logger.error('Migration failed:', error);
    process.exit(1);
  }
}

async function insertDemoUsers() {
  try {
    const conn = await pool!.getConnection();

    // Demo users with hashed passwords
    const demoUsers = [
      {
        email: 'admin@hospital.com',
        name: 'Admin',
        surname: 'Hospital',
        password: 'admin123',
        role: 'admin'
      },
      {
        email: 'director@hospital.com',
        name: 'Director',
        surname: 'Hospital',
        password: 'director123',
        role: 'director'
      },
      {
        email: 'head.doctor@hospital.com',
        name: 'Head',
        surname: 'Doctor',
        password: 'doctor123',
        role: 'head_doctor'
      },
      {
        email: 'doctor@hospital.com',
        name: 'Doctor',
        surname: 'Test',
        password: 'password123',
        role: 'doctor'
      },
      {
        email: 'nurse@hospital.com',
        name: 'Nurse',
        surname: 'Test',
        password: 'nurse123',
        role: 'nurse'
      },
      {
        email: 'receptionist@hospital.com',
        name: 'Receptionist',
        surname: 'Test',
        password: 'receptionist123',
        role: 'receptionist'
      }
    ];

    for (const user of demoUsers) {
      const passwordHash = await bcrypt.hash(user.password, 10);

      await conn.query(
        `INSERT IGNORE INTO users (email, name, surname, password_hash, role, status)
         VALUES (?, ?, ?, ?, ?, 'active')`,
        [user.email, user.name, user.surname, passwordHash, user.role]
      );
    }

    conn.release();
    logger.info('✅ Demo users inserted');
  } catch (error) {
    logger.error('Failed to insert demo users:', error);
  }
}

// Run if executed directly
if (require.main === module) {
  runMigrations();
}

export { runMigrations };
