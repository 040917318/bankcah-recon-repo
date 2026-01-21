export enum TransactionType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE'
}

export enum SourceType {
  BANK = 'BANK',
  BOOK = 'BOOK' // Cash records
}

export interface Transaction {
  id: string;
  date: string; // ISO date string YYYY-MM-DD
  description: string;
  amount: number;
  type: TransactionType;
  source: SourceType;
  category: string;
}

export interface FinancialSummary {
  totalBalance: number;
  bankBalance: number;
  bookBalance: number;
  totalIncome: number;
  totalExpense: number;
}

export interface AISummaryResponse {
  summary: string;
  recommendations: string[];
  status: 'healthy' | 'warning' | 'critical';
}
