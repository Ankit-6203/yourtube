import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CreditCard,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  XCircle,
  Clock,
  RotateCcw
} from "lucide-react";
import api from "../services/api";

function AdminPayments() {
  const [payments, setPayments] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/admin/payments", {
        params: {
          search: search.trim(),
          status,
          page,
          limit: 10
        }
      });

      setPayments(response.data.payments || []);
      setTotal(response.data.total || 0);
      setTotalPages(response.data.totalPages || 1);

    } catch (err) {
      console.error("Admin payments error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to load payment records."
      );
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPayments();
    }, 350);

    return () => clearTimeout(timer);
  }, [fetchPayments]);

  const statusConfig = {
    success: {
      label: "Successful",
      color: "bg-green-100 text-green-700",
      icon: <CheckCircle size={15} />
    },
    failed: {
      label: "Failed",
      color: "bg-red-100 text-red-700",
      icon: <XCircle size={15} />
    },
    refunded: {
      label: "Refunded",
      color: "bg-purple-100 text-purple-700",
      icon: <RotateCcw size={15} />
    },
    created: {
      label: "Pending",
      color: "bg-yellow-100 text-yellow-700",
      icon: <Clock size={15} />
    }
  };

  const formatDate = (value) => {
    if (!value) return "—";

    return new Date(value).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  };

  const formatAmount = (amount, currency) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR"
    }).format(Number(amount) || 0);
  };

  return (
    <div className="admin-payments min-h-screen bg-slate-100 dark:bg-slate-950 p-5 md:p-10">
      <div className="max-w-7xl mx-auto">

        <Link
          to="/admin/dashboard"
          className="inline-flex items-center gap-2 text-blue-600 hover:underline mb-7"
        >
          <ArrowLeft size={18} />
          Back to Admin Dashboard
        </Link>

        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
              Manage Payments
            </h1>
            <p className="text-slate-500 dark:text-slate-300 mt-2">
              View and search payment transactions from all users.
            </p>
          </div>

          <button
            onClick={fetchPayments}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 text-white px-5 py-3 hover:bg-blue-700 disabled:opacity-50"
          >
            <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm p-6 mb-6">
          <div className="flex items-center gap-3">
            <CreditCard className="text-blue-600" size={30} />
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-300">
                Matching Transactions
              </p>
              <h2 className="text-2xl font-bold dark:text-white">
                {total}
              </h2>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm p-5 mb-6">
          <div className="grid md:grid-cols-2 gap-4">

            <div className="relative">
              <Search
                className="absolute left-3 top-3 text-slate-400"
                size={19}
              />
              <input
                type="text"
                placeholder="Search username, email, payment ID, order ID or plan..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full border rounded-lg pl-10 pr-4 py-3 dark:bg-slate-800 dark:text-white dark:border-slate-700"
              />
            </div>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="border rounded-lg px-4 py-3 dark:bg-slate-800 dark:text-white dark:border-slate-700"
            >
              <option value="">All Payment Statuses</option>
              <option value="success">Successful</option>
              <option value="created">Pending</option>
              <option value="failed">Failed</option>
              <option value="refunded">Refunded</option>
            </select>

          </div>
        </div>

        {error && (
          <div className="bg-red-100 text-red-700 p-4 rounded-xl mb-5">
            {error}
            <button
              onClick={fetchPayments}
              className="ml-3 underline font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm overflow-hidden">

          {loading ? (
            <div className="p-12 text-center text-slate-500">
              <RefreshCw className="animate-spin mx-auto mb-3" size={25} />
              Loading payment records...
            </div>
          ) : payments.length === 0 ? (
            <div className="p-12 text-center">
              <CreditCard size={45} className="mx-auto text-slate-300 mb-4" />
              <h3 className="text-xl font-semibold dark:text-white">
                No payment records found
              </h3>
              <p className="text-slate-500 mt-2">
                Try changing your search or status filter.
              </p>
            </div>
          ) : (
            <div className="payment-table-scroll overflow-x-auto">
              <table className="w-full text-left min-w-[1150px]">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr className="text-sm text-slate-600 dark:text-slate-200">
                    <th className="p-4">User</th>
                    <th className="p-4">Plan</th>
                    <th className="p-4">Amount</th>
                    <th className="p-4">Payment ID</th>
                    <th className="p-4">Order ID</th>
                    <th className="p-4">Date</th>
                    <th className="p-4">Status</th>
                  </tr>
                </thead>

                <tbody>
                  {payments.map((payment) => {
                    const badge =
                      statusConfig[payment.status] || statusConfig.created;

                    const displayBadge =
                      payment.status === "success" && Number(payment.refunded_amount) > 0
                        ? {
                            label: "Partially Refunded",
                            color: "bg-orange-100 text-orange-700",
                            icon: <RotateCcw size={15} />
                          }
                        : badge;

                    return (
                      <tr
                        key={payment.id}
                        className="border-t dark:border-slate-800 dark:text-white"
                      >
                        <td className="p-4">
                          <p className="font-semibold">
                            {payment.username || "Unknown User"}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {payment.email || "—"}
                          </p>
                          <p className="text-xs text-slate-400">
                            User ID: {payment.user_id}
                          </p>
                        </td>

                        <td className="p-4 font-semibold">
                          {payment.plan_name || "Unknown Plan"}
                        </td>

                        <td className="p-4 font-semibold">
                          {formatAmount(payment.amount, payment.currency)}
                          {Number(payment.refunded_amount) > 0 && (
                            <p className="mt-1 text-xs font-medium text-orange-600">
                              Refunded: {formatAmount(payment.refunded_amount, payment.currency)}
                            </p>
                          )}
                        </td>

                        <td className="p-4 text-sm">
                          {payment.payment_id || "Not completed"}
                        </td>

                        <td className="p-4 text-sm">
                          {payment.order_id || "—"}
                        </td>

                        <td className="p-4 text-sm">
                          {formatDate(payment.created_at)}
                        </td>

                        <td className="p-4">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${badge.color}`}>
                            {displayBadge.icon}
                            {displayBadge.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!loading && totalPages > 1 && (
            <div className="flex justify-between items-center p-5 border-t dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-300">
                Page {page} of {totalPages} · {total} records
              </p>

              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                  className="p-2 border rounded-lg disabled:opacity-40 dark:border-slate-700 dark:text-white"
                >
                  <ChevronLeft size={19} />
                </button>

                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                  className="p-2 border rounded-lg disabled:opacity-40 dark:border-slate-700 dark:text-white"
                >
                  <ChevronRight size={19} />
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default AdminPayments;
