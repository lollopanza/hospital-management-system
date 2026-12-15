import { normalizeDashboardReport } from './report.service';

describe('normalizeDashboardReport', () => {
  it('maps camelCase report payloads to the UI-friendly field names', () => {
    const input = {
      wardOccupancy: [{ wardId: 1, wardName: 'Cardio', totalBeds: 8, occupiedBeds: 3, availableBeds: 5, occupancyPercentage: 38 }],
      admissionStats: { totalAdmissions: 12, activeAdmissions: 4, dischargedAdmissions: 8 },
      examStats: { totalRequests: 20, completedRequests: 15, pendingRequests: 5, completionRate: 75, avgExecutionTimeMinutes: 30 },
      patientDemographics: [{ ageRange: '18-29', gender: 'F', count: 2 }],
      topDoctors: [{ doctorId: 7, doctorName: 'Dr Rossi', totalAdmissions: 4, uniquePatients: 3, avgLengthOfStayDays: 5, activeAdmissions: 1 }],
      activeAdmissions: [{ wardId: 1, wardName: 'Cardio', activeCount: 2 }],
    };

    const normalized = normalizeDashboardReport(input);

    expect(normalized.wardOccupancy?.[0]).toMatchObject({
      id: 1,
      name: 'Cardio',
      total_beds: 8,
      occupied_beds: 3,
      available_beds: 5,
      occupancy_percentage: 38,
    });

    expect(normalized.admissionStats).toMatchObject({
      totalAdmissions: 12,
      activeAdmissions: 4,
    });

    expect(normalized.examStats).toMatchObject({
      totalRequests: 20,
      completedRequests: 15,
      pendingRequests: 5,
      completion_rate: 75,
      avg_execution_time: 30,
    });

    expect(normalized.patientDemographics?.[0]).toMatchObject({
      age_range: '18-29',
      gender: 'F',
      count: 2,
    });

    expect(normalized.topDoctors?.[0]).toMatchObject({
      doctor_id: 7,
      doctor_name: 'Dr Rossi',
      total_admissions: 4,
      unique_patients: 3,
      avg_length_of_stay_days: 5,
      active_admissions: 1,
    });

    expect(normalized.activeAdmissions?.[0]).toMatchObject({
      ward_id: 1,
      ward_name: 'Cardio',
      active_admissions: 2,
    });
  });

  it('normalizes demographic payloads that come as age/gender distributions', () => {
    const normalized = normalizeDashboardReport({
      patientDemographics: {
        totalPatients: 10,
        ageDistribution: [{ ageRange: '18-29', count: 4 }, { ageRange: '30-44', count: 6 }],
        genderDistribution: [{ gender: 'F', count: 6 }, { gender: 'M', count: 4 }],
      },
    });

    expect(normalized.patientDemographics).toEqual(expect.arrayContaining([
      expect.objectContaining({ age_range: '18-29', gender: 'Totale', count: 4 }),
      expect.objectContaining({ age_range: 'Totale', gender: 'F', count: 6 }),
    ]));
  });
});
