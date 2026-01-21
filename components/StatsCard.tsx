import React from 'react';
import { CURRENCY_SYMBOL } from '../constants';

interface StatsCardProps {
  title: string;
  amount: number;
  icon: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  colorClass?: string;
}

const StatsCard: React.FC<StatsCardProps> = ({ title, amount, icon, colorClass = "bg-white" }) => {
  return (
    <div className={`${colorClass} p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-between h-32`}>
      <div className="flex justify-between items-start">
        <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider">{title}</h3>
        <div className="p-2 bg-gray-50 rounded-lg text-gray-600">
          {icon}
        </div>
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">
          {CURRENCY_SYMBOL} {amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </p>
      </div>
    </div>
  );
};

export default StatsCard;
