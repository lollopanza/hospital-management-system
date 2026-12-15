import * as doctorModel from '../models/doctor.model';
import * as specModel from '../models/specialization.model';
import * as doctorWardModel from '../models/doctor-ward.model';
import * as userModel from '../models/user.model';
import { Doctor } from '../types';
import { UserRole, UserStatus } from '../types';
import { ConflictError, NotFoundError, ValidationError } from '../types/errors';
import { hashPassword, validatePasswordStrength } from '../utils/password';
import { transaction } from '../config/database';

function normalizeAvailability(value: unknown): boolean | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }

  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    return value === 1;
  }

  const normalizedValue = String(value).trim().toLowerCase();

  if (
    normalizedValue === '1' ||
    normalizedValue === 'true' ||
    normalizedValue === 'active' ||
    normalizedValue === 'attivo'
  ) {
    return true;
  }

  if (
    normalizedValue === '0' ||
    normalizedValue === 'false' ||
    normalizedValue === 'inactive' ||
    normalizedValue === 'inattivo'
  ) {
    return false;
  }

  return undefined;
}

function normalizeDoctorPayload(doctorData: Partial<Doctor> | any) {
  const payload: any = { ...doctorData };

  if (!payload.name && payload.firstName) {
    payload.name = [payload.firstName, payload.lastName]
      .filter(Boolean)
      .join(' ')
      .trim();
  }

  const availability = normalizeAvailability(
    payload.isAvailable ??
      payload.is_available ??
      payload.status
  );

  if (availability !== undefined) {
    payload.is_available = availability ? 1 : 0;
  }

  delete payload.isAvailable;
  delete payload.status;

  return payload;
}

async function resolveSpecialization(payload: any) {
  if (!payload.specializationId && payload.specialization) {
    const existing = await specModel.getSpecializationByName(payload.specialization);

    if (existing) {
      payload.specializationId = existing.id;
    } else {
      const description = payload.specializationDescription?.trim();
      if (!description) {
        throw new ValidationError('Description is required for a new specialization');
      }
      const created = await specModel.createSpecialization(
        payload.specialization.trim(),
        description
      );
      payload.specializationId = created.id;
    }
  }

  delete payload.specializationDescription;

  return payload;
}

export async function createDoctor(doctorData: Partial<Doctor>): Promise<Doctor> {
  let payload: any = normalizeDoctorPayload(doctorData);

  const password = (doctorData as any).password;
  const firstName = String((doctorData as any).firstName || '').trim();
  const lastName = String((doctorData as any).lastName || '').trim();

  if (!payload.email || !firstName || !lastName || !payload.phone || !payload.licenseNumber || !password) {
    throw new ValidationError('Name, surname, email, phone, license number and initial password are required');
  }

  const passwordValidation = validatePasswordStrength(password);
  if (!passwordValidation.isValid) {
    throw new ValidationError(`Password too weak: ${passwordValidation.errors.join(', ')}`);
  }

  const existingUser = await userModel.getUserByEmail(payload.email);
  if (existingUser) {
    throw new ConflictError(`User with email ${payload.email} already exists`);
  }

  const doctorConflict = await doctorModel.findDoctorRegistrationConflict(
    payload.email,
    payload.licenseNumber
  );
  if (doctorConflict) {
    throw new ConflictError('Email or license number already registered');
  }

  const passwordHash = await hashPassword(password);
  payload = await resolveSpecialization(payload);
  delete payload.password;
  delete payload.confirmPassword;

  return transaction(async connection => {
    const user = await userModel.createUser(
      payload.email,
      firstName,
      lastName,
      passwordHash,
      UserRole.DOCTOR,
      undefined,
      connection
    );

    return doctorModel.createDoctor({ ...payload, userId: user.id }, connection);
  });
}

export async function getDoctorById(id: number) {
  return await doctorModel.getDoctorById(id);
}

export async function getDoctorsBySpecialization(specializationId: number) {
  return await doctorModel.getDoctorsBySpecialization(specializationId);
}

export async function assignDoctorToWard(
  doctorId: number,
  wardId: number,
  hours = 40
) {
  return await doctorWardModel.assignDoctorToWard(doctorId, wardId, hours);
}

export async function removeDoctorFromWard(doctorId: number, wardId: number) {
  return await doctorWardModel.removeDoctorFromWard(doctorId, wardId);
}

export async function updateDoctor(id: number, doctorData: Partial<Doctor>) {
  let payload: any = normalizeDoctorPayload(doctorData);
  payload = await resolveSpecialization(payload);
  const currentDoctor = await doctorModel.getDoctorById(id);
  if (!currentDoctor) {
    throw new NotFoundError('Doctor', String(id));
  }

  const availability = normalizeAvailability(payload.is_available);
  if (availability === undefined || !currentDoctor.userId) {
    return doctorModel.updateDoctor(id, payload);
  }

  return transaction(async connection => {
    const updated = await doctorModel.updateDoctor(id, payload, connection);
    await userModel.updateUser(
      currentDoctor.userId!,
      { status: availability ? UserStatus.ACTIVE : UserStatus.INACTIVE },
      connection
    );
    return updated;
  });
}

export async function deleteDoctor(id: number): Promise<void> {
  const doctor = await doctorModel.getDoctorById(id);
  if (!doctor) {
    throw new NotFoundError('Doctor', String(id));
  }

  await transaction(async connection => {
    const [usageRows] = await connection.execute<any[]>(
      `SELECT
         (SELECT COUNT(*) FROM admissions WHERE doctor_id = ?) AS admissions_count,
         (SELECT COUNT(*) FROM appointments WHERE doctor_id = ?) AS appointments_count,
         (SELECT COUNT(*) FROM exam_requests WHERE requested_by = ?) AS exam_requests_count,
         (SELECT COUNT(*) FROM ward_head_assignments WHERE doctor_id = ?) AS head_assignments_count`,
      [id, id, id, id]
    );
    const usage = usageRows[0];
    const protectedReferences =
      Number(usage.admissions_count) +
      Number(usage.appointments_count) +
      Number(usage.exam_requests_count) +
      Number(usage.head_assignments_count);

    if (protectedReferences > 0) {
      throw new ConflictError(
        'Il medico non può essere eliminato perché è associato a dati clinici o incarichi storici. Impostalo come inattivo.',
        'DOCTOR_HAS_CLINICAL_HISTORY'
      );
    }

    await connection.execute('DELETE FROM doctor_wards WHERE doctor_id = ?', [id]);
    const [deleteResult] = await connection.execute<any>(
      'DELETE FROM doctors WHERE id = ?',
      [id]
    );

    if (deleteResult.affectedRows === 0) {
      throw new NotFoundError('Doctor', String(id));
    }

    if (doctor.userId) {
      await connection.execute(
        "UPDATE users SET status = 'inactive', updated_at = NOW() WHERE id = ?",
        [doctor.userId]
      );
    }
  });
}
