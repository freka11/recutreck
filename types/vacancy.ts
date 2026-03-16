export type VacancyStatus = 'retained' | 'new_hire' | 'pending';

export interface Position {
  positionId: string;
  branchId: string;
  title: string;
  type: 'teaching' | 'non-teaching';
  targetCount: number;
}

export interface Vacancy {
  vacancyId: string;
  branchId: string;
  positionId: string;
  status: VacancyStatus;
  notes?: string;
  createdAt: number | Date;
  updatedAt: number | Date;
  updatedBy: string; // userId who made the update
}
