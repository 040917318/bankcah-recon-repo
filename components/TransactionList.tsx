import React, { useState, useMemo } from 'react';
import { Transaction, TransactionType, SourceType } from '../types';
import { CURRENCY_SYMBOL } from '../constants';

interface TransactionListProps {
  transactions: Transaction[];
  categories?: string[];
  enableFilters?: boolean;
}

const TransactionList: React.FC<TransactionListProps> = ({ 
  transactions, 
  categories = [], 
  enableFilters = false 
}) => {
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterSource, setFilterSource] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredTransactions = useMemo(() => {
    if (!enableFilters) return transactions;
    
    return transactions.filter(t => {
      const matchCategory = filterCategory === 'ALL' || t.category === filterCategory;
      const matchType = filterType === 'ALL' || t.type === filterType;
      const matchSource = filterSource === 'ALL' || t.source === filterSource;
      
      const query = searchQuery.toLowerCase().trim();
      const matchSearch = !query || 
        t.description.toLowerCase().includes(query) || 
        t.category.toLowerCase().includes(query);

      return matchCategory && matchType && matchSource && matchSearch;
    });
  }, [transactions, filterCategory, filterType, filterSource, enableFilters, searchQuery]);

  if (transactions.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 text-center">
        <div className="inline-block p-4 bg-gray-50 rounded-full mb-3">
          <svg className="w-8 h-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        </div>
        <p className="text-gray-500">No records found. Start adding transactions!</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex flex-col md:flex-row md:justify-between md:items-center bg-gray-50/50 gap-4">
        <div className="flex items-center justify-between w-full md:w-auto">
          <h3 className="font-semibold text-gray-800">
            {enableFilters ? 'Transactions' : 'Recent Transactions'}
          </h3>
          <span className="text-xs text-gray-500 ml-2 bg-gray-200 px-2 py-0.5 rounded-full">
            {filteredTransactions.length}
          </span>
        </div>

        {enableFilters && (
          <div className="flex flex-col sm:flex-row flex-wrap gap-2 w-full md:w-auto items-start sm:items-center">
             <div className="relative w-full sm:w-auto">
                <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                  <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                   type="text"
                   placeholder="Search records..."
                   value={searchQuery}
                   onChange={(e) => setSearchQuery(e.target.value)}
                   className="pl-8 pr-3 text-xs border border-gray-300 rounded-md py-1.5 bg-white focus:ring-1 focus:ring-brand-500 outline-none w-full sm:w-48"
                />
             </div>

             <select 
               value={filterCategory}
               onChange={(e) => setFilterCategory(e.target.value)}
               className="text-xs border border-gray-300 rounded-md px-2 py-1.5 bg-white focus:ring-1 focus:ring-brand-500 outline-none cursor-pointer w-full sm:w-auto"
             >
               <option value="ALL">All Categories</option>
               {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
             </select>

             <select 
               value={filterType}
               onChange={(e) => setFilterType(e.target.value)}
               className="text-xs border border-gray-300 rounded-md px-2 py-1.5 bg-white focus:ring-1 focus:ring-brand-500 outline-none cursor-pointer w-full sm:w-auto"
             >
               <option value="ALL">All Types</option>
               <option value={TransactionType.INCOME}>Income</option>
               <option value={TransactionType.EXPENSE}>Expense</option>
             </select>

             <select 
               value={filterSource}
               onChange={(e) => setFilterSource(e.target.value)}
               className="text-xs border border-gray-300 rounded-md px-2 py-1.5 bg-white focus:ring-1 focus:ring-brand-500 outline-none cursor-pointer w-full sm:w-auto"
             >
               <option value="ALL">All Sources</option>
               <option value={SourceType.BANK}>Bank</option>
               <option value={SourceType.BOOK}>Book (Cash)</option>
             </select>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-gray-500 font-medium">
            <tr>
              <th className="px-6 py-3">Date</th>
              <th className="px-6 py-3">Description</th>
              <th className="px-6 py-3">Category</th>
              <th className="px-6 py-3">Source</th>
              <th className="px-6 py-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredTransactions.length > 0 ? (
              filteredTransactions.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 text-gray-600 whitespace-nowrap">{t.date}</td>
                  <td className="px-6 py-4 font-medium text-gray-900">{t.description}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-md">
                      {t.category}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs rounded-md font-medium ${
                      t.source === SourceType.BANK 
                        ? 'bg-blue-50 text-blue-700' 
                        : 'bg-amber-50 text-amber-700'
                    }`}>
                      {t.source === SourceType.BANK ? 'BANK' : 'BOOK'}
                    </span>
                  </td>
                  <td className={`px-6 py-4 text-right font-mono font-medium ${
                    t.type === TransactionType.INCOME ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {t.type === TransactionType.INCOME ? '+' : '-'}{CURRENCY_SYMBOL} {t.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-gray-500 italic">
                  {searchQuery ? 'No transactions match your search.' : 'No records match your filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TransactionList;