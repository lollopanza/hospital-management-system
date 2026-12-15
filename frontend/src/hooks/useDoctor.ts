import { useCallback, useEffect, useState } from 'react';
import {
  doctorService,
  Doctor,
  DoctorFormValues,
  Specialization,
  Ward
} from '../services/doctor.service';
import { useNotification } from './useNotification';

export const useDoctor = () => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [specializations, setSpecializations] = useState<Specialization[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { notifySuccess, notifyError } = useNotification();

  const fetchDoctors = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [doctorList, wardList, specializationList] = await Promise.all([
        doctorService.getDoctors(),
        doctorService.getWards(),
        doctorService.getSpecializations()
      ]);

      setDoctors(doctorList);
      setWards(wardList);
      setSpecializations(specializationList);
    } catch (err) {
      setError('Unable to load doctor data.');
      notifyError('Unable to load doctor data.');
    } finally {
      setIsLoading(false);
    }
  }, [notifyError]);

  const refreshDoctors = useCallback(async () => {
    await fetchDoctors();
  }, [fetchDoctors]);

  const selectDoctor = useCallback(
    async (id: number) => {
      setIsLoading(true);
      setError(null);

      try {
        const doctor = await doctorService.getDoctorById(id);
        setSelectedDoctor(doctor);
      } catch (err) {
        setError('Unable to load doctor details.');
        notifyError('Unable to load doctor details.');
      } finally {
        setIsLoading(false);
      }
    },
    [notifyError]
  );

  const createDoctor = useCallback(
    async (payload: DoctorFormValues) => {
      setIsLoading(true);
      setError(null);

      try {
        await doctorService.createDoctor(payload);
        notifySuccess('Doctor created successfully.');
        await refreshDoctors();
      } catch (err) {
        setError('Unable to create doctor.');
        notifyError('Unable to create doctor.');
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [refreshDoctors, notifyError, notifySuccess]
  );

  const updateDoctor = useCallback(
    async (id: number, payload: DoctorFormValues) => {
      setIsLoading(true);
      setError(null);

      try {
        await doctorService.updateDoctor(id, payload);
        notifySuccess('Doctor updated successfully.');
        await refreshDoctors();

        if (selectedDoctor?.id === id) {
          await selectDoctor(id);
        }
      } catch (err) {
        setError('Unable to update doctor.');
        notifyError('Unable to update doctor.');
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [refreshDoctors, notifyError, notifySuccess, selectedDoctor, selectDoctor]
  );

  const deleteDoctor = useCallback(
    async (id: number) => {
      setIsLoading(true);
      setError(null);

      try {
        await doctorService.deleteDoctor(id);
        notifySuccess('Doctor removed successfully.');
        await refreshDoctors();

        if (selectedDoctor?.id === id) {
          setSelectedDoctor(null);
        }
      } catch (err) {
        const message = (err as any)?.response?.data?.message || 'Impossibile eliminare il medico.';
        setError(message);
        notifyError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [refreshDoctors, notifyError, notifySuccess, selectedDoctor]
  );

  const assignDoctorToWards = useCallback(
    async (doctorId: number, wardIds: number[]) => {
      setIsLoading(true);
      setError(null);

      try {
        await doctorService.assignDoctorToWards(doctorId, { wardIds });
        notifySuccess('Doctor assignments updated.');
        await refreshDoctors();
        await selectDoctor(doctorId);
      } catch (err) {
        setError('Unable to update ward assignments.');
        notifyError('Unable to update ward assignments.');
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [refreshDoctors, notifyError, notifySuccess, selectDoctor]
  );

  const removeDoctorFromWard = useCallback(
    async (doctorId: number, wardId: number) => {
      setIsLoading(true);
      setError(null);

      try {
        await doctorService.removeDoctorFromWard(doctorId, wardId);
        notifySuccess('Doctor removed from ward.');
        await refreshDoctors();
        await selectDoctor(doctorId);
      } catch (err) {
        setError('Unable to remove doctor from ward.');
        notifyError('Unable to remove doctor from ward.');
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [refreshDoctors, notifyError, notifySuccess, selectDoctor]
  );

  const updateDoctorStatus = useCallback(
    async (id: number, status: 'Attivo' | 'Inattivo') => {
      setIsLoading(true);
      setError(null);

      try {
        const updatedDoctor = await doctorService.updateDoctorStatus(id, status);

        setDoctors(prevDoctors =>
          prevDoctors.map(doctor =>
            doctor.id === id ? updatedDoctor : doctor
          )
        );

        setSelectedDoctor(prevDoctor =>
          prevDoctor?.id === id ? updatedDoctor : prevDoctor
        );

        notifySuccess(
          status === 'Attivo'
            ? 'Medico attivato correttamente.'
            : 'Medico disattivato correttamente.'
        );

        return updatedDoctor;
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Errore durante l’aggiornamento dello stato del medico'
        );
        notifyError('Errore durante l’aggiornamento dello stato del medico');
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [notifyError, notifySuccess]
  );

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  return {
    doctors,
    wards,
    specializations,
    selectedDoctor,
    isLoading,
    error,
    selectDoctor,
    createDoctor,
    updateDoctor,
    deleteDoctor,
    updateDoctorStatus,
    refreshDoctors,
    assignDoctorToWards,
    removeDoctorFromWard
  };
};
