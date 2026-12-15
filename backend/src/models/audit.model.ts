import { PoolConnection } from 'mysql2/promise';
import { pool } from '../config/database';

export interface AuditEventInput {
  userId?: number | null;
  action: string;
  entityType: string;
  entityId: string | number;
  oldValues?: unknown;
  newValues?: unknown;
}

export async function recordAuditEvent(
  event: AuditEventInput,
  connection?: PoolConnection
): Promise<void> {
  const db = connection || pool!;
  await db.execute(
    `INSERT INTO audit_events
       (user_id, action, entity_type, entity_id, old_values, new_values)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      event.userId || null,
      event.action,
      event.entityType,
      String(event.entityId),
      event.oldValues === undefined ? null : JSON.stringify(event.oldValues),
      event.newValues === undefined ? null : JSON.stringify(event.newValues)
    ]
  );
}
