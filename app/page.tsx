'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import {
  LayoutDashboard,
  Receipt,
  Wallet,
  FileBarChart,
  LogOut,
  PlusCircle,
  CheckCircle2,
  Trash2,
  Printer,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

type JobOrder = {
  id: number;
  job_no: string;
  customer_name: string;
  service_type: string;
  weight_kg: number;
  rate_per_kg: number;
  addon_fee: number;
  total_amount: number;
  payment_status: 'Paid - Cash' | 'Paid - GCash' | 'Unpaid - Receivable';
  order_date: string;
};

type Expense = {
  id: number;
  expense_date: string;
  category: string;
  description: string;
  payment_mode: 'Cash' | 'GCash';
  amount: number;
};

const SERVICE_RATES: Record<string, number> = {
  'Wash-Dry-Fold': 35,
  'Comforter & Linens': 45,
  'Dry Only': 25,
};

export default function KnKWashLedgerApp() {
  // Auth State
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState('admin@knklaundry.demo');
  const [password, setPassword] = useState('Demo1234!');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(true);

  // Navigation State
  const [activeTab, setActiveTab] = useState<'dashboard' | 'billing' | 'expenses' | 'reports'>('dashboard');

  // Database Records
  const [jobOrders, setJobOrders] = useState<JobOrder[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);

  // Job Order Form State
  const [customerName, setCustomerName] = useState('');
  const [serviceType, setServiceType] = useState('Wash-Dry-Fold');
  const [weightKg, setWeightKg] = useState('6');
  const [addonFee, setAddonFee] = useState('0');
  const [paymentStatus, setPaymentStatus] = useState<'Paid - Cash' | 'Paid - GCash' | 'Unpaid - Receivable'>('Paid - Cash');

  // Expense Form State
  const [expCategory, setExpCategory] = useState('Detergents & Supplies');
  const [expDescription, setExpDescription] = useState('');
  const [expMode, setExpMode] = useState<'Cash' | 'GCash'>('Cash');
  const [expAmount, setExpAmount] = useState('');

  // Determine Role based on logged-in email
  const isAdmin = session?.user?.email?.toLowerCase().includes('admin');
  const userRoleLabel = isAdmin ? 'Shop Owner (Admin)' : 'Front-Desk Attendant (Cashier)';

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
      if (session) fetchAllData();
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) fetchAllData();
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function fetchAllData() {
    const [ordersRes, expensesRes] = await Promise.all([
      supabase.from('job_orders').select('*').order('id', { ascending: false }),
      supabase.from('expenses').select('*').order('id', { ascending: false }),
    ]);

    if (ordersRes.data) setJobOrders(ordersRes.data as JobOrder[]);
    if (expensesRes.data) setExpenses(expensesRes.data as Expense[]);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError(error.message);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setSession(null);
  }

  // Real-time Job Order Fee Calculation
  const currentRate = SERVICE_RATES[serviceType] || 35;
  const computedJobTotal = useMemo(() => {
    const w = parseFloat(weightKg) || 0;
    const add = parseFloat(addonFee) || 0;
    return w * currentRate + add;
  }, [weightKg, currentRate, addonFee]);

  async function handleAddJobOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!customerName.trim()) return;

    const nextNumber = 101 + jobOrders.length;
    const jobNo = `KNK-${nextNumber}`;

    const { error } = await supabase.from('job_orders').insert([
      {
        job_no: jobNo,
        customer_name: customerName.trim(),
        service_type: serviceType,
        weight_kg: parseFloat(weightKg) || 0,
        rate_per_kg: currentRate,
        addon_fee: parseFloat(addonFee) || 0,
        total_amount: computedJobTotal,
        payment_status: paymentStatus,
      },
    ]);

    if (!error) {
      setCustomerName('');
      setWeightKg('6');
      setAddonFee('0');
      fetchAllData();
    }
  }

  async function handleMarkAsPaid(id: number, method: 'Paid - Cash' | 'Paid - GCash') {
    const { error } = await supabase
      .from('job_orders')
      .update({ payment_status: method })
      .eq('id', id);
    if (!error) fetchAllData();
  }

  async function handleDeleteJobOrder(id: number) {
    if (!isAdmin) return;
    const { error } = await supabase.from('job_orders').delete().eq('id', id);
    if (!error) fetchAllData();
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const amt = parseFloat(expAmount);
    if (!expDescription.trim() || isNaN(amt) || amt <= 0) return;

    const { error } = await supabase.from('expenses').insert([
      {
        category: expCategory,
        description: expDescription.trim(),
        payment_mode: expMode,
        amount: amt,
      },
    ]);

    if (!error) {
      setExpDescription('');
      setExpAmount('');
      fetchAllData();
    }
  }

  async function handleDeleteExpense(id: number) {
    if (!isAdmin) return;
    const { error } = await supabase.from('expenses').delete().eq('id', id);
    if (!error) fetchAllData();
  }

  // Accounting Aggregations
  const metrics = useMemo(() => {
    const cashSales = jobOrders
      .filter((j) => j.payment_status === 'Paid - Cash')
      .reduce((sum, j) => sum + Number(j.total_amount), 0);

    const gcashSales = jobOrders
      .filter((j) => j.payment_status === 'Paid - GCash')
      .reduce((sum, j) => sum + Number(j.total_amount), 0);

    const collectedRevenue = cashSales + gcashSales;

    const pendingReceivables = jobOrders
      .filter((j) => j.payment_status === 'Unpaid - Receivable')
      .reduce((sum, j) => sum + Number(j.total_amount), 0);

    const totalBilledRevenue = collectedRevenue + pendingReceivables;

    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const cashExpenses = expenses
      .filter((e) => e.payment_mode === 'Cash')
      .reduce((sum, e) => sum + Number(e.amount), 0);
    const gcashExpenses = expenses
      .filter((e) => e.payment_mode === 'GCash')
      .reduce((sum, e) => sum + Number(e.amount), 0);

    const netIncome = totalBilledRevenue - totalExpenses;
    const netCashFlow = collectedRevenue - totalExpenses;

    return {
      cashSales,
      gcashSales,
      collectedRevenue,
      pendingReceivables,
      totalBilledRevenue,
      totalExpenses,
      cashExpenses,
      gcashExpenses,
      netIncome,
      netCashFlow,
    };
  }, [jobOrders, expenses]);

  const formatPHP = (val: number) =>
    `₱${val.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-700">
        Loading KnK WashLedger AIS...
      </div>
    );
  }

  // MODULE 1: LOGIN INTERFACE
  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-md border border-slate-200 p-8">
          <div className="text-center mb-6">
            <span className="inline-block px-3 py-1 text-xs font-semibold bg-sky-100 text-sky-800 rounded-full mb-2">
              Naga City, Camarines Sur
            </span>
            <h1 className="text-2xl font-bold text-slate-900">KnK WashLedger AIS</h1>
            <p className="text-sm text-slate-500 mt-1">
              Job-Order Billing, Receivable &amp; Cash Flow System
            </p>
          </div>

          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 bg-sky-700 hover:bg-sky-800 text-white font-semibold rounded-lg transition cursor-pointer"
            >
              Sign In to System
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-600 space-y-2">
            <p className="font-semibold text-slate-700">Quick Demo Role Switcher:</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@knklaundry.demo');
                  setPassword('Demo1234!');
                }}
                className="flex-1 py-1.5 px-2 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 text-left cursor-pointer"
              >
                <div className="font-bold">Shop Owner (Admin)</div>
                <div className="text-[11px] text-slate-500">Full Access</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('cashier@knklaundry.demo');
                  setPassword('Demo1234!');
                }}
                className="flex-1 py-1.5 px-2 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 text-left cursor-pointer"
              >
                <div className="font-bold">Attendant (Cashier)</div>
                <div className="text-[11px] text-slate-500">Restricted Delete</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="bg-slate-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-lg font-bold tracking-tight">KnK WashLedger AIS</h1>
          <p className="text-xs text-slate-400">KnK Laundry Center — Accounting Information System</p>
        </div>

        <nav className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium cursor-pointer ${
              activeTab === 'dashboard' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" /> Dashboard
          </button>
          <button
            onClick={() => setActiveTab('billing')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium cursor-pointer ${
              activeTab === 'billing' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Receipt className="w-4 h-4" /> Laundry Billing &amp; A/R
          </button>
          <button
            onClick={() => setActiveTab('expenses')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium cursor-pointer ${
              activeTab === 'expenses' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Wallet className="w-4 h-4" /> Expenses
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium cursor-pointer ${
              activeTab === 'reports' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <FileBarChart className="w-4 h-4" /> Financial Reports
          </button>
        </nav>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-xs font-semibold flex items-center gap-1 text-sky-300">
              <ShieldCheck className="w-3.5 h-3.5" /> {userRoleLabel}
            </div>
            <div className="text-[11px] text-slate-400">{session.user.email}</div>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 bg-slate-800 hover:bg-red-700 rounded-lg text-slate-200 transition cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-6">
        {/* MODULE 2: EXECUTIVE DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Executive Financial Dashboard</h2>
              <p className="text-sm text-slate-500">Real-time financial overview synchronized with Supabase</p>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold text-slate-500 uppercase">Collected Revenue</div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">
                  {formatPHP(metrics.collectedRevenue)}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Cash: {formatPHP(metrics.cashSales)} | GCash: {formatPHP(metrics.gcashSales)}
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold text-slate-500 uppercase">Pending Pickups (A/R)</div>
                <div className="text-2xl font-bold text-amber-600 mt-1">
                  {formatPHP(metrics.pendingReceivables)}
                </div>
                <div className="text-xs text-slate-500 mt-1">Uncollected customer orders</div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold text-slate-500 uppercase">Total Operating Expenses</div>
                <div className="text-2xl font-bold text-rose-700 mt-1">
                  {formatPHP(metrics.totalExpenses)}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Cash: {formatPHP(metrics.cashExpenses)} | GCash: {formatPHP(metrics.gcashExpenses)}
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-semibold text-slate-500 uppercase">Net Income (Accrual)</div>
                <div className="text-2xl font-bold text-sky-800 mt-1">{formatPHP(metrics.netIncome)}</div>
                <div className="text-xs text-slate-500 mt-1">
                  Net Cash Flow: {formatPHP(metrics.netCashFlow)}
                </div>
              </div>
            </div>

            {/* Visual Performance Comparison Bar */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 mb-3">Revenue vs. Expenses Comparison</h3>
              <div className="space-y-3 text-xs">
                <div>
                  <div className="flex justify-between font-medium mb-1">
                    <span>Total Billed Revenue ({formatPHP(metrics.totalBilledRevenue)})</span>
                    <span>100%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-4 rounded-full overflow-hidden">
                    <div className="bg-emerald-600 h-full" style={{ width: '100%' }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-medium mb-1">
                    <span>Total Operating Expenses ({formatPHP(metrics.totalExpenses)})</span>
                    <span>
                      {metrics.totalBilledRevenue > 0
                        ? Math.round((metrics.totalExpenses / metrics.totalBilledRevenue) * 100)
                        : 0}
                      %
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-4 rounded-full overflow-hidden">
                    <div
                      className="bg-rose-600 h-full"
                      style={{
                        width: `${
                          metrics.totalBilledRevenue > 0
                            ? Math.min(100, (metrics.totalExpenses / metrics.totalBilledRevenue) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Transactions */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-800">
                Recent Laundry Job Orders
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">Job No.</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Service</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {jobOrders.slice(0, 5).map((job) => (
                      <tr key={job.id}>
                        <td className="px-4 py-2.5 font-mono text-xs font-bold">{job.job_no}</td>
                        <td className="px-4 py-2.5">{job.customer_name}</td>
                        <td className="px-4 py-2.5">
                          {job.service_type} ({job.weight_kg} kg)
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              job.payment_status === 'Unpaid - Receivable'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {job.payment_status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold">
                          {formatPHP(Number(job.total_amount))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* MODULE 3: LAUNDRY BILLING & ACCOUNTS RECEIVABLE */}
        {activeTab === 'billing' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* New Job Order Form */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm h-fit">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-sky-700" /> New Laundry Job Order
              </h3>
              <form onSubmit={handleAddJobOrder} className="space-y-3 text-sm">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Customer Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Ana Reyes"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Service Type</label>
                  <select
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="Wash-Dry-Fold">Wash-Dry-Fold (₱35/kg)</option>
                    <option value="Comforter & Linens">Comforter &amp; Linens (₱45/kg)</option>
                    <option value="Dry Only">Dry Only (₱25/kg)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Weight (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      required
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Add-on Fee (₱)</label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={addonFee}
                      onChange={(e) => setAddonFee(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Payment Status</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="Paid - Cash">Paid - Cash</option>
                    <option value="Paid - GCash">Paid - GCash</option>
                    <option value="Unpaid - Receivable">Unpaid - Pay Upon Pickup (A/R)</option>
                  </select>
                </div>

                <div className="p-3 bg-slate-100 rounded-lg flex justify-between items-center">
                  <span className="font-medium text-slate-700">Computed Total:</span>
                  <span className="text-lg font-bold text-sky-800">{formatPHP(computedJobTotal)}</span>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-sky-700 hover:bg-sky-800 text-white font-semibold rounded-lg cursor-pointer"
                >
                  Save Job Order
                </button>
              </form>
            </div>

            {/* Job Orders & Receivable Tracker Table */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 flex justify-between items-center">
                <h3 className="font-bold text-base text-slate-900">Job Orders &amp; Receivable Tracker</h3>
                <span className="text-xs text-slate-500">
                  {isAdmin ? 'Admin: Delete Enabled' : 'Cashier: Delete Restricted'}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">Job No.</th>
                      <th className="px-4 py-3">Customer &amp; Details</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {jobOrders.map((job) => (
                      <tr key={job.id}>
                        <td className="px-4 py-3 font-mono text-xs font-bold">{job.job_no}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{job.customer_name}</div>
                          <div className="text-xs text-slate-500">
                            {job.service_type} • {job.weight_kg} kg @ ₱{job.rate_per_kg}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              job.payment_status === 'Unpaid - Receivable'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {job.payment_status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">
                          {formatPHP(Number(job.total_amount))}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            {job.payment_status === 'Unpaid - Receivable' && (
                              <button
                                onClick={() => handleMarkAsPaid(job.id, 'Paid - Cash')}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs rounded flex items-center gap-1 cursor-pointer"
                                title="Collect Cash Payment"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Collect
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                onClick={() => handleDeleteJobOrder(job.id)}
                                className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                title="Delete Record (Admin Only)"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* MODULE 4: EXPENSE MANAGEMENT */}
        {activeTab === 'expenses' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm h-fit">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-rose-700" /> Record Shop Expense
              </h3>
              <form onSubmit={handleAddExpense} className="space-y-3 text-sm">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Expense Category</label>
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="Detergents & Supplies">Detergents &amp; Supplies</option>
                    <option value="LPG & Dryer Gas">LPG &amp; Dryer Gas</option>
                    <option value="Electricity & Water">Electricity &amp; Water</option>
                    <option value="Store Rent">Store Rent</option>
                    <option value="Miscellaneous">Miscellaneous</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Description</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., 10L Liquid Detergent Refill"
                    value={expDescription}
                    onChange={(e) => setExpDescription(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Payment Mode</label>
                    <select
                      value={expMode}
                      onChange={(e) => setExpMode(e.target.value as any)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    >
                      <option value="Cash">Cash</option>
                      <option value="GCash">GCash</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Amount (₱)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      placeholder="0.00"
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-rose-700 hover:bg-rose-800 text-white font-semibold rounded-lg cursor-pointer"
                >
                  Record Expense
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 font-bold text-base text-slate-900">
                Operating Expense Ledger
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3">Mode</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      {isAdmin && <th className="px-4 py-3 text-center">Delete</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {expenses.map((exp) => (
                      <tr key={exp.id}>
                        <td className="px-4 py-3 text-xs text-slate-500">{exp.expense_date}</td>
                        <td className="px-4 py-3 font-medium">{exp.category}</td>
                        <td className="px-4 py-3 text-slate-600">{exp.description}</td>
                        <td className="px-4 py-3 text-xs">{exp.payment_mode}</td>
                        <td className="px-4 py-3 text-right font-semibold text-rose-700">
                          {formatPHP(Number(exp.amount))}
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => handleDeleteExpense(exp.id)}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* MODULE 5: FINANCIAL REPORTS */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center no-print">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Financial Statements &amp; Summaries</h2>
                <p className="text-sm text-slate-500">Auto-generated from live Supabase transaction records</p>
              </div>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Print / Save as PDF
              </button>
            </div>

            {/* Statement of Comprehensive Income */}
            <div className="bg-white p-8 rounded-xl border border-slate-300 shadow-sm max-w-3xl mx-auto">
              <div className="text-center border-b border-slate-300 pb-4 mb-6">
                <h3 className="text-lg font-bold uppercase tracking-wide">KnK Laundry Center</h3>
                <p className="text-sm font-semibold text-slate-700">Statement of Comprehensive Income</p>
                <p className="text-xs text-slate-500">Naga City, Camarines Sur (Illustrative Period Summary)</p>
              </div>

              <div className="space-y-4 text-sm">
                <div>
                  <div className="font-bold text-slate-800 uppercase text-xs mb-2">Service Revenues</div>
                  <div className="flex justify-between py-1 pl-4">
                    <span>Collected Laundry Service Revenue (Cash)</span>
                    <span>{formatPHP(metrics.cashSales)}</span>
                  </div>
                  <div className="flex justify-between py-1 pl-4">
                    <span>Collected Laundry Service Revenue (GCash)</span>
                    <span>{formatPHP(metrics.gcashSales)}</span>
                  </div>
                  <div className="flex justify-between py-1 pl-4">
                    <span>Uncollected Pickup Revenue (Accounts Receivable)</span>
                    <span>{formatPHP(metrics.pendingReceivables)}</span>
                  </div>
                  <div className="flex justify-between py-2 font-bold border-t border-slate-300 mt-1">
                    <span>Total Billed Service Revenue</span>
                    <span>{formatPHP(metrics.totalBilledRevenue)}</span>
                  </div>
                </div>

                <div>
                  <div className="font-bold text-slate-800 uppercase text-xs mb-2">Operating Expenses</div>
                  {expenses.map((exp) => (
                    <div key={exp.id} className="flex justify-between py-1 pl-4 text-slate-700">
                      <span>
                        {exp.category} — {exp.description} ({exp.payment_mode})
                      </span>
                      <span>{formatPHP(Number(exp.amount))}</span>
                    </div>
                  ))}
                  <div className="flex justify-between py-2 font-bold border-t border-slate-300 mt-1">
                    <span>Total Operating Expenses</span>
                    <span>({formatPHP(metrics.totalExpenses)})</span>
                  </div>
                </div>

                <div className="flex justify-between py-3 text-base font-bold border-t-2 border-b-2 border-slate-900">
                  <span>NET INCOME (ACCRUAL BASIS)</span>
                  <span>{formatPHP(metrics.netIncome)}</span>
                </div>

                <div className="pt-2 text-xs text-slate-600 flex justify-between">
                  <span>Net Operating Cash Flow (Collected Cash/GCash minus Paid Expenses):</span>
                  <span className="font-bold text-slate-900">{formatPHP(metrics.netCashFlow)}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}