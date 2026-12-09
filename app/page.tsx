"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  LayoutDashboard,
  Receipt,
  Wallet,
  FileBarChart2,
  LogOut,
  PlusCircle,
  CheckCircle2,
  Trash2,
  Printer,
  ShieldCheck,
  UserCheck,
  Sparkles,
  LogIn,
  X,
  MapPin,
  Clock,
  Droplets,
  ArrowRight,
} from "lucide-react";

type JobOrder = {
  id: string;
  job_no: string;
  customer_name: string;
  service_type: string;
  weight_kg: number;
  rate_per_kg: number;
  addon_fee: number;
  total_amount: number;
  payment_status: string;
  order_date: string;
};

type Expense = {
  id: string;
  expense_date: string;
  category: string;
  description: string;
  payment_mode: string;
  amount: number;
};

export default function KnKWashLedgerAIS() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [showLoginModal, setShowLoginModal] = useState(false);

  // Login Form State
  const [emailInput, setEmailInput] = useState("admin@knklaundry.demo");
  const [passwordInput, setPasswordInput] = useState("Demo1234!");
  const [authError, setAuthError] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  // Navigation & Data State
  const [activeTab, setActiveTab] = useState<
    "dashboard" | "orders" | "expenses" | "reports"
  >("dashboard");
  const [orders, setOrders] = useState<JobOrder[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // New Job Order Form State
  const [customerName, setCustomerName] = useState("");
  const [serviceType, setServiceType] = useState("Wash-Dry-Fold");
  const [weightKg, setWeightKg] = useState("8");
  const [addonFee, setAddonFee] = useState("0");
  const [paymentStatus, setPaymentStatus] = useState("Paid - Cash");

  // New Expense Form State
  const [expenseCategory, setExpenseCategory] = useState(
    "Detergents & Supplies"
  );
  const [expenseDesc, setExpenseDesc] = useState("");
  const [expenseMode, setExpenseMode] = useState("Cash");
  const [expenseAmount, setExpenseAmount] = useState("");

  const isAdmin = userEmail === "admin@knklaundry.demo";

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUserEmail(session?.user?.email ?? null);
      setLoadingAuth(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (userEmail) {
      fetchLedgerData();
    }
  }, [userEmail]);

  const fetchLedgerData = async () => {
    setLoadingData(true);
    const { data: orderData } = await supabase
      .from("job_orders")
      .select("*")
      .order("created_at", { ascending: false });

    const { data: expenseData } = await supabase
      .from("expenses")
      .select("*")
      .order("created_at", { ascending: false });

    if (orderData) setOrders(orderData);
    if (expenseData) setExpenses(expenseData);
    setLoadingData(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setSigningIn(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: emailInput,
      password: passwordInput,
    });
    if (error) {
      setAuthError(error.message);
    } else {
      setShowLoginModal(false);
    }
    setSigningIn(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setOrders([]);
    setExpenses([]);
  };

  const getRatePerKg = (service: string) => {
    if (service === "Comforter & Linens") return 45;
    if (service === "Express 3-Hour Wash") return 55;
    return 35;
  };

  const handleAddOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) return;
    const weight = parseFloat(weightKg) || 0;
    const rate = getRatePerKg(serviceType);
    const addon = parseFloat(addonFee) || 0;
    const total = weight * rate + addon;
    const jobNo = `KNK-${Math.floor(100 + Math.random() * 900)}`;

    const { error } = await supabase.from("job_orders").insert([
      {
        job_no: jobNo,
        customer_name: customerName.trim(),
        service_type: serviceType,
        weight_kg: weight,
        rate_per_kg: rate,
        addon_fee: addon,
        total_amount: total,
        payment_status: paymentStatus,
      },
    ]);

    if (!error) {
      setCustomerName("");
      setWeightKg("8");
      setAddonFee("0");
      fetchLedgerData();
    }
  };

  const handleMarkPaid = async (id: string, mode: "Paid - Cash" | "Paid - GCash") => {
    await supabase
      .from("job_orders")
      .update({ payment_status: mode })
      .eq("id", id);
    fetchLedgerData();
  };

  const handleDeleteOrder = async (id: string) => {
    if (!isAdmin) return;
    await supabase.from("job_orders").delete().eq("id", id);
    fetchLedgerData();
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(expenseAmount);
    if (!expenseDesc.trim() || isNaN(amt) || amt <= 0) return;

    const { error } = await supabase.from("expenses").insert([
      {
        category: expenseCategory,
        description: expenseDesc.trim(),
        payment_mode: expenseMode,
        amount: amt,
      },
    ]);

    if (!error) {
      setExpenseDesc("");
      setExpenseAmount("");
      fetchLedgerData();
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!isAdmin) return;
    await supabase.from("expenses").delete().eq("id", id);
    fetchLedgerData();
  };

  const formatPHP = (val: number) =>
    "₱" +
    val.toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  // Financial Calculations
  const cashCollected = orders
    .filter((o) => o.payment_status === "Paid - Cash")
    .reduce((sum, o) => sum + Number(o.total_amount), 0);

  const gcashCollected = orders
    .filter((o) => o.payment_status === "Paid - GCash")
    .reduce((sum, o) => sum + Number(o.total_amount), 0);

  const accountsReceivable = orders
    .filter((o) => o.payment_status === "Unpaid - Receivable")
    .reduce((sum, o) => sum + Number(o.total_amount), 0);

  const totalCollectedRevenue = cashCollected + gcashCollected;
  const totalBilledRevenue = totalCollectedRevenue + accountsReceivable;

  const cashExpenses = expenses
    .filter((ex) => ex.payment_mode === "Cash")
    .reduce((sum, ex) => sum + Number(ex.amount), 0);

  const gcashExpenses = expenses
    .filter((ex) => ex.payment_mode === "GCash")
    .reduce((sum, ex) => sum + Number(ex.amount), 0);

  const totalExpenses = cashExpenses + gcashExpenses;
  const netIncomeAccrual = totalBilledRevenue - totalExpenses;
  const netCashFlow = totalCollectedRevenue - totalExpenses;

  if (loadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 font-medium">
        Initializing KnK WashLedger AIS...
      </div>
    );
  }

  // PUBLIC LANDING PAGE + POPUP LOGIN MODAL
  if (!userEmail) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col">
        {/* Top Public Navbar */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="bg-sky-600 text-white p-2 rounded-lg">
                <Droplets className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-slate-900 text-lg tracking-tight">
                  KnK Laundry Center
                </span>
                <span className="hidden sm:inline-block ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                  WashLedger AIS
                </span>
              </div>
            </div>

            <button
              onClick={() => setShowLoginModal(true)}
              className="inline-flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold px-4 py-2 rounded-lg shadow-sm transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Staff & Admin Login
            </button>
          </div>
        </header>

        {/* Hero Section */}
        <main className="flex-1">
          <section className="max-w-6xl mx-auto px-6 py-16 md:py-24 grid md:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-semibold mb-5">
                <MapPin className="w-3.5 h-3.5" />
                Naga City, Camarines Sur
              </div>
              <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Smart Laundry Operations &{" "}
                <span className="text-sky-600">Accounting System</span>
              </h1>
              <p className="mt-4 text-slate-600 text-base md:text-lg leading-relaxed">
                KnK WashLedger AIS digitizes job-order weighing, Cash & GCash
                collection tracking, unpaid pickup receivables, and real-time
                financial statements for KnK Laundry Center.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  onClick={() => setShowLoginModal(true)}
                  className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold px-6 py-3 rounded-xl shadow-sm transition cursor-pointer"
                >
                  Open AIS Portal
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Service Rates & System Highlights Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-6 md:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="font-bold text-slate-900 text-lg">
                    Standard Laundry Rate Card
                  </h2>
                  <p className="text-xs text-slate-500">
                    Automated weight-based billing schedule
                  </p>
                </div>
                <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-200">
                  Open Daily 7AM – 8PM
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between items-center p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div>
                    <p className="font-semibold text-slate-800">
                      Wash-Dry-Fold (Regular)
                    </p>
                    <p className="text-xs text-slate-500">
                      Standard clothes & everyday garments
                    </p>
                  </div>
                  <span className="font-bold text-sky-700 text-base">
                    ₱35.00 / kg
                  </span>
                </div>

                <div className="flex justify-between items-center p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div>
                    <p className="font-semibold text-slate-800">
                      Comforter & Heavy Linens
                    </p>
                    <p className="text-xs text-slate-500">
                      Duvets, blankets, curtains & bedsheets
                    </p>
                  </div>
                  <span className="font-bold text-sky-700 text-base">
                    ₱45.00 / kg
                  </span>
                </div>

                <div className="flex justify-between items-center p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div>
                    <p className="font-semibold text-slate-800">
                      Express 3-Hour Wash
                    </p>
                    <p className="text-xs text-slate-500">
                      Priority same-day rush turnaround
                    </p>
                  </div>
                  <span className="font-bold text-sky-700 text-base">
                    ₱55.00 / kg
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-sky-600" />
                  Real-time Cash & GCash Ledger
                </span>
                <span>Role-Based Access Control</span>
              </div>
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer className="bg-white border-t border-slate-200 py-5 text-center text-xs text-slate-500">
          KnK Laundry Center — Accounting Information System (AIS) • Naga City,
          Camarines Sur
        </footer>

        {/* POPUP LOGIN MODAL */}
        {showLoginModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-7 relative animate-in fade-in zoom-in-95 duration-150">
              <button
                onClick={() => setShowLoginModal(false)}
                aria-label="Close modal"
                className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center mb-6">
                <span className="inline-block px-3 py-1 text-xs font-semibold bg-sky-100 text-sky-700 rounded-full mb-2">
                  KnK WashLedger AIS
                </span>
                <h2 className="text-2xl font-bold text-slate-800">
                  System Sign In
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Enter credentials or select a demo role below
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                    required
                  />
                </div>

                {authError && (
                  <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg border border-red-200">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-lg text-sm transition cursor-pointer"
                >
                  {signingIn ? "Authenticating..." : "Sign In to Dashboard"}
                </button>
              </form>

              <div className="mt-5 pt-4 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 mb-2">
                  Quick Demo Role Switcher:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEmailInput("admin@knklaundry.demo");
                      setPasswordInput("Demo1234!");
                    }}
                    className="text-left p-2.5 border border-slate-200 rounded-lg hover:bg-sky-50 hover:border-sky-300 transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-slate-800">
                      Shop Owner (Admin)
                    </div>
                    <div className="text-[11px] text-slate-500">Full Access</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailInput("cashier@knklaundry.demo");
                      setPasswordInput("Demo1234!");
                    }}
                    className="text-left p-2.5 border border-slate-200 rounded-lg hover:bg-sky-50 hover:border-sky-300 transition cursor-pointer"
                  >
                    <div className="text-xs font-bold text-slate-800">
                      Attendant (Cashier)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Restricted Delete
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // AUTHENTICATED APP WITH LEFT SIDEBAR NAVIGATION
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col md:flex-row">
      {/* LEFT SIDEBAR */}
      <aside className="no-print w-full md:w-64 bg-slate-900 text-white flex flex-col justify-between shrink-0 md:min-h-screen">
        <div>
          {/* Brand Header */}
          <div className="p-5 border-b border-slate-800 flex items-center gap-3">
            <div className="bg-sky-600 p-2 rounded-lg shrink-0">
              <Droplets className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight leading-tight">
                KnK WashLedger
              </h1>
              <p className="text-[11px] text-slate-400">
                KnK Laundry Center AIS
              </p>
            </div>
          </div>

          {/* Sidebar Links */}
          <nav className="p-3 space-y-1.5">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                activeTab === "dashboard"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              Dashboard
            </button>

            <button
              onClick={() => setActiveTab("orders")}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                activeTab === "orders"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Receipt className="w-4 h-4 shrink-0" />
              Laundry Billing & A/R
            </button>

            <button
              onClick={() => setActiveTab("expenses")}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                activeTab === "expenses"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Wallet className="w-4 h-4 shrink-0" />
              Expenses
            </button>

            <button
              onClick={() => setActiveTab("reports")}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                activeTab === "reports"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <FileBarChart2 className="w-4 h-4 shrink-0" />
              Financial Reports
            </button>
          </nav>
        </div>

        {/* User Role & Sign Out at Bottom of Left Sidebar */}
        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="bg-slate-800/70 rounded-xl p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-400">
              {isAdmin ? (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
              )}
              {isAdmin ? "Shop Owner (Admin)" : "Attendant (Cashier)"}
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">
              {userEmail}
            </p>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-red-600/90 text-slate-200 hover:text-white text-xs font-semibold transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-6 md:p-8 max-w-6xl w-full mx-auto">
        {loadingData && (
          <div className="text-xs text-sky-700 bg-sky-50 border border-sky-200 px-3 py-2 rounded-lg mb-4">
            Synchronizing live records with Supabase...
          </div>
        )}

        {/* MODULE 1: EXECUTIVE DASHBOARD */}
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-800">
                Executive Financial Dashboard
              </h2>
              <p className="text-sm text-slate-500">
                Real-time financial overview synchronized with Supabase
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Collected Revenue
                </p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">
                  {formatPHP(totalCollectedRevenue)}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Cash: {formatPHP(cashCollected)} | GCash:{" "}
                  {formatPHP(gcashCollected)}
                </p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Pending Pickups (A/R)
                </p>
                <p className="text-2xl font-bold text-amber-600 mt-1">
                  {formatPHP(accountsReceivable)}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Uncollected customer orders
                </p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Total Operating Expenses
                </p>
                <p className="text-2xl font-bold text-rose-600 mt-1">
                  {formatPHP(totalExpenses)}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Cash: {formatPHP(cashExpenses)} | GCash:{" "}
                  {formatPHP(gcashExpenses)}
                </p>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Net Income (Accrual)
                </p>
                <p className="text-2xl font-bold text-sky-700 mt-1">
                  {formatPHP(netIncomeAccrual)}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Net Cash Flow: {formatPHP(netCashFlow)}
                </p>
              </div>
            </div>

            {/* Visual Revenue vs Expense Bar */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs">
              <h3 className="text-sm font-bold text-slate-800 mb-4">
                Revenue vs. Expenses Comparison
              </h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span>
                      Total Billed Revenue ({formatPHP(totalBilledRevenue)})
                    </span>
                    <span>100%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-500 h-full rounded-full"
                      style={{ width: "100%" }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span>
                      Total Operating Expenses ({formatPHP(totalExpenses)})
                    </span>
                    <span>
                      {totalBilledRevenue > 0
                        ? Math.round(
                            (totalExpenses / totalBilledRevenue) * 100
                          )
                        : 0}
                      %
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                    <div
                      className="bg-rose-500 h-full rounded-full"
                      style={{
                        width: `${
                          totalBilledRevenue > 0
                            ? Math.min(
                                100,
                                (totalExpenses / totalBilledRevenue) * 100
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Job Orders Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
                <h3 className="text-sm font-bold text-slate-800">
                  Recent Laundry Job Orders
                </h3>
                <button
                  onClick={() => setActiveTab("orders")}
                  className="text-xs font-semibold text-sky-600 hover:underline cursor-pointer"
                >
                  Manage All Orders →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-3">Job No.</th>
                      <th className="px-6 py-3">Customer</th>
                      <th className="px-6 py-3">Service</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.slice(0, 5).map((order) => (
                      <tr key={order.id}>
                        <td className="px-6 py-3 font-semibold text-slate-700">
                          {order.job_no}
                        </td>
                        <td className="px-6 py-3">{order.customer_name}</td>
                        <td className="px-6 py-3 text-slate-500">
                          {order.service_type} ({order.weight_kg} kg)
                        </td>
                        <td className="px-6 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              order.payment_status.startsWith("Paid")
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {order.payment_status}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-right font-semibold">
                          {formatPHP(Number(order.total_amount))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* MODULE 2: LAUNDRY BILLING & ACCOUNTS RECEIVABLE */}
        {activeTab === "orders" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-800">
                Laundry Job-Order Billing & A/R
              </h2>
              <p className="text-sm text-slate-500">
                Record customer wash loads, compute weight fees, and settle
                unpaid pickups
              </p>
            </div>

            <form
              onSubmit={handleAddOrder}
              className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs grid grid-cols-1 md:grid-cols-6 gap-4 items-end"
            >
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Customer Name
                </label>
                <input
                  type="text"
                  placeholder="e.g., Ana Reyes"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Service Type
                </label>
                <select
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="Wash-Dry-Fold">Wash-Dry-Fold (₱35/kg)</option>
                  <option value="Comforter & Linens">
                    Comforter & Linens (₱45/kg)
                  </option>
                  <option value="Express 3-Hour Wash">
                    Express 3-Hr (₱55/kg)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Payment Status
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="Paid - Cash">Paid - Cash</option>
                  <option value="Paid - GCash">Paid - GCash</option>
                  <option value="Unpaid - Receivable">
                    Unpaid - Receivable
                  </option>
                </select>
              </div>

              <button
                type="submit"
                className="flex items-center justify-center gap-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold py-2 px-4 rounded-lg text-sm transition cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Save Order
              </button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-3">Job No.</th>
                      <th className="px-6 py-3">Customer</th>
                      <th className="px-6 py-3">Service & Weight</th>
                      <th className="px-6 py-3">Total Amount</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((order) => (
                      <tr key={order.id}>
                        <td className="px-6 py-3 font-semibold">
                          {order.job_no}
                        </td>
                        <td className="px-6 py-3">{order.customer_name}</td>
                        <td className="px-6 py-3 text-slate-500">
                          {order.service_type} — {order.weight_kg} kg
                        </td>
                        <td className="px-6 py-3 font-bold">
                          {formatPHP(Number(order.total_amount))}
                        </td>
                        <td className="px-6 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              order.payment_status.startsWith("Paid")
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {order.payment_status}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-right space-x-2">
                          {order.payment_status === "Unpaid - Receivable" && (
                            <>
                              <button
                                onClick={() =>
                                  handleMarkPaid(order.id, "Paid - Cash")
                                }
                                className="inline-flex items-center gap-1 text-xs bg-emerald-600 text-white px-2.5 py-1 rounded hover:bg-emerald-700 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Collect Cash
                              </button>
                              <button
                                onClick={() =>
                                  handleMarkPaid(order.id, "Paid - GCash")
                                }
                                className="inline-flex items-center gap-1 text-xs bg-sky-600 text-white px-2.5 py-1 rounded hover:bg-sky-700 cursor-pointer"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                Collect GCash
                              </button>
                            </>
                          )}
                          {isAdmin && (
                            <button
                              onClick={() => handleDeleteOrder(order.id)}
                              title="Admin Delete"
                              className="inline-flex items-center text-xs text-rose-600 hover:bg-rose-50 p-1.5 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* MODULE 3: OPERATING EXPENSES */}
        {activeTab === "expenses" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-800">
                Shop Operating Expenses
              </h2>
              <p className="text-sm text-slate-500">
                Log detergents, LPG tank refills, utilities, and store rent
              </p>
            </div>

            <form
              onSubmit={handleAddExpense}
              className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs grid grid-cols-1 md:grid-cols-5 gap-4 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Expense Category
                </label>
                <select
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="Detergents & Supplies">
                    Detergents & Supplies
                  </option>
                  <option value="LPG & Dryer Gas">LPG & Dryer Gas</option>
                  <option value="Electricity & Water">
                    Electricity & Water
                  </option>
                  <option value="Store Rent">Store Rent</option>
                  <option value="Staff Wages">Staff Wages</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Description / Supplier Note
                </label>
                <input
                  type="text"
                  placeholder="e.g., 1x 50kg LPG Refill"
                  value={expenseDesc}
                  onChange={(e) => setExpenseDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Amount (PHP) & Mode
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    placeholder="0.00"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    className="w-2/3 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    required
                  />
                  <select
                    value={expenseMode}
                    onChange={(e) => setExpenseMode(e.target.value)}
                    className="w-1/3 px-2 py-2 border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="Cash">Cash</option>
                    <option value="GCash">GCash</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="flex items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold py-2 px-4 rounded-lg text-sm transition cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Log Expense
              </button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-3">Date</th>
                      <th className="px-6 py-3">Category</th>
                      <th className="px-6 py-3">Description</th>
                      <th className="px-6 py-3">Mode</th>
                      <th className="px-6 py-3 text-right">Amount</th>
                      {isAdmin && <th className="px-6 py-3 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {expenses.map((exp) => (
                      <tr key={exp.id}>
                        <td className="px-6 py-3 text-slate-500">
                          {exp.expense_date}
                        </td>
                        <td className="px-6 py-3 font-semibold">
                          {exp.category}
                        </td>
                        <td className="px-6 py-3">{exp.description}</td>
                        <td className="px-6 py-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-xs font-medium">
                            {exp.payment_mode}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-right font-bold text-rose-600">
                          {formatPHP(Number(exp.amount))}
                        </td>
                        {isAdmin && (
                          <td className="px-6 py-3 text-right">
                            <button
                              onClick={() => handleDeleteExpense(exp.id)}
                              className="text-rose-600 hover:bg-rose-50 p-1.5 rounded cursor-pointer"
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

        {/* MODULE 4: FINANCIAL REPORTS */}
        {activeTab === "reports" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center no-print">
              <div>
                <h2 className="text-2xl font-bold text-slate-800">
                  Financial Statements & Summaries
                </h2>
                <p className="text-sm text-slate-500">
                  Auto-generated from live Supabase transaction records
                </p>
              </div>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print / Save as PDF
              </button>
            </div>

            <div className="bg-white p-8 rounded-xl border border-slate-200 shadow-xs max-w-3xl mx-auto">
              <div className="text-center border-b border-slate-200 pb-4 mb-6">
                <h3 className="text-lg font-bold text-slate-900">
                  KNK LAUNDRY CENTER
                </h3>
                <p className="text-sm text-slate-600">
                  Statement of Comprehensive Income
                </p>
                <p className="text-xs text-slate-400">
                  Naga City, Camarines Sur (Illustrative Period Summary)
                </p>
              </div>

              <div className="space-y-4 text-sm">
                <div>
                  <h4 className="font-bold text-slate-800 uppercase text-xs tracking-wider mb-2">
                    Service Revenues
                  </h4>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-600 pl-3">
                      Collected Laundry Service Revenue (Cash)
                    </span>
                    <span className="font-medium">
                      {formatPHP(cashCollected)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-600 pl-3">
                      Collected Laundry Service Revenue (GCash)
                    </span>
                    <span className="font-medium">
                      {formatPHP(gcashCollected)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-600 pl-3">
                      Uncollected Pickup Revenue (Accounts Receivable)
                    </span>
                    <span className="font-medium">
                      {formatPHP(accountsReceivable)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 border-t border-slate-200 font-bold text-slate-900 mt-1">
                    <span>Total Billed Service Revenue</span>
                    <span>{formatPHP(totalBilledRevenue)}</span>
                  </div>
                </div>

                <div className="pt-2">
                  <h4 className="font-bold text-slate-800 uppercase text-xs tracking-wider mb-2">
                    Operating Expenses
                  </h4>
                  <div className="flex justify-between py-2 border-t border-slate-200 font-bold text-slate-900">
                    <span>Total Operating Expenses</span>
                    <span>({formatPHP(totalExpenses)})</span>
                  </div>
                </div>

                <div className="pt-4 border-t-2 border-slate-900 flex justify-between items-center text-base font-bold text-slate-900">
                  <span>NET INCOME (ACCRUAL BASIS)</span>
                  <span>{formatPHP(netIncomeAccrual)}</span>
                </div>

                <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-xs text-slate-600">
                  <span>
                    Net Operating Cash Flow (Collected Cash/GCash minus Paid
                    Expenses):
                  </span>
                  <span className="font-bold text-slate-800">
                    {formatPHP(netCashFlow)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}