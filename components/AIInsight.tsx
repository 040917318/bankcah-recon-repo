import React, { useEffect, useState } from 'react';
import { generateFinancialReport } from '../services/geminiService';
import { Transaction, AISummaryResponse } from '../types';

interface AIInsightProps {
  transactions: Transaction[];
}

const AIInsight: React.FC<AIInsightProps> = ({ transactions }) => {
  const [report, setReport] = useState<AISummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerateReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await generateFinancialReport(transactions);
      setReport(data);
    } catch (err) {
      setError("Failed to generate report.");
    } finally {
      setLoading(false);
    }
  };

  // Auto-generate if we have data but no report yet, or user can manually refresh
  useEffect(() => {
     // Optional: Could auto-fetch on mount, but better to let user trigger to save API calls
  }, []);

  const getStatusConfig = (status: 'healthy' | 'warning' | 'critical') => {
    switch (status) {
      case 'healthy':
        return {
          bg: 'bg-green-50',
          border: 'border-green-200',
          text: 'text-green-800',
          badgeBg: 'bg-green-100',
          icon: (
            <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
          label: 'Healthy Status'
        };
      case 'warning':
        return {
          bg: 'bg-amber-50',
          border: 'border-amber-200',
          text: 'text-amber-800',
          badgeBg: 'bg-amber-100',
          icon: (
             <svg className="w-5 h-5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          ),
          label: 'Needs Attention'
        };
      case 'critical':
        return {
          bg: 'bg-red-50',
          border: 'border-red-200',
          text: 'text-red-800',
          badgeBg: 'bg-red-100',
          icon: (
            <svg className="w-5 h-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
          label: 'Critical Condition'
        };
    }
  };

  const statusConfig = report ? getStatusConfig(report.status) : null;

  return (
    <div className={`rounded-xl p-6 border relative overflow-hidden transition-all duration-300 ${statusConfig ? `${statusConfig.bg} ${statusConfig.border}` : 'bg-gradient-to-br from-indigo-50 to-purple-50 border-indigo-100'}`}>
      
      {!statusConfig && (
        <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-purple-200 rounded-full opacity-20 blur-xl"></div>
      )}
      
      <div className="flex justify-between items-center mb-6 relative z-10">
        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
          <div className="p-1.5 bg-white rounded-lg shadow-sm">
             <svg className="w-5 h-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          Raha AI Analyst
        </h3>
        <button 
          onClick={handleGenerateReport}
          disabled={loading || transactions.length === 0}
          className="text-xs font-medium bg-white text-indigo-600 border border-indigo-200 px-3 py-1.5 rounded-full hover:bg-indigo-50 disabled:opacity-50 transition-colors shadow-sm"
        >
          {loading ? 'Analyzing...' : report ? 'Refresh Analysis' : 'Generate Report'}
        </button>
      </div>

      {transactions.length === 0 ? (
        <div className="text-center py-4 relative z-10">
          <p className="text-sm text-gray-500 italic">Add transactions to unlock AI insights.</p>
        </div>
      ) : loading ? (
        <div className="animate-pulse space-y-3 relative z-10">
          <div className="h-4 bg-indigo-200/50 rounded w-3/4"></div>
          <div className="h-4 bg-indigo-200/50 rounded w-1/2"></div>
          <div className="h-20 bg-indigo-100/50 rounded w-full"></div>
        </div>
      ) : report && statusConfig ? (
        <div className="space-y-5 relative z-10">
          
          {/* Status Badge */}
          <div className={`flex items-center gap-2 ${statusConfig.badgeBg} p-3 rounded-lg border ${statusConfig.border} inline-flex w-full`}>
            <div className="shrink-0 bg-white p-1 rounded-full shadow-sm">
              {statusConfig.icon}
            </div>
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${statusConfig.text}`}>
                Current Status
              </p>
              <p className={`text-sm font-bold ${statusConfig.text}`}>
                {statusConfig.label}
              </p>
            </div>
          </div>
          
          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-1">Executive Summary</h4>
            <p className="text-sm text-gray-700 leading-relaxed bg-white/50 p-3 rounded-lg border border-black/5">
              {report.summary}
            </p>
          </div>
          
          <div className="bg-white/80 rounded-lg p-4 shadow-sm border border-gray-100">
            <h4 className="text-xs font-bold text-indigo-900 mb-3 uppercase tracking-wide flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
              Strategic Recommendations
            </h4>
            <ul className="space-y-3">
              {report.recommendations.map((rec, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-gray-700">
                  <span className="flex-shrink-0 flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 text-xs font-bold mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="text-center py-8 bg-white/40 rounded-lg border border-indigo-100/50 dashed border-2">
          <div className="mx-auto w-12 h-12 bg-indigo-50 rounded-full flex items-center justify-center mb-3 text-indigo-300">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
          </div>
          <p className="text-sm text-gray-500 font-medium">Ready to analyze your financial data.</p>
          <p className="text-xs text-gray-400 mt-1">Click "Generate Report" to get started.</p>
        </div>
      )}
    </div>
  );
};

export default AIInsight;