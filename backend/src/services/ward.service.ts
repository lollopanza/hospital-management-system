import * as wardModel from '../models/ward.model';
import * as doctorWardModel from '../models/doctor-ward.model';
import * as doctorModel from '../models/doctor.model';
import * as userModel from '../models/user.model';
import { transaction } from '../config/database';
import { UserRole } from '../types';
import { ValidationError } from '../types/errors';

export async function createWard(data: { name: string; capacity: number; headDoctorId?: number }) {
  if (data.capacity < 5) throw new Error('Minimum ward capacity is 5');
  const ward = await transaction(async connection => {
    const created = await wardModel.createWard(data.name, data.capacity, connection);
    const words = data.name.trim().split(/\s+/).filter(Boolean);
    const prefix = words.length > 1
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : words[0][0].toUpperCase();

    for (let index = 1; index <= data.capacity; index += 1) {
      await connection.execute(
        `INSERT INTO beds (ward_id, bed_number, operational_status)
         VALUES (?, ?, 'active')`,
        [created.id, `${prefix}-${String(index).padStart(2, '0')}`]
      );
    }
    return created;
  });
  if (data.headDoctorId) {
    await doctorWardModel.assignDoctorToWard(data.headDoctorId, ward.id, 40);
    return setHeadDoctor(ward.id, data.headDoctorId);
  }
  return ward;
}

export async function getWardById(id: number) {
  return await wardModel.getWardById(id);
}

export async function listWards() {
  return await wardModel.listWards();
}

export async function increaseWardCapacity(wardId: number, additionalBeds: number) {
  if (!Number.isInteger(wardId) || wardId <= 0) {
    throw new ValidationError('Reparto non valido', 'INVALID_WARD_ID');
  }
  if (!Number.isInteger(additionalBeds) || additionalBeds <= 0) {
    throw new ValidationError(
      'Il numero di posti letto da aggiungere deve essere un intero maggiore di zero',
      'INVALID_ADDITIONAL_BEDS'
    );
  }

  await transaction(async connection => {
    const [wardRows] = await connection.execute(
      'SELECT id, name, authorized_capacity AS capacity FROM wards WHERE id = ? FOR UPDATE',
      [wardId]
    );
    const ward = (wardRows as any[])[0];
    if (!ward) {
      throw new ValidationError('Reparto non trovato', 'WARD_NOT_FOUND');
    }

    const [bedRows] = await connection.execute(
      'SELECT bed_number FROM beds WHERE ward_id = ?',
      [wardId]
    );
    const existingBedNumbers = (bedRows as any[]).map((row) => String(row.bed_number));
    const parsedBedNumbers = existingBedNumbers
      .map((bedNumber) => {
        const match = bedNumber.match(/^(.*?)(\d+)$/);
        return match
          ? { prefix: match[1], number: Number(match[2]), width: match[2].length }
          : null;
      })
      .filter(Boolean) as Array<{ prefix: string; number: number; width: number }>;

    const prefixCounts = new Map<string, number>();
    parsedBedNumbers.forEach(({ prefix }) => {
      prefixCounts.set(prefix, (prefixCounts.get(prefix) || 0) + 1);
    });
    const prefix = [...prefixCounts.entries()]
      .sort((a, b) => b[1] - a[1])[0]?.[0]
      || `${String(ward.name).trim().charAt(0).toUpperCase()}-`;
    const matchingNumbers = parsedBedNumbers.filter((bed) => bed.prefix === prefix);
    const numberWidth = Math.max(2, ...matchingNumbers.map((bed) => bed.width));
    let nextNumber = Math.max(0, ...matchingNumbers.map((bed) => bed.number)) + 1;
    const usedBedNumbers = new Set(existingBedNumbers);

    for (let index = 0; index < additionalBeds; index += 1) {
      let bedNumber = `${prefix}${String(nextNumber).padStart(numberWidth, '0')}`;
      while (usedBedNumbers.has(bedNumber)) {
        nextNumber += 1;
        bedNumber = `${prefix}${String(nextNumber).padStart(numberWidth, '0')}`;
      }

      await connection.execute(
        `INSERT INTO beds (ward_id, bed_number, operational_status)
         VALUES (?, ?, 'active')`,
        [wardId, bedNumber]
      );
      usedBedNumbers.add(bedNumber);
      nextNumber += 1;
    }

    await connection.execute(
      'UPDATE wards SET authorized_capacity = authorized_capacity + ? WHERE id = ?',
      [additionalBeds, wardId]
    );
  });

  return await wardModel.getWardById(wardId);
}

export async function setHeadDoctor(wardId: number, doctorId: number) {
  // Ensure doctor is assigned to ward before setting as head
  const assigned = await doctorWardModel.listWardsForDoctor(doctorId);
  const found = assigned.find((a: any) => a.ward_id === wardId);
  if (!found) throw new Error('Doctor must be assigned to ward before being set as head');

  const ward = await wardModel.getWardById(wardId);
  if (!ward) throw new ValidationError('Ward not found');

  const promotedDoctor = await doctorModel.getDoctorById(doctorId);
  if (!promotedDoctor) throw new ValidationError('Doctor not found');
  if (!promotedDoctor.isAvailable) {
    throw new ValidationError(
      'Un medico inattivo non può essere impostato come primario',
      'DOCTOR_INACTIVE'
    );
  }

  let promotedUserId = promotedDoctor.userId;
  if (!promotedUserId && promotedDoctor.email) {
    promotedUserId = (await userModel.getUserByEmail(promotedDoctor.email))?.id;
  }
  if (!promotedUserId) {
    throw new ValidationError('The selected doctor does not have a user account');
  }

  const previousDoctorId = (ward as any).head_doctor_id as number | undefined;
  if (previousDoctorId === doctorId) {
    return ward;
  }
  const previousDoctor = previousDoctorId && previousDoctorId !== doctorId
    ? await doctorModel.getDoctorById(previousDoctorId)
    : null;

  await transaction(async connection => {
    await connection.execute(
      'UPDATE ward_head_assignments SET ends_at = NOW() WHERE ward_id = ? AND ends_at IS NULL',
      [wardId]
    );
    await connection.execute(
      `INSERT INTO ward_head_assignments (ward_id, doctor_id, starts_at)
       VALUES (?, ?, NOW())`,
      [wardId, doctorId]
    );
    await connection.execute('UPDATE doctors SET user_id = ? WHERE id = ? AND user_id IS NULL', [promotedUserId, doctorId]);
    await connection.execute('UPDATE users SET role = ? WHERE id = ?', [UserRole.HEAD_DOCTOR, promotedUserId]);

    if (previousDoctor) {
      const previousUserId = previousDoctor.userId
        || (previousDoctor.email ? (await userModel.getUserByEmail(previousDoctor.email))?.id : undefined);
      if (previousUserId) {
        const [rows] = await connection.execute(
          `SELECT COUNT(*) AS count
           FROM ward_head_assignments
           WHERE doctor_id = ? AND ends_at IS NULL`,
          [previousDoctor.id]
        );
        const remainingHeadAssignments = Number((rows as any[])[0]?.count || 0);
        if (remainingHeadAssignments === 0) {
          await connection.execute('UPDATE users SET role = ? WHERE id = ?', [UserRole.DOCTOR, previousUserId]);
        }
      }
    }
  });

  return await wardModel.getWardById(wardId);
}

export async function assignDoctorToWard(wardId: number, doctorId: number, hoursPerWeek?: number) {
  return await doctorWardModel.assignDoctorToWard(doctorId, wardId, hoursPerWeek || 40);
}

export async function removeDoctorFromWard(wardId: number, doctorId: number) {
  const ward = await wardModel.getWardById(wardId);
  if ((ward as any)?.head_doctor_id === doctorId) {
    throw new ValidationError('Assign a different head doctor before removing this doctor from the ward');
  }
  return await doctorWardModel.removeDoctorFromWard(doctorId, wardId);
}

export async function getDoctorsForWard(wardId: number) {
  return await doctorWardModel.listDoctorsForWard(wardId);
}
