import { createConnection } from 'mysql2/promise';

async function main() {
  try {
    const conn = await createConnection({
      host: '127.0.0.1',     // oppure 'localhost'
      port: 3306,
      user: 'root',
      password: '',           // vuoto per XAMPP di default
      database: 'hospital_db'
    });
    const [rows] = await conn.query('SELECT 1');
    console.log('CONNESSIONE OK!!!', rows);
    await conn.end();
  } catch (error) {
    console.error('CONNESSIONE FALLITA!', error);
  }
}

main();