import { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/database';
import { logger } from '../utils/logger';

export enum ResultInterpretation {
  NORMAL = 'normal',
  ABNORMAL_HIGH = 'abnormal_high',
  ABNORMAL_LOW = 'abnormal_low',
  CRITICAL = 'critical'
}

export interface ExamResultItemInput {
  analyteCode?: string;
  analyteName: string;
  numericValue?: number;
  textValue?: string;
  unit?: string;
  referenceMin?: string;
  referenceMax?: string;
  referenceText?: string;
  interpretation?: ResultInterpretation;
  notes?: string;
}

export interface ExamResult extends RowDataPacket {
  id: number;
  request_id: number;
  executed_date: Date;
  value: string;
  interpretation: ResultInterpretation;
  notes?: string;
  items: ExamResultItemInput[];
  created_at: Date;
  updated_at: Date;
}

export interface ExamResultDetail extends ExamResult {
  patient_id: number;
  patient_name: string;
  exam_type_id: number;
  exam_type_name: string;
  exam_unit?: string;
  normal_range?: string;
  requested_by: number;
  doctor_name: string;
}

function toFlag(value?: ResultInterpretation) {
  if (value === ResultInterpretation.ABNORMAL_HIGH) return 'high';
  if (value === ResultInterpretation.ABNORMAL_LOW) return 'low';
  if (value === ResultInterpretation.CRITICAL) return 'critical';
  return 'normal';
}

function fromFlag(value: string): ResultInterpretation {
  if (value === 'high') return ResultInterpretation.ABNORMAL_HIGH;
  if (value === 'low') return ResultInterpretation.ABNORMAL_LOW;
  if (value === 'critical') return ResultInterpretation.CRITICAL;
  return ResultInterpretation.NORMAL;
}

async function replaceItems(
  reportId: number,
  items: ExamResultItemInput[],
  connection: PoolConnection
) {
  await connection.execute('DELETE FROM exam_result_items WHERE exam_report_id = ?', [reportId]);
  for (const item of items) {
    await connection.execute(
      `INSERT INTO exam_result_items
         (exam_report_id, analyte_code, analyte_name, numeric_value, text_value, unit,
          reference_min, reference_max, reference_text, abnormal_flag, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        reportId,
        item.analyteCode || null,
        item.analyteName,
        item.numericValue ?? null,
        item.textValue ?? null,
        item.unit || null,
        item.referenceMin ?? null,
        item.referenceMax ?? null,
        item.referenceText || null,
        toFlag(item.interpretation),
        item.notes || null
      ]
    );
  }
}

export async function createExamResult(
  requestId: number,
  value: string,
  interpretation: ResultInterpretation,
  notes?: string,
  items?: ExamResultItemInput[],
  performedByUserId?: number,
  connection?: PoolConnection
): Promise<ExamResult> {
  const conn = connection || await pool!.getConnection();
  try {
    const [result] = await conn.execute<any>(
      `INSERT INTO exam_reports
         (exam_request_id, performed_at, validated_at, performed_by_user_id,
          validated_by_doctor_id, conclusion, status)
       VALUES (?, NOW(), NOW(), ?, (SELECT id FROM doctors WHERE user_id = ? LIMIT 1), ?, 'final')`,
      [requestId, performedByUserId || null, performedByUserId || null, notes || null]
    );
    const normalizedItems = items?.length ? items : [{
      analyteName: 'Result',
      textValue: value,
      interpretation,
      notes
    }];
    await replaceItems(result.insertId, normalizedItems, conn);
    const created = await getExamResultById(result.insertId, conn);
    logger.info(`Exam report created: ${result.insertId}`);
    return created!;
  } finally {
    if (!connection) conn.release();
  }
}

async function getReportRows(
  whereSql: string,
  params: any[],
  connection?: PoolConnection
): Promise<any[]> {
  const db = connection || pool!;
  const [rows] = await db.execute<any[]>(
    `SELECT r.id, r.exam_request_id AS request_id, r.performed_at AS executed_date,
            r.conclusion AS notes, r.created_at, r.updated_at,
            er.patient_id, p.name AS patient_name,
            er.exam_type_id, et.name AS exam_type_name, et.unit AS exam_unit, et.normal_range,
            er.requested_by, d.name AS doctor_name,
            i.analyte_code, i.analyte_name, i.numeric_value, i.text_value,
            i.unit AS item_unit, i.reference_min, i.reference_max, i.reference_text,
            i.abnormal_flag, i.notes AS item_notes
     FROM exam_reports r
     JOIN exam_requests er ON er.id = r.exam_request_id
     JOIN patients p ON p.id = er.patient_id
     JOIN exam_types et ON et.id = er.exam_type_id
     JOIN doctors d ON d.id = er.requested_by
     LEFT JOIN exam_result_items i ON i.exam_report_id = r.id
     ${whereSql}
     ORDER BY r.performed_at DESC, i.analyte_name ASC`,
    params
  );
  return rows;
}

function mapReports(rows: any[]): ExamResultDetail[] {
  const reports = new Map<number, ExamResultDetail>();
  for (const row of rows) {
    let report = reports.get(row.id);
    if (!report) {
      report = {
        ...row,
        value: '',
        interpretation: ResultInterpretation.NORMAL,
        items: []
      } as ExamResultDetail;
      reports.set(row.id, report);
    }
    if (row.analyte_name) {
      const item: ExamResultItemInput = {
        analyteCode: row.analyte_code || undefined,
        analyteName: row.analyte_name,
        numericValue: row.numeric_value === null ? undefined : Number(row.numeric_value),
        textValue: row.text_value || undefined,
        unit: row.item_unit || undefined,
        referenceMin: row.reference_min === null ? undefined : String(row.reference_min).trim() || undefined,
        referenceMax: row.reference_max === null ? undefined : String(row.reference_max).trim() || undefined,
        referenceText: row.reference_text || undefined,
        interpretation: fromFlag(row.abnormal_flag),
        notes: row.item_notes || undefined
      };
      report.items.push(item);
      if (report.items.length === 1) {
        report.value = item.textValue ?? String(item.numericValue ?? '');
        report.interpretation = item.interpretation || ResultInterpretation.NORMAL;
      }
    }
  }
  return [...reports.values()];
}

export async function getExamResultById(
  id: number,
  connection?: PoolConnection
): Promise<ExamResultDetail | null> {
  return mapReports(await getReportRows('WHERE r.id = ?', [id], connection))[0] || null;
}

export async function getExamResultByRequestId(
  requestId: number,
  connection?: PoolConnection
): Promise<ExamResultDetail | null> {
  return mapReports(
    await getReportRows('WHERE r.exam_request_id = ?', [requestId], connection)
  )[0] || null;
}

export async function getExamResultsByPatient(patientId: number): Promise<ExamResultDetail[]> {
  return mapReports(await getReportRows('WHERE er.patient_id = ?', [patientId]));
}

export async function updateExamResult(
  id: number,
  value: string,
  interpretation: ResultInterpretation,
  notes?: string,
  items?: ExamResultItemInput[],
  performedByUserId?: number,
  connection?: PoolConnection
): Promise<ExamResultDetail | null> {
  const conn = connection || await pool!.getConnection();
  try {
    await conn.execute(
      `UPDATE exam_reports
       SET conclusion = ?, status = 'corrected', validated_at = NOW(), updated_at = NOW()
           , performed_by_user_id = COALESCE(?, performed_by_user_id)
           , validated_by_doctor_id = COALESCE(
               (SELECT id FROM doctors WHERE user_id = ? LIMIT 1),
               validated_by_doctor_id
             )
       WHERE id = ?`,
      [notes || null, performedByUserId || null, performedByUserId || null, id]
    );
    const normalizedItems = items?.length ? items : [{
      analyteName: 'Result', textValue: value, interpretation, notes
    }];
    await replaceItems(id, normalizedItems, conn);
    return getExamResultById(id, conn);
  } finally {
    if (!connection) conn.release();
  }
}
