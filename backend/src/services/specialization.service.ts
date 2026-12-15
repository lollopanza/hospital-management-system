import * as specializationModel from '../models/specialization.model';

export async function createSpecialization(name: string, description?: string) {
  return await specializationModel.createSpecialization(name, description);
}

export async function getSpecializationById(id: number) {
  return await specializationModel.getSpecializationById(id);
}

export async function listSpecializations() {
  return await specializationModel.listSpecializations();
}
