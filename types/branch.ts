export interface Branch {
  branchId: string;
  branchName: string;
  region: string;
  principalId?: string; // userId of the principal
  createdAt: number | Date;
}
