import apiClient from './api.service';

export interface Ward {
  id: number;
  name: string;
  capacity?: number;
  availableBeds?: number;
}

export interface Specialization {
  id: number;
  name: string;
  description?: string;
}

export interface Doctor {
  id: number;
  name?: string;
  surname?: string;
  firstName?: string;
  lastName?: string;
  licenseNumber?: string;
  specialization?: Specialization;
  specializationId?: number;
  specializationName?: string;
  wardIds?: number[];
  wards?: Ward[];
  email?: string;
  phone?: string;
  status?: string;
  password?: string;
  confirmPassword?: string;
  isAvailable?: boolean;
}

export interface DoctorFormValues {
  firstName: string;
  lastName: string;
  licenseNumber: string;
  specialization?: string;
  specializationDescription?: string;
  specializationId?: number;
  wardIds?: number[];
  email?: string;
  phone?: string;
  status?: string;
}

export interface DoctorAssignmentPayload {
  wardIds: number[];
}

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

function normalizeStatusFromDoctor(doctor: any): {
  status: 'Attivo' | 'Inattivo';
  isAvailable: boolean;
} {
  const availability = normalizeAvailability(
    doctor.isAvailable ?? doctor.is_available
  );

  if (availability !== undefined) {
    return {
      isAvailable: availability,
      status: availability ? 'Attivo' : 'Inattivo'
    };
  }

  const statusAvailability = normalizeAvailability(doctor.status);

  if (statusAvailability !== undefined) {
    return {
      isAvailable: statusAvailability,
      status: statusAvailability ? 'Attivo' : 'Inattivo'
    };
  }

  return {
    isAvailable: true,
    status: 'Attivo'
  };
}

function normalizeDoctor(doctor: any): Doctor {
  const normalized: Doctor = { ...doctor };

  const rawName = doctor.name?.trim() || '';
  const nameParts = rawName ? rawName.split(/\s+/) : [];

  const firstName =
    doctor.firstName ||
    doctor.first_name ||
    (nameParts.length > 0 ? nameParts[0] : '');

  const lastName =
    doctor.lastName ||
    doctor.last_name ||
    doctor.surname ||
    (nameParts.length > 1 ? nameParts.slice(1).join(' ') : '');

  normalized.firstName = firstName;
  normalized.lastName = lastName;
  normalized.surname = normalized.surname || lastName;
  normalized.name = normalized.name || [firstName, lastName].filter(Boolean).join(' ');

  normalized.licenseNumber =
    doctor.licenseNumber ||
    doctor.license_number ||
    normalized.licenseNumber;

  normalized.specializationId =
    doctor.specializationId ||
    doctor.specialization_id ||
    normalized.specializationId;

  const normalizedStatus = normalizeStatusFromDoctor(doctor);
  normalized.status = normalizedStatus.status;
  normalized.isAvailable = normalizedStatus.isAvailable;

  if (!normalized.specialization && doctor.specializationName) {
    normalized.specialization = {
      id: normalized.specializationId ?? 0,
      name: doctor.specializationName
    };
  }

  if (!normalized.specialization && doctor.specialization_name) {
    normalized.specialization = {
      id: normalized.specializationId ?? 0,
      name: doctor.specialization_name
    };
  }

  normalized.wards = doctor.wards || doctor.departments || [];

  normalized.wardIds =
    doctor.wardIds ||
    doctor.ward_ids ||
    normalized.wards?.map((ward: Ward) => ward.id) ||
    [];

  return normalized;
}

function buildDoctorPayload(payload: DoctorFormValues) {
  const { confirmPassword, ...doctorPayload } = payload;
  return {
    ...doctorPayload,
    isAvailable: payload.status === 'Inattivo' ? false : true
  };
}

export function getDoctorDisplayName(doctor: Partial<Doctor> | null | undefined) {
  if (!doctor) return 'Medico sconosciuto';

  const firstName = doctor.firstName?.trim();
  const lastName = (doctor.lastName || doctor.surname)?.trim();
  const rawName = doctor.name?.trim();

  if (firstName && lastName) return `${firstName} ${lastName}`;
  if (rawName && lastName) {
    const normalizedName = rawName.toLocaleLowerCase();
    const normalizedSurname = lastName.toLocaleLowerCase();
    return normalizedName.endsWith(` ${normalizedSurname}`) || normalizedName === normalizedSurname
      ? rawName
      : `${rawName} ${lastName}`;
  }

  return firstName || rawName || lastName || 'Medico sconosciuto';
}

export function isDoctorActive(doctor: Partial<Doctor> | null | undefined): boolean {
  if (!doctor) return false;
  if (doctor.isAvailable !== undefined) return doctor.isAvailable;
  return String(doctor.status || '').trim().toLowerCase() !== 'inattivo';
}

export const doctorService = {
  getDoctors: async () => {
    const response = await apiClient.get('/api/doctors');
    return (response.data.data as any[]).map(normalizeDoctor);
  },

  getDoctorById: async (id: number) => {
    const response = await apiClient.get(`/api/doctors/${id}`);
    return normalizeDoctor(response.data.data);
  },

  getWards: async () => {
    const response = await apiClient.get('/api/wards');
    return response.data.data as Ward[];
  },

  getSpecializations: async () => {
    const response = await apiClient.get('/api/specializations');
    return response.data.data as Specialization[];
  },

  createDoctor: async (payload: DoctorFormValues) => {
    const response = await apiClient.post('/api/doctors', buildDoctorPayload(payload));
    return normalizeDoctor(response.data.data);
  },

  updateDoctor: async (id: number, payload: DoctorFormValues) => {
    const response = await apiClient.put(`/api/doctors/${id}`, buildDoctorPayload(payload));
    return normalizeDoctor(response.data.data);
  },

  updateDoctorStatus: async (id: number, status: 'Attivo' | 'Inattivo') => {
    const response = await apiClient.patch(`/api/doctors/${id}/status`, {
      isAvailable: status === 'Attivo'
    });

    return normalizeDoctor(response.data.data);
  },

  deleteDoctor: async (id: number) => {
    await apiClient.delete(`/api/doctors/${id}`);
  },

  assignDoctorToWards: async (
    doctorId: number,
    payload: DoctorAssignmentPayload
  ) => {
    const response = await apiClient.post(`/api/doctors/${doctorId}/wards`, payload);
    return normalizeDoctor(response.data.data);
  },

  removeDoctorFromWard: async (doctorId: number, wardId: number) => {
    const response = await apiClient.delete(`/api/doctors/${doctorId}/wards/${wardId}`);
    return normalizeDoctor(response.data.data);
  }
};
