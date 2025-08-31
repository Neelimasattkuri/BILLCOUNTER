import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { DollarSign, Users, Receipt, AlertCircle, TrendingUp } from 'lucide-react';

interface DashboardData {
  totalBills: number;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  recentBills: any[];
  memberCount: number;
  monthlySpending: { month: string; total: number }[];
}

export default function Dashboard() {
  const { token } = useAuth();
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [pendingPayments, setPendingPayments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    fetchPendingPayments();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await fetch('/api/dashboard', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await response.json();
      setDashboardData(data);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchPendingPayments = async () => {
    try {
      const response = await fetch('/api/dashboard/pending', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await response.json();
      setPendingPayments(data);
    } catch (error) {
      console.error('Failed to fetch pending payments:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const statsCards = [
    {
      title: 'Total Bills',
      value: dashboardData?.totalBills || 0,
      icon: Receipt,
      color: 'bg-blue-500',
      bgColor: 'bg-blue-50'
    },
    {
      title: 'Total Amount',
      value: `$${(dashboardData?.totalAmount || 0).toFixed(2)}`,
      icon: DollarSign,
      color: 'bg-green-500',
      bgColor: 'bg-green-50'
    },
    {
      title: 'Paid Amount',
      value: `$${(dashboardData?.paidAmount || 0).toFixed(2)}`,
      icon: TrendingUp,
      color: 'bg-emerald-500',
      bgColor: 'bg-emerald-50'
    },
    {
      title: 'Members',
      value: dashboardData?.memberCount || 0,
      icon: Users,
      color: 'bg-purple-500',
      bgColor: 'bg-purple-50'
    }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Dashboard</h1>
        <p className="text-gray-600">Overview of your utility expenses and payments</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statsCards.map((stat, index) => (
          <div key={index} className={`${stat.bgColor} rounded-xl p-6 border border-gray-100`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 mb-1">{stat.title}</p>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              </div>
              <div className={`${stat.color} rounded-lg p-3`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Bills */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Recent Bills</h2>
          <div className="space-y-4">
            {dashboardData?.recentBills?.length > 0 ? (
              dashboardData.recentBills.map((bill) => (
                <div key={bill.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <h3 className="font-medium text-gray-900">{bill.title}</h3>
                    <p className="text-sm text-gray-600">
                      {new Date(bill.bill_date).toLocaleDateString()} • {bill.member_count} members
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">${bill.amount}</p>
                    <p className="text-sm text-gray-600">
                      ${bill.paid_amount || 0} paid
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-center py-8">No bills yet. Add your first bill to get started!</p>
            )}
          </div>
        </div>

        {/* Pending Payments */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Pending Payments</h2>
          <div className="space-y-4">
            {pendingPayments.length > 0 ? (
              pendingPayments.slice(0, 5).map((payment: any) => (
                <div key={payment.id} className="flex items-center justify-between p-4 bg-orange-50 rounded-lg border border-orange-200">
                  <div>
                    <h3 className="font-medium text-gray-900">{payment.member_name}</h3>
                    <p className="text-sm text-gray-600">{payment.bill_title}</p>
                    {payment.due_date && (
                      <p className="text-xs text-orange-600">
                        Due: {new Date(payment.due_date).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">${payment.amount}</p>
                    <div className="flex items-center space-x-1">
                      <AlertCircle className="w-3 h-3 text-orange-500" />
                      <p className="text-xs text-orange-600">Pending</p>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-center py-8">No pending payments</p>
            )}
          </div>
        </div>
      </div>

      {/* Monthly Spending Chart */}
      {dashboardData?.monthlySpending && dashboardData.monthlySpending.length > 0 && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Monthly Spending</h2>
          <div className="space-y-3">
            {dashboardData.monthlySpending.map((month) => (
              <div key={month.month} className="flex items-center justify-between">
                <span className="text-gray-700">{month.month}</span>
                <span className="font-semibold text-gray-900">${month.total.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}