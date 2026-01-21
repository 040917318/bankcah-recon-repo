import React, { useState, useEffect, useMemo } from 'react';
import { Transaction, TransactionType, SourceType, FinancialSummary } from './types';
import { DEFAULT_CATEGORIES } from './constants';
import StatsCard from './components/StatsCard';
import TransactionForm from './components/TransactionForm';
import TransactionList from './components/TransactionList';
import CategoryManager from './components/CategoryManager';
import AIInsight from './components/AIInsight';
import AuthPage from './components/AuthPage';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, LineChart, Line, XAxis, YAxis, CartesianGrid, BarChart, Bar } from 'recharts';
import { supabase } from './lib/supabaseClient';

function App() {
  // User Session State
  const [session, setSession] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<{name: string} | null>(null);
  const [loading, setLoading] = useState(true);

  // Data State
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<string[]>([]);

  // UI State
  const [showForm, setShowForm] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'transactions' | 'settings'>('overview');
  const [selectedYear, setSelectedYear] = useState<string>('ALL');

  // Initialize Session
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        setUserProfile({ name: session.user.user_metadata.full_name || session.user.email });
        loadData(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session?.user) {
         setUserProfile({ name: session.user.user_metadata.full_name || session.user.email });
         loadData(session.user.id);
      } else {
         setTransactions([]);
         setCategories([]);
         setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadData = async (userId: string) => {
    setLoading(true);
    try {
      // Fetch Categories
      const { data: catData, error: catError } = await supabase
        .from('categories')
        .select('name');
      
      if (catError) throw catError;

      if (catData && catData.length > 0) {
        setCategories(catData.map(c => c.name));
      } else {
        // Initialize Default Categories if empty
        const defaults = DEFAULT_CATEGORIES.map(name => ({ user_id: userId, name }));
        await supabase.from('categories').insert(defaults);
        setCategories(DEFAULT_CATEGORIES);
      }

      // Fetch Transactions
      const { data: txData, error: txError } = await supabase
        .from('transactions')
        .select('*')
        .order('date', { ascending: false });

      if (txError) throw txError;
      setTransactions(txData || []);

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setActiveTab('overview');
  };

  const addTransaction = async (newTx: Omit<Transaction, 'id'>) => {
    if (!session?.user) return;

    // Optimistic Update
    const tempId = crypto.randomUUID();
    const optimisticTx = { ...newTx, id: tempId };
    setTransactions(prev => [optimisticTx, ...prev]);
    setShowForm(false);

    try {
      const { data, error } = await supabase
        .from('transactions')
        .insert([{
          user_id: session.user.id,
          date: newTx.date,
          description: newTx.description,
          amount: newTx.amount,
          type: newTx.type,
          source: newTx.source,
          category: newTx.category
        }])
        .select()
        .single();

      if (error) throw error;

      // Replace optimistic transaction with real one
      setTransactions(prev => prev.map(t => t.id === tempId ? data : t));
    } catch (error) {
      console.error('Error adding transaction:', error);
      // Rollback
      setTransactions(prev => prev.filter(t => t.id !== tempId));
      alert('Failed to save transaction. Please try again.');
    }
  };

  // Category Management Handlers
  const handleAddCategory = async (cat: string) => {
    if (!session?.user) return;
    
    // Optimistic
    setCategories(prev => [...prev, cat]);

    try {
      const { error } = await supabase.from('categories').insert([{ user_id: session.user.id, name: cat }]);
      if (error) throw error;
    } catch (err) {
      console.error("Error adding category:", err);
      setCategories(prev => prev.filter(c => c !== cat)); // Rollback
    }
  };

  const handleEditCategory = async (oldCat: string, newCat: string) => {
    if (!session?.user) return;

    // Optimistic update
    setCategories(prev => prev.map(c => c === oldCat ? newCat : c));
    setTransactions(prev => prev.map(t => t.category === oldCat ? { ...t, category: newCat } : t));

    try {
      // Update Category
      const { error: catError } = await supabase
        .from('categories')
        .update({ name: newCat })
        .eq('name', oldCat)
        .eq('user_id', session.user.id);

      if (catError) throw catError;

      // Update Transactions with that category
      const { error: txError } = await supabase
        .from('transactions')
        .update({ category: newCat })
        .eq('category', oldCat)
        .eq('user_id', session.user.id);
        
      if (txError) throw txError;

    } catch (err) {
       console.error("Error editing category:", err);
       // Complex rollback omitted for brevity, reload data
       loadData(session.user.id);
    }
  };

  const handleDeleteCategory = async (cat: string) => {
    if (!session?.user) return;
    if (window.confirm(`Are you sure you want to delete category "${cat}"? Past transactions will retain this category.`)) {
      setCategories(prev => prev.filter(c => c !== cat));
      
      try {
        const { error } = await supabase
          .from('categories')
          .delete()
          .eq('name', cat)
          .eq('user_id', session.user.id);
        
        if (error) throw error;
      } catch (err) {
        console.error("Error deleting category:", err);
        setCategories(prev => [...prev, cat]); // Rollback
      }
    }
  };

  // Extract available years
  const availableYears = useMemo(() => {
    const years = new Set(transactions.map(t => new Date(t.date).getFullYear()));
    return Array.from(years).sort((a, b) => b - a);
  }, [transactions]);

  // Filter transactions based on selected year
  const filteredTransactions = useMemo(() => {
    if (selectedYear === 'ALL') return transactions;
    return transactions.filter(t => new Date(t.date).getFullYear().toString() === selectedYear);
  }, [transactions, selectedYear]);

  const summary: FinancialSummary = useMemo(() => {
    return filteredTransactions.reduce((acc, t) => {
      const val = t.type === TransactionType.INCOME ? t.amount : -t.amount;
      
      acc.totalBalance += val;
      
      if (t.source === SourceType.BANK) {
        acc.bankBalance += val;
      } else {
        acc.bookBalance += val;
      }

      if (t.type === TransactionType.INCOME) acc.totalIncome += t.amount;
      else acc.totalExpense += t.amount;

      return acc;
    }, { totalBalance: 0, bankBalance: 0, bookBalance: 0, totalIncome: 0, totalExpense: 0 });
  }, [filteredTransactions]);

  // Data for Charts
  const pieData = useMemo(() => {
    const expenseByCategory: Record<string, number> = {};
    filteredTransactions.filter(t => t.type === TransactionType.EXPENSE).forEach(t => {
      expenseByCategory[t.category] = (expenseByCategory[t.category] || 0) + t.amount;
    });
    return Object.keys(expenseByCategory).map(key => ({ name: key, value: expenseByCategory[key] }));
  }, [filteredTransactions]);

  const barData = useMemo(() => [
    { name: 'Income', value: summary.totalIncome },
    { name: 'Expense', value: summary.totalExpense }
  ], [summary]);

  const COLORS = ['#059669', '#10b981', '#34d399', '#6ee7b7', '#a7f3d0', '#f59e0b', '#fcd34d', '#8b5cf6', '#ec4899', '#6366f1'];

  // Calculate chart data (balance over time)
  const lineData = useMemo(() => {
     const sorted = [...filteredTransactions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
     let balance = 0;
     const data: {date: string, balance: number}[] = [];
     
     // Group by date roughly for chart
     const dateMap = new Map<string, number>();
     
     sorted.forEach(t => {
        balance += (t.type === TransactionType.INCOME ? t.amount : -t.amount);
        dateMap.set(t.date, balance);
     });

     dateMap.forEach((val, key) => data.push({ date: key, balance: val }));
     return data.slice(-10); // Last 10 days points
  }, [filteredTransactions]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-600"></div>
      </div>
    );
  }

  if (!session) {
    return <AuthPage onAuthSuccess={() => {}} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 font-sans pb-20 md:pb-0">
      
      {/* Navbar */}
      <nav className="bg-brand-800 text-white shadow-lg sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-inner">
                ₵
              </div>
              <span className="font-bold text-xl tracking-tight hidden sm:inline">RAHA SOLDI ENT</span>
              <span className="font-bold text-xl tracking-tight sm:hidden">RAHA</span>
            </div>
            
            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center space-x-4">
              <button 
                onClick={() => setActiveTab('overview')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'overview' ? 'bg-brand-900 text-white' : 'text-brand-100 hover:bg-brand-700'}`}
              >
                Overview
              </button>
              <button 
                onClick={() => setActiveTab('transactions')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'transactions' ? 'bg-brand-900 text-white' : 'text-brand-100 hover:bg-brand-700'}`}
              >
                Transactions
              </button>
              <button 
                onClick={() => setActiveTab('settings')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'settings' ? 'bg-brand-900 text-white' : 'text-brand-100 hover:bg-brand-700'}`}
              >
                Settings
              </button>

              {/* Divider */}
              <div className="h-6 w-px bg-brand-700 mx-2"></div>

              {/* User Profile & Logout */}
              <div className="flex items-center gap-3 pl-2">
                 <div className="text-right">
                    <div className="text-sm font-medium text-white">{userProfile?.name}</div>
                    <div className="text-xs text-brand-300">Admin</div>
                 </div>
                 <button 
                   onClick={handleLogout}
                   className="bg-brand-900/50 p-2 rounded-lg hover:bg-red-600/80 transition-colors text-white"
                   title="Logout"
                 >
                   <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                   </svg>
                 </button>
              </div>
            </div>

            {/* Mobile Logout (Header) */}
            <div className="md:hidden flex items-center gap-2">
              <span className="text-sm text-brand-100 mr-2">{userProfile?.name?.split(' ')[0]}</span>
              <button onClick={handleLogout} className="text-brand-100 hover:text-white p-2">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Header Section */}
        <div className="md:flex md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {activeTab === 'overview' ? 'Financial Overview' : 
               activeTab === 'transactions' ? 'All Transactions' : 'System Settings'}
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              {activeTab === 'overview' ? 'Track your cash flow and bank records.' : 
               activeTab === 'transactions' ? 'Manage your history.' : 'Configure your categories.'}
            </p>
          </div>
          {activeTab !== 'settings' && (
            <div className="flex items-center gap-3 mt-4 md:mt-0 w-full md:w-auto">
              {/* Year Filter Dropdown */}
              {availableYears.length > 0 && (
                <div className="relative">
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="appearance-none bg-white border border-gray-300 text-gray-700 py-2 pl-4 pr-8 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 text-sm font-medium cursor-pointer"
                  >
                    <option value="ALL">All Years</option>
                    {availableYears.map(year => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-500">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              )}
              
              <button
                onClick={() => setShowForm(true)}
                className="flex-1 md:flex-none inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500 transition-all transform hover:scale-105"
              >
                <svg className="-ml-1 mr-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Add Transaction
              </button>
            </div>
          )}
        </div>

        {/* Dashboard Content */}
        {activeTab === 'overview' && (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <StatsCard 
                title="Total Balance" 
                amount={summary.totalBalance} 
                icon={<svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
                colorClass="bg-white border-l-4 border-l-brand-500"
              />
              <StatsCard 
                title="Bank Balance" 
                amount={summary.bankBalance} 
                icon={<svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>}
              />
              <StatsCard 
                title="Book (Cash) Balance" 
                amount={summary.bookBalance} 
                icon={<svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Chart Section */}
              <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-bold text-gray-800">Cash Flow Trends</h3>
                  {selectedYear !== 'ALL' && <span className="text-xs font-semibold bg-brand-100 text-brand-800 px-2 py-1 rounded-md">{selectedYear}</span>}
                </div>
                <div className="h-64">
                  {lineData.length > 1 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={lineData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                        <XAxis dataKey="date" tick={{fontSize: 12}} tickLine={false} axisLine={false} />
                        <YAxis tick={{fontSize: 12}} tickLine={false} axisLine={false} />
                        <RechartsTooltip 
                          contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} 
                        />
                        <Line type="monotone" dataKey="balance" stroke="#059669" strokeWidth={3} dot={{r: 4, fill: '#059669', strokeWidth: 2, stroke: '#fff'}} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-gray-400 text-sm">
                      Add more transactions over different dates to see trends.
                    </div>
                  )}
                </div>
              </div>

              {/* AI and Expense Breakdown */}
              <div className="space-y-6">
                <AIInsight transactions={filteredTransactions} />
                
                {/* Income vs Expense Bar Chart */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                  <h3 className="text-lg font-bold text-gray-800 mb-2">Income vs Expense</h3>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={barData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                        <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12}} />
                        <RechartsTooltip cursor={{fill: 'transparent'}} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                        <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={40}>
                          {
                            barData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.name === 'Income' ? '#10b981' : '#ef4444'} />
                            ))
                          }
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                  <h3 className="text-lg font-bold text-gray-800 mb-2">Expenses by Category</h3>
                  <div className="h-48">
                    {pieData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            innerRadius={40}
                            outerRadius={70}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {pieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <RechartsTooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-gray-400 text-sm">
                        No expenses recorded yet.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <TransactionList 
              transactions={filteredTransactions.slice(0, 5)} 
            />
            
            {filteredTransactions.length > 5 && (
              <div className="text-center">
                <button onClick={() => setActiveTab('transactions')} className="text-brand-600 font-medium hover:text-brand-700">View All Transactions &rarr;</button>
              </div>
            )}
          </>
        )}

        {/* Transactions Tab */}
        {activeTab === 'transactions' && (
           <TransactionList 
            transactions={filteredTransactions} 
            categories={categories}
            enableFilters={true}
          />
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
           <div className="max-w-3xl mx-auto">
             <CategoryManager 
               categories={categories}
               onAdd={handleAddCategory}
               onEdit={handleEditCategory}
               onDelete={handleDeleteCategory}
             />
           </div>
        )}

      </main>

      {/* Mobile Tab Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex justify-around p-3 z-40 pb-safe">
        <button 
          onClick={() => setActiveTab('overview')}
          className={`flex flex-col items-center w-16 ${activeTab === 'overview' ? 'text-brand-600' : 'text-gray-400'}`}
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
          <span className="text-[10px] mt-1">Home</span>
        </button>
        <button 
          onClick={() => setActiveTab('transactions')}
          className={`flex flex-col items-center w-16 ${activeTab === 'transactions' ? 'text-brand-600' : 'text-gray-400'}`}
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
          <span className="text-[10px] mt-1">Records</span>
        </button>
        
        <div className="relative -top-6">
           <button 
             onClick={() => setShowForm(true)}
             className="bg-brand-600 text-white rounded-full p-3 shadow-lg shadow-brand-200"
           >
             <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
           </button>
        </div>

        <button 
          onClick={() => setActiveTab('settings')}
          className={`flex flex-col items-center w-16 ${activeTab === 'settings' ? 'text-brand-600' : 'text-gray-400'}`}
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          <span className="text-[10px] mt-1">Settings</span>
        </button>
         <div className="w-16"></div> {/* Spacer to balance the layout if needed, though grid/flex handles it */}
      </div>

      {showForm && <TransactionForm onAddTransaction={addTransaction} onClose={() => setShowForm(false)} categories={categories} />}
    </div>
  );
}

export default App;