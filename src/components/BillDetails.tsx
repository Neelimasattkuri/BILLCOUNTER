import { ArrowLeft, Calendar, Check, DollarSign, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

interface BillDetailsProps {
  billId: number;
  onBack: () => void;
  onUpdate: () => void;
}

interface BillDetail {
  id: number;
  title: string;
  amount: number;
  bill_date: string;
  due_date?: string;
  status: string;
  contributions: {
    id: number;
    member_name: string;
    member_email?: string;
    amount: number;
    paid: boolean;
    paid_date?: string;
  }[];
}

export default function BillDetails({ billId, onBack, onUpdate }: BillDetailsProps) {
  const { token } = useAuth();
  const [bill, setBill] = useState<BillDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchBillDetails();
  }, [billId]);

  const fetchBillDetails = async () => {
    try {
      const response = await fetch(`/api/bills/${billId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await response.json();
      setBill(data);
    } catch (error) {
      console.error('Failed to fetch bill details:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const markAsPaid = async (contributionId: number) => {
    try {
      const response = await fetch(`/api/bills/contributions/${contributionId}/pay`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          payment_method: 'manual',
          notes: 'Marked as paid from dashboard'
        }),
      });

      if (response.ok) {
        fetchBillDetails();
        onUpdate();
      }
    } catch (error) {
      console.error('Failed to mark as paid:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!bill) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center">
          <p className="text-gray-600">Bill not found</p>
          <button
            onClick={onBack}
            className="mt-4 text-blue-600 hover:text-blue-700 font-medium"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  const totalPaid = bill.contributions.reduce((sum, contrib) => sum + (contrib.paid ? contrib.amount : 0), 0);
  const totalAmount = bill.contributions.reduce((sum, contrib) => sum + contrib.amount, 0);
  const completionPercentage = totalAmount > 0 ? (totalPaid / totalAmount) * 100 : 0;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <button
          onClick={onBack}
          className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Bills</span>
        </button>
        
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">{bill.title}</h1>
            <div className="flex flex-wrap items-center space-x-6 text-gray-600">
              <div className="flex items-center space-x-2">
                <DollarSign className="w-4 h-4" />
                <span>Total: ${bill.amount.toFixed(2)}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4" />
                <span>Date: {new Date(bill.bill_date).toLocaleDateString()}</span>
              </div>
              {bill.due_date && (
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4" />
                  <span>Due: {new Date(bill.due_date).toLocaleDateString()}</span>
                </div>
              )}
              <div className="flex items-center space-x-2">
                <Users className="w-4 h-4" />
                <span>{bill.contributions.length} members</span>
              </div>
            </div>
          </div>

          {/* Payment Progress */}
          <div className="mb-8 p-6 bg-gray-50 rounded-lg">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-lg font-semibold text-gray-900">Payment Progress</h3>
              <span className="text-sm font-medium text-gray-700">
                ${totalPaid.toFixed(2)} / ${totalAmount.toFixed(2)}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 mb-2">
              <div
                className="bg-green-500 h-3 rounded-full transition-all duration-300"
                style={{ width: `${completionPercentage}%` }}
              ></div>
            </div>
            <p className="text-sm text-gray-600">
              {completionPercentage.toFixed(1)}% complete
            </p>
          </div>

          {/* Contributions */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Member Contributions</h3>
            <div className="space-y-3">
              {bill.contributions.map((contribution) => (
                <div
                  key={contribution.id}
                  className={`flex items-center justify-between p-4 rounded-lg border ${
                    contribution.paid
                      ? 'bg-green-50 border-green-200'
                      : 'bg-white border-gray-200'
                  }`}
                >
                  <div className="flex items-center space-x-4">
                    <div className={`p-2 rounded-full ${
                      contribution.paid ? 'bg-green-500' : 'bg-gray-300'
                    }`}>
                      {contribution.paid ? (
                        <Check className="w-4 h-4 text-white" />
                      ) : (
                        <X className="w-4 h-4 text-gray-600" />
                      )}
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">{contribution.member_name}</h4>
                      {contribution.member_email && (
                        <p className="text-sm text-gray-600">{contribution.member_email}</p>
                      )}
                      {contribution.paid && contribution.paid_date && (
                        <p className="text-xs text-green-600">
                          Paid on {new Date(contribution.paid_date).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-4">
                    <span className="font-semibold text-gray-900">
                      ${contribution.amount.toFixed(2)}
                    </span>
                    
                    {!contribution.paid && (
                      <button
                        onClick={() => markAsPaid(contribution.id)}
                        className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                      >
                        Mark Paid
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}