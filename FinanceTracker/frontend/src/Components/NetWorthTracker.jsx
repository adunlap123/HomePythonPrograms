import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCsrfToken } from "../api";
import {
  Alert, Box, Button, Card, CardContent, Checkbox, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, FormControlLabel, InputLabel,
  MenuItem, Select, Slider, Stack, Tab, Tabs, TextField, Typography
} from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";

const API_BASE = window.location.origin;
// Keep the existing Fetch response handling, but attach the session CSRF token
// to every state-changing request. Cookies remain managed by the browser.
function authenticatedFetch(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const token = getCsrfToken();
    if (token) headers.set("X-CSRF-Token", token);
  }
  return fetch(url, { ...options, credentials: "same-origin", headers });
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHEETS = ["FidPositions", "FidTrans", "MESPGavin", "MESPGabi", "StateFarmIRA", "ChasePos", "HSA", "FidCotPos", "CotFidTrans"];
const years = Array.from({ length: 41 }, (_, i) => new Date().getFullYear() - 30 + i);
const currency = (value) => value == null ? "Not available" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value));
const number = (value) => value == null ? "" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 8 }).format(Number(value));
const selectStyle = {
  minWidth: 150,
  "& .MuiInputLabel-root": { color: "#cfd8dc !important" },
  "& .MuiSelect-select": { color: "#ffffff !important", WebkitTextFillColor: "#ffffff" },
  "& .MuiOutlinedInput-root": { color: "#ffffff", backgroundColor: "#2b2b2b" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#78909c" },
  "& .MuiSvgIcon-root": { color: "#ffffff" }
};
const gridStyle = {
  color: "#f5f5f5", borderColor: "#555", backgroundColor: "#252525",
  "& .MuiDataGrid-columnHeaders, & .MuiDataGrid-columnHeader": { backgroundColor: "#303b48 !important", color: "#ffffff !important" },
  "& .MuiDataGrid-columnHeaderTitle": { color: "#ffffff !important", fontWeight: "bold", fontSize: "0.95rem" },
  "& .MuiDataGrid-row:nth-of-type(even)": { backgroundColor: "#303030" },
  "& .MuiDataGrid-cell": { borderColor: "#444" },
  "& .MuiDataGrid-footerContainer, & .MuiTablePagination-root": { color: "#f5f5f5", borderColor: "#555" },
  "& .MuiSvgIcon-root": { color: "#cfd8dc" }
};
const darkInput = {
    "& .MuiInputLabel-root": {
        color: "#b0bec5 !important"
    },
    "& .MuiInputLabel-root.Mui-focused": {
        color: "#90caf9 !important"
    },
    "& .MuiOutlinedInput-root": {
        backgroundColor: "#303030",
        color: "#ffffff"
    },
    "& .MuiInputBase-input": {
        color: "#ffffff !important",
        WebkitTextFillColor: "#ffffff"
    },
    "& .MuiOutlinedInput-notchedOutline": {
        borderColor: "#78909c"
    },
    "& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": {
        borderColor: "#90caf9"
    },
    "& .MuiFormHelperText-root": {
        color: "#b0bec5"
    }
};

function NetWorthTracker() {
  const [reportTab, setReportTab] = useState(0);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [accounts, setAccounts] = useState([]);
  const [total, setTotal] = useState(0);
  const [previousAccounts, setPreviousAccounts] = useState(null);
  const [previousLoading, setPreviousLoading] = useState(false);
  const [previousError, setPreviousError] = useState("");
  const [loading, setLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [clearTarget, setClearTarget] = useState(null);
  const [clearPreview, setClearPreview] = useState(null);
  const [clearBusy, setClearBusy] = useState(false);
  const [clearError, setClearError] = useState("");
  const [transactions, setTransactions] = useState([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsError, setTransactionsError] = useState("");
  const [transactionAccount, setTransactionAccount] = useState("");
  const [transactionType, setTransactionType] = useState("");
  const [transactionSearch, setTransactionSearch] = useState("");
  const [transactionDateRange, setTransactionDateRange] = useState(null);
  const [transactionSortModel, setTransactionSortModel] = useState([{ field: "transaction_date", sort: "desc" }]);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [accountHistoryYear, setAccountHistoryYear] = useState(new Date().getFullYear());
  const [accountHistory, setAccountHistory] = useState([]);
  const [accountHistoryLoading, setAccountHistoryLoading] = useState(false);
  const [accountHistoryError, setAccountHistoryError] = useState("");
  const [editing, setEditing] = useState(false);
  const [editValues, setEditValues] = useState(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailValues, setDetailValues] = useState(null);
  const [detailError, setDetailError] = useState("");
  const [detailBusy, setDetailBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selectedImportSheets, setSelectedImportSheets] = useState([...SHEETS]);
  const [file, setFile] = useState(null);
  const [defaultFileLoading, setDefaultFileLoading] = useState(false);
  const [importMonth, setImportMonth] = useState(new Date().getMonth() + 1);
  const [importYear, setImportYear] = useState(new Date().getFullYear());
  const [preview, setPreview] = useState(null);
  const [importMessage, setImportMessage] = useState(null);
  const [importBusy, setImportBusy] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const fileInputRef = useRef(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setReportError("");
    try {
      const response = await authenticatedFetch(`${API_BASE}/networth/accounts?year=${year}&month=${month}`);
      if (!response.ok) throw new Error(`Accounts request failed (${response.status}).`);
      const data = await response.json();
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
      setTotal(Number(data.total_net_worth || 0));
      return data;
    } catch (error) {
      setReportError(error.message || "Unable to load accounts.");
      setAccounts([]);
      setTotal(0);
      return null;
    } finally { setLoading(false); }
  }, [year, month]);
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true); setHistoryError("");
    try {
      const response = await authenticatedFetch(`${API_BASE}/networth/history?year=${year}`);
      if (!response.ok) throw new Error(`History request failed (${response.status}).`);
      const result = await response.json();
      setHistory(Array.isArray(result.months) ? result.months : []);
    } catch (error) { setHistoryError(error.message || "Unable to load history."); setHistory([]); }
    finally { setHistoryLoading(false); }
  }, [year]);
  const openClearMonth = async (row) => {
    setClearTarget(row);
    setClearPreview(null);
    setClearError("");
    setClearBusy(true);
    try {
      const response = await authenticatedFetch(`${API_BASE}/networth/months/${row.year}/${row.month}/clear-preview`);
      if (!response.ok) throw new Error(`Unable to preview deletion (${response.status}).`);
      setClearPreview(await response.json());
    } catch (error) { setClearError(error.message || "Unable to preview deletion."); }
    finally { setClearBusy(false); }
  };
  const confirmClearMonth = async () => {
    if (!clearTarget || !clearPreview || clearBusy || clearPreview.snapshot_rows === 0) return;
    setClearBusy(true); setClearError("");
    try {
      const { year: targetYear, month: targetMonth } = clearTarget;
      const response = await authenticatedFetch(
        `${API_BASE}/networth/months/${targetYear}/${targetMonth}/snapshots?confirm=${encodeURIComponent(clearPreview.confirmation_token)}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        const body = await response.json();
        throw new Error(typeof body.detail === "string" ? body.detail : `Delete failed (${response.status}).`);
      }
      await Promise.all([loadAccounts(), loadHistory()]);
      setClearTarget(null); setClearPreview(null);
    } catch (error) { setClearError(error.message || "Unable to clear month."); }
    finally { setClearBusy(false); }
  };
  const loadTransactions = useCallback(async () => {
    setTransactionsLoading(true); setTransactionsError("");
    try {
      const response = await authenticatedFetch(`${API_BASE}/networth/transactions`);
      if (!response.ok) throw new Error(`Transactions request failed (${response.status}).`);
      const result = await response.json();
      setTransactions(Array.isArray(result.transactions) ? result.transactions : []);
    } catch (error) { setTransactionsError(error.message || "Unable to load transactions."); setTransactions([]); }
    finally { setTransactionsLoading(false); }
  }, []);
  useEffect(() => { loadAccounts(); }, [loadAccounts]);
  useEffect(() => { loadHistory(); }, [loadHistory]);
  // Compare the selected month with the immediately preceding calendar month.
  // Re-fetch when accounts change so an Include in Net Worth edit is reflected.
  useEffect(() => {
    const controller = new AbortController();
    const previousMonth = month === 1 ? 12 : month - 1;
    const previousYear = month === 1 ? year - 1 : year;
    setPreviousAccounts(null);
    setPreviousLoading(true);
    setPreviousError("");
    (async () => {
      try {
        const response = await authenticatedFetch(
          `${API_BASE}/networth/accounts?year=${previousYear}&month=${previousMonth}`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error(`Previous month request failed (${response.status}).`);
        const data = await response.json();
        if (!controller.signal.aborted) setPreviousAccounts(data);
      } catch (error) {
        if (!controller.signal.aborted) setPreviousError(error.message || "Previous month unavailable.");
      } finally {
        if (!controller.signal.aborted) setPreviousLoading(false);
      }
    })();
    return () => controller.abort();
  }, [month, year, accounts]);
  useEffect(() => { loadTransactions(); }, [loadTransactions]);

  const loadAccountHistory = useCallback(async (accountId, historyYear) => {
    if (!accountId) return;
    setAccountHistoryLoading(true);
    setAccountHistoryError("");
    try {
      const response = await authenticatedFetch(`${API_BASE}/networth/accounts/${accountId}/history?year=${historyYear}`);
      if (!response.ok) throw new Error(`Account history request failed (${response.status}). Check the account history router.`);
      const result = await response.json();
      setAccountHistory(Array.isArray(result.months) ? result.months : []);
    } catch (error) {
      setAccountHistoryError(error.message || "Unable to load account balance history.");
      setAccountHistory([]);
    } finally { setAccountHistoryLoading(false); }
  }, []);
  useEffect(() => {
    if (selectedAccount?.id) loadAccountHistory(selectedAccount.id, accountHistoryYear);
  }, [selectedAccount?.id, accountHistoryYear, loadAccountHistory]);

  const accountHistoryColumns = [
    { field: "month_name", headerName: "Month", flex: 1, minWidth: 120 },
    { field: "balance", headerName: "Account Balance", width: 175, align: "right", headerAlign: "right",
      renderCell: (p) => p.value == null ? "No snapshot" : currency(p.value) },
    { field: "monthly_change", headerName: "Monthly Change", width: 170, align: "right", headerAlign: "right",
      renderCell: (p) => <Box sx={{ width: "100%", textAlign: "right", color: p.value == null ? "#b0bec5" : p.value >= 0 ? "#81c784" : "#ef9a9a" }}>
        {p.value == null ? "N/A" : currency(p.value)}
      </Box> },
    { field: "monthly_change_percent", headerName: "Change %", width: 125, align: "right", headerAlign: "right",
      renderCell: (p) => <Box sx={{ width: "100%", textAlign: "right", color: p.value == null ? "#b0bec5" : p.value >= 0 ? "#81c784" : "#ef9a9a" }}>
        {p.value == null ? "N/A" : `${Number(p.value).toFixed(2)}%`}
      </Box> },
    { field: "status", headerName: "Status", width: 135,
      renderCell: (p) => <Typography variant="body2" sx={{ color: p.value === "Snapshot" ? "#81c784" : "#ffcc80" }}>{p.value}</Typography> }
  ];

  const openAccount = (account) => {
    setAccountHistoryYear(year);
    setAccountHistory([]);
    setSelectedAccount(account);
    setEditing(false);
    setSaveError("");
    setSelectedDetail(null);
    setEditValues({
      display_name: account.display_name ?? "",
      display_institution: account.display_institution ?? "",
      account_type: account.account_type ?? "",
      include_in_networth: Boolean(account.include_in_networth),
      notes: account.notes ?? ""
    });
  };
  const closeAccount = () => {
    if (saveBusy || detailBusy) return;
    setSelectedAccount(null);
    setEditing(false);
    setSaveError("");
  };
  const saveAccount = async () => {
    if (!selectedAccount || !editValues) return;
    setSaveBusy(true);
    setSaveError("");
    try {
      const response = await authenticatedFetch(`${API_BASE}/networth/accounts/${selectedAccount.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: editValues.display_name.trim() || null,
          display_institution: editValues.display_institution.trim() || null,
          account_type: editValues.account_type.trim() || null,
          include_in_networth: editValues.include_in_networth,
          notes: editValues.notes
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : `Save failed (${response.status}).`);
      const updated = await loadAccounts();
      await loadHistory();
      if (!updated) throw new Error("Saved, but the account list could not refresh. Click Refresh Accounts.");
      const account = (updated.accounts || []).find((a) => a.id === selectedAccount.id);
      if (account) setSelectedAccount(account);
      setEditing(false);
    } catch (error) { setSaveError(error.message || "Unable to save account."); }
    finally { setSaveBusy(false); }
  };

  const openDetail = (detail) => {
    setSelectedDetail(detail);
    setDetailError("");
    setDetailValues({
      description: detail.description ?? "",
      quantity: detail.quantity == null ? "" : String(detail.quantity),
      price: detail.price == null ? "" : String(detail.price),
      cost_basis: detail.cost_basis == null ? "" : String(detail.cost_basis),
      balance: detail.value == null ? "" : String(detail.value)
    });
  };
  const saveDetail = async () => {
    if (!selectedDetail || !detailValues) return;
    const balanceOnly = selectedDetail.record_type === "BALANCE";
    const payload = { description: detailValues.description };
    if (balanceOnly) {
      if (detailValues.balance.trim() === "" || !Number.isFinite(Number(detailValues.balance))) {
        setDetailError("Enter a valid balance."); return;
      }
      payload.balance = detailValues.balance;
    } else {
      for (const field of ["quantity", "price"]) {
        if (detailValues[field].trim() === "" || !Number.isFinite(Number(detailValues[field])) || Number(detailValues[field]) < 0) {
          setDetailError(`Enter a valid ${field}.`); return;
        }
      }
      payload.quantity = detailValues.quantity;
      payload.price = detailValues.price;
      payload.cost_basis = detailValues.cost_basis.trim() === "" ? null : detailValues.cost_basis;
    }
    setDetailBusy(true); setDetailError("");
    try {
      const response = await authenticatedFetch(`${API_BASE}/networth/account-details/${selectedDetail.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) {
        const detail = result.detail;
        throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail || `Save failed (${response.status})`));
      }
      const updated = await loadAccounts();
      await loadHistory();
      if (!updated) throw new Error("Saved, but refresh failed. Use Refresh Accounts.");
      await loadAccountHistory(selectedAccount?.id, accountHistoryYear);
      const refreshed = (updated.accounts || []).find((a) => a.id === selectedAccount?.id);
      if (refreshed) setSelectedAccount(refreshed);
      setSelectedDetail(null); setDetailValues(null);
    } catch (error) { setDetailError(error.message || "Unable to save investment details."); }
    finally { setDetailBusy(false); }
  };

  const openImport = async () => {
    setImportMonth(month); setImportYear(year);
    setFile(null); setPreview(null); setImportMessage(null); setConfirmReplace(false);
    setSelectedImportSheets([...SHEETS]);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setImportOpen(true);
    setDefaultFileLoading(true);
    try {
      const response = await authenticatedFetch(`${API_BASE}/networth-imports/default-workbook`, { method: "POST" });
      if (!response.ok) throw new Error("Default workbook unavailable. Choose Excel File to continue.");
      const blob = await response.blob();
      if (!blob.size) throw new Error("Default workbook is empty. Choose Excel File to continue.");
      setFile(new File([blob], "Fidelity.xlsx", {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      }));
    } catch (error) {
      setImportMessage({ severity: "warning", text: error.message || "Choose an Excel file to continue." });
    } finally { setDefaultFileLoading(false); }
  };
  const makeForm = (replace) => {
    const form = new FormData();
    form.append("file", file);
    form.append("snapshot_month", String(importMonth));
    form.append("snapshot_year", String(importYear));
    form.append("selected_sheets", JSON.stringify(selectedImportSheets));
    if (replace) form.append("replace_existing", "true");
    return form;
  };
  const runImport = async (operation, replace = false) => {
    if (!file) return setImportMessage({ severity: "error", text: "Choose an .xlsx file first." });
    if (selectedImportSheets.length === 0) return setImportMessage({ severity: "error", text: "Select at least one worksheet." });
    setImportBusy(true); setImportMessage(null);
    try {
      const response = await authenticatedFetch(`${API_BASE}/networth-imports/${operation}`, { method: "POST", body: makeForm(replace) });
      const result = await response.json();
      if (response.status === 409) {
        setConfirmReplace(true);
        setImportMessage({ severity: "warning", text: result.detail?.message || "Existing snapshots found. Confirm replacement to continue." });
        return;
      }
      if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : `Import request failed (${response.status}).`);
      if (operation === "preview") { setPreview(result); setConfirmReplace(false); }
      else {
        setConfirmReplace(false); setPreview(null);
        setImportMessage({ severity: "success", text: `Saved ${result.account_detail_rows_saved} account detail rows and ${result.transactions_saved} transactions; skipped ${result.duplicate_transactions_skipped} duplicates.` });
        if (importYear === year) await loadHistory();
        if (importMonth === month && importYear === year) await loadAccounts();
        await loadTransactions();
      }
    } catch (error) { setImportMessage({ severity: "error", text: error.message || "Import failed." }); }
    finally { setImportBusy(false); }
  };

  const columns = useMemo(() => [
    { field: "account_name", headerName: "Account", flex: 1, minWidth: 170,
      renderCell: (p) => <Button size="small" sx={{ textTransform: "none", color: "#90caf9" }} onClick={(e) => { e.stopPropagation(); openAccount(p.row); }}>{p.value}</Button> },
    { field: "institution", headerName: "Institution", flex: 1, minWidth: 160 },
    { field: "account_type", headerName: "Type", flex: 1, minWidth: 130 },
    { field: "balance", headerName: "Balance", width: 160, align: "right", headerAlign: "right",
      renderCell: (p) => <Box sx={{ width: "100%", textAlign: "right", color: p.row.has_snapshot ? "#fff" : "#ffcc80" }}>{p.row.has_snapshot ? currency(p.value) : "No snapshot"}</Box> },
    { field: "include_in_networth", headerName: "Included", width: 105, align: "center", headerAlign: "center",
      renderCell: (p) => <Checkbox checked={Boolean(p.value)} disabled sx={{ "&.Mui-checked": { color: "#90caf9" } }} /> }
  // openAccount only uses setters, which remain stable within this component.
  ], []);
  const historyColumns = [
    { field: "month_name", headerName: "Month", flex: 1, minWidth: 120,
      renderCell: (p) => <Button size="small" sx={{ color: "#90caf9", textTransform: "none" }}
        onClick={(e) => { e.stopPropagation(); setMonth(p.row.month); setReportTab(0); }}>{p.value}</Button> },
    { field: "net_worth", headerName: "Net Worth", width: 170, align: "right", headerAlign: "right",
      renderCell: (p) => p.row.complete ? currency(p.value) : "Incomplete" },
    { field: "monthly_change", headerName: "Monthly Change", width: 165, align: "right", headerAlign: "right",
      renderCell: (p) => <Box sx={{ width: "100%", textAlign: "right", color: p.value == null ? "#b0bec5" : p.value >= 0 ? "#81c784" : "#ef9a9a" }}>
        {p.value == null ? "N/A" : currency(p.value)}
      </Box> },
    { field: "monthly_change_percent", headerName: "Change %", width: 120, align: "right", headerAlign: "right",
      renderCell: (p) => <Box sx={{ width: "100%", textAlign: "right", color: p.value == null ? "#b0bec5" : p.value >= 0 ? "#81c784" : "#ef9a9a" }}>
        {p.value == null ? "N/A" : `${Number(p.value).toFixed(2)}%`}
      </Box> },
    { field: "account_count", headerName: "Accounts", width: 125, align: "center", headerAlign: "center",
      renderCell: (p) => `${p.value} / ${p.row.expected_account_count}` },
    { field: "status", headerName: "Status", width: 135,
      renderCell: (p) => <Typography variant="body2" sx={{ color: p.row.complete ? "#81c784" : "#ffcc80" }}>
        {p.row.complete ? "Complete" : p.row.account_count === 0 ? "No snapshots" : "Incomplete"}
      </Typography> },
    { field: "clear_month", headerName: "Clear Month", width: 145, sortable: false,
      renderCell: (p) => <Button size="small" color="warning" disabled={p.row.account_count === 0}
        onClick={(event) => { event.stopPropagation(); openClearMonth(p.row); }}>Clear</Button> }
  ];
  const transactionColumns = [
    { field: "transaction_date", headerName: "Date", width: 120 },
    { field: "account_name", headerName: "Account", minWidth: 150, flex: 1 },
    { field: "transaction_type", headerName: "Type", minWidth: 180, flex: 1 },
    { field: "symbol", headerName: "Symbol", width: 105 },
    { field: "description", headerName: "Description", minWidth: 230, flex: 1.4 },
    { field: "quantity", headerName: "Quantity", width: 120, align: "right", headerAlign: "right", renderCell: (p) => number(p.value) },
    { field: "price", headerName: "Price", width: 125, align: "right", headerAlign: "right", renderCell: (p) => p.value == null ? "" : currency(p.value) },
    { field: "amount", headerName: "Amount", width: 150, align: "right", headerAlign: "right",
      renderCell: (p) => <Box sx={{ textAlign: "right", width: "100%", color: p.value == null ? "#b0bec5" : Number(p.value) >= 0 ? "#81c784" : "#ef9a9a" }}>
        {p.value == null ? "" : currency(p.value)}
      </Box> }
  ];
  const transactionAccounts = [...new Map(transactions.map((t) => [t.account_id, { id: t.account_id, name: t.account_name }])).values()]
    .sort((a, b) => a.name.localeCompare(b.name));
  const transactionTypes = [...new Set(transactions.map((t) => t.transaction_type).filter(Boolean))].sort();
  const sortedTransactionDates = [...new Set(transactions.map((t) => t.transaction_date).filter(Boolean))].sort();
  const maxDateIndex = Math.max(0, sortedTransactionDates.length - 1);
  const selectedDateRange = transactionDateRange
    ? [Math.min(transactionDateRange[0], maxDateIndex), Math.min(transactionDateRange[1], maxDateIndex)]
    : [0, maxDateIndex];
  const earliestDate = sortedTransactionDates[selectedDateRange[0]];
  const latestDate = sortedTransactionDates[selectedDateRange[1]];
  const filteredTransactions = transactions.filter((t) =>
    (!transactionAccount || String(t.account_id) === String(transactionAccount)) &&
    (!transactionType || t.transaction_type === transactionType) &&
    (!transactionSearch || `${t.description || ""} ${t.symbol || ""}`.toLowerCase().includes(transactionSearch.toLowerCase())) &&
    (!earliestDate || (t.transaction_date >= earliestDate && t.transaction_date <= latestDate))
  );
  const transactionTotal = filteredTransactions.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const sortedFilteredTransactions = [...filteredTransactions].sort((a, b) => {
    const { field = "transaction_date", sort = "desc" } = transactionSortModel[0] || {};
    const av = a[field], bv = b[field];
    const comparison = av == null && bv == null ? 0 : av == null ? -1 : bv == null ? 1
      : ["amount", "price", "quantity"].includes(field) ? Number(av) - Number(bv)
      : String(av).localeCompare(String(bv));
    return (sort === "asc" ? comparison : -comparison) || (b.id - a.id);
  });
  const exportTransactionsCsv = () => {
    const fields = [
      ["Date", "transaction_date"], ["Account", "account_name"], ["Type", "transaction_type"],
      ["Symbol", "symbol"], ["Description", "description"], ["Quantity", "quantity"],
      ["Price", "price"], ["Amount", "amount"]
    ];
    const escapeCsv = (value) => {
      let text = value == null ? "" : String(value);
      if (/^[\s]*[=+@-]/.test(text) && !/^-[0-9]+(\.[0-9]+)?$/.test(text)) text = "'" + text;
      return `"${text.replace(/"/g, '""')}"`;
    };
    const lines = [fields.map(([title]) => escapeCsv(title)).join(",")];
    for (const row of sortedFilteredTransactions) {
      lines.push(fields.map(([, key]) => escapeCsv(row[key])).join(","));
    }
    lines.push(fields.map(([title]) => title === "Date" ? escapeCsv("TOTAL") : title === "Amount" ? escapeCsv(transactionTotal.toFixed(2)) : escapeCsv("")).join(","));
    const blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `networth_transactions_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };


  // Account classification uses account type first and source sheet as a fallback.
  // Unknown account types are deliberately excluded from these category metrics.
  const accountCategory = (account) => {
    const type = String(account.account_type || "").toLowerCase();
    if (/checking|savings|money market deposit/.test(type)) return "cash";
    if (/brokerage|investment|401\(?k\)?|403\(?b\)?|ira|roth|retirement|pension|529|education|stock|mutual fund/.test(type)) return "investment";
    const source = String(account.source_sheet || "").toLowerCase();
    if (source === "chasepos") return "cash";
    if (["fidpositions", "mespgavin", "mespgabi", "statefarmira", "hsa", "fidcotpos"].includes(source)) return "investment";
    return "other";
  };
  const includedAccounts = accounts.filter((account) => account.include_in_networth);
  const currentComplete = includedAccounts.length > 0 && includedAccounts.every((account) => account.has_snapshot);
  const previousIncluded = (previousAccounts?.accounts || []).filter((account) => account.include_in_networth);
  const previousComplete = previousIncluded.length > 0 && previousIncluded.every((account) => account.has_snapshot);
  const previousTotal = previousAccounts?.total_net_worth;
  const canCompare = currentComplete && previousComplete && !previousLoading && !previousError && previousTotal != null;
  const monthlyChange = canCompare ? total - Number(previousTotal) : null;
  const monthlyChangePercent = canCompare && Number(previousTotal) !== 0
    ? (monthlyChange / Math.abs(Number(previousTotal))) * 100 : null;
  const investmentAccounts = includedAccounts.filter((account) => account.has_snapshot && accountCategory(account) === "investment").length;
  // Checking & Savings dashboard is sourced strictly from the Chase institution.
  // Use the original imported institution so user display-name edits do not change the total.
  const isChase = (account) => String(account.imported_institution || account.institution || "").trim().toLowerCase() === "chase";
  const cashAccounts = includedAccounts.filter((account) => account.has_snapshot && isChase(account));
  const cashBalance = cashAccounts.reduce((sum, account) => sum + Number(account.balance || 0), 0);
  const cashIncomplete = includedAccounts.some((account) => isChase(account) && !account.has_snapshot);
  const previousMonthName = MONTHS[month === 1 ? 11 : month - 2];
  const previousMonthYear = month === 1 ? year - 1 : year;
  const cardStyle = {
    backgroundColor: "#304253", color: "#ffffff", border: "1px solid #526779",
    borderRadius: 2, minWidth: 0, height: "100%", boxShadow: "none"
  };
  const cardLabelStyle = { color: "#cfd8dc", fontWeight: 600, fontSize: "0.9rem" };
  const cardValueStyle = { mt: 1, fontSize: { xs: "1.15rem", md: "1.3rem", xl: "1.5rem" }, fontWeight: 700, overflowWrap: "anywhere" };

  const investmentColumns = [
    { field: "symbol", headerName: "Symbol", width: 105 },
    { field: "description", headerName: "Description", flex: 1, minWidth: 225 },
    { field: "quantity", headerName: "Quantity", width: 120, renderCell: (p) => number(p.value) },
    { field: "price", headerName: "Price", width: 120, renderCell: (p) => p.value == null ? "" : currency(p.value) },
    { field: "value", headerName: "Value", width: 145, renderCell: (p) => currency(p.value) },
    { field: "cost_basis", headerName: "Cost Basis", width: 140, renderCell: (p) => p.value == null ? "" : currency(p.value) },
    { field: "edit", headerName: "Edit", width: 95, sortable: false,
      renderCell: (p) => <Button size="small" onClick={(e) => { e.stopPropagation(); openDetail(p.row); }}>Edit</Button> }
  ];

  return (
    <Box sx={{ p: 2, backgroundColor: "#1e1e1e", color: "#fff", minHeight: "100vh" }}>
      <Typography variant="h4" sx={{ mb: 2, color: "#fff", fontWeight: "bold" }}>NetWorth Tracker</Typography>
      <Stack direction={{ xs: "column", md: "row" }} spacing={3}
          sx={{ mb: 3, alignItems: { md: "center" }, flexWrap: "wrap" }}>
          <Box sx={{ width: 220, px: 2, color: "#f1f5fa" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: "#cfd8dc" }}>
              Month: {MONTHS[month - 1]}
            </Typography>
            <Slider value={month} onChange={(_, value) => setMonth(Number(value))}
              min={1} max={12} step={1}
              marks={[{ value: 1, label: "Jan" }, { value: 3, label: "Mar" },
                { value: 6, label: "Jun" }, { value: 9, label: "Sep" },
                { value: 12, label: "Dec" }]}
              valueLabelDisplay="auto" valueLabelFormat={(value) => MONTHS[value - 1]}
              aria-label="Select month"
              sx={{ color: "#1976d2", "& .MuiSlider-markLabel": { color: "#f1f5fa" } }} />
          </Box>
          <Box sx={{ width: 220, px: 2, color: "#f1f5fa" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: "#cfd8dc" }}>
              Year: {year}
            </Typography>
            <Slider value={year} onChange={(_, value) => setYear(Number(value))}
              min={2026} max={2040} step={1}
              marks={[{ value: 2026, label: "2026" },
                { value: 2040, label: "2040" }]}
              valueLabelDisplay="auto" valueLabelFormat={(value) => String(value)}
              aria-label="Select year"
              sx={{ color: "#1976d2", "& .MuiSlider-markLabel": { color: "#f1f5fa" } }} />
          </Box>
          <Button variant="outlined" onClick={loadAccounts}>Refresh Accounts</Button>
          <Button variant="contained" onClick={openImport}>Import Fidelity.xlsx</Button>
      </Stack>     <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 1.5, mb: 2 }}>
        <Card sx={cardStyle}>
          <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
            <Typography sx={cardLabelStyle}>Net Worth</Typography>
            <Typography variant="caption" sx={{ color: "#b7cbd9" }}>{MONTHS[month - 1]} {year}</Typography>
            <Typography sx={cardValueStyle}>{loading ? "Loading..." : reportError ? "Unavailable" : currency(total)}</Typography>
            {!loading && !reportError && !currentComplete && <Typography variant="caption" sx={{ color: "#ffcc80" }}>Partial: missing snapshots</Typography>}
          </CardContent>
        </Card>
        <Card sx={cardStyle}>
          <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
            <Typography sx={cardLabelStyle}>Monthly Change</Typography>
            <Typography variant="caption" sx={{ color: "#b7cbd9" }}>vs. {previousMonthName} {previousMonthYear}</Typography>
            <Typography sx={{ ...cardValueStyle, color: monthlyChange == null ? "#cfd8dc" : monthlyChange >= 0 ? "#92e3af" : "#ffabab" }}>
              {previousLoading || loading ? "Loading..." : monthlyChange == null ? "N/A" : `${monthlyChange > 0 ? "+" : ""}${currency(monthlyChange)}`}
            </Typography>
            <Typography variant="caption" sx={{ color: monthlyChangePercent == null ? "#cfd8dc" : monthlyChangePercent >= 0 ? "#92e3af" : "#ffabab" }}>
              {monthlyChangePercent == null ? "Requires complete consecutive months" : `${monthlyChangePercent > 0 ? "+" : ""}${monthlyChangePercent.toFixed(2)}%`}
            </Typography>
          </CardContent>
        </Card>
        <Card sx={cardStyle}>
          <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
            <Typography sx={cardLabelStyle}>Investment Accounts</Typography>
            <Typography variant="caption" sx={{ color: "#b7cbd9" }}>{MONTHS[month - 1]} {year}</Typography>
            <Typography sx={cardValueStyle}>{loading ? "Loading..." : reportError ? "N/A" : investmentAccounts}</Typography>
            <Typography variant="caption" sx={{ color: "#cfd8dc" }}>Included accounts with snapshots</Typography>
          </CardContent>
        </Card>
        <Card sx={cardStyle}>
          <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
            <Typography sx={cardLabelStyle}>Checking &amp; Savings</Typography>
            <Typography variant="caption" sx={{ color: "#b7cbd9" }}>{MONTHS[month - 1]} {year}</Typography>
            <Typography sx={cardValueStyle}>{loading ? "Loading..." : reportError ? "N/A" : currency(cashBalance)}</Typography>
            {cashIncomplete && <Typography variant="caption" sx={{ color: "#ffcc80" }}>Partial: missing cash snapshots</Typography>}
          </CardContent>
        </Card>
      </Box>
      <Typography variant="caption" sx={{ color: "#b7cbd9", display: "block", mb: 2 }}>
        Included accounts with available snapshots contribute to totals. Incomplete months are not treated as zero.
      </Typography>
      <Tabs value={reportTab} onChange={(_, value) => setReportTab(value)}
        aria-label="Net Worth reports" variant="scrollable" scrollButtons="auto"
        sx={{ mb: 2, borderBottom: "1px solid #52606d", minHeight: 48,
          "& .MuiTab-root": { color: "#cfd8dc", fontWeight: 700, textTransform: "none", fontSize: "1rem" },
          "& .MuiTab-root.Mui-selected": { color: "#90caf9" },
          "& .MuiTabs-indicator": { backgroundColor: "#90caf9", height: 3 } }}>
        <Tab label="Accounts" id="networth-tab-0" aria-controls="networth-panel-0" />
        <Tab label="Monthly History" id="networth-tab-1" aria-controls="networth-panel-1" />
        <Tab label="Transactions" id="networth-tab-2" aria-controls="networth-panel-2" />
      </Tabs>
      <Box role="tabpanel" id="networth-panel-0" aria-labelledby="networth-tab-0" hidden={reportTab !== 0}>
      {reportError && <Alert severity="error" sx={{ mb: 2 }}>{reportError}</Alert>}
      <Typography variant="h6" sx={{ mb: 1 }}>Accounts</Typography>
      <Box sx={{ height: 520, width: "100%" }}>
        <DataGrid rows={accounts} columns={columns} loading={loading} pageSizeOptions={[10, 25, 50]}
          initialState={{ pagination: { paginationModel: { pageSize: 25, page: 0 } } }}
          disableRowSelectionOnClick onRowClick={(p) => openAccount(p.row)} sx={gridStyle} />
      </Box>

      </Box>
      <Box role="tabpanel" id="networth-panel-1" aria-labelledby="networth-tab-1" hidden={reportTab !== 1}>
      <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} spacing={2} sx={{ mt: 1, mb: 1 }}>
        <Typography variant="h6">Monthly Net Worth History: {year}</Typography>
        <Button size="small" variant="outlined" onClick={loadHistory}>Refresh History</Button>
      </Stack>
      {historyError && <Alert severity="error" sx={{ mb: 1 }}>{historyError}</Alert>}
      <Box sx={{ height: 520, width: "100%", mb: 3 }}>
        <DataGrid rows={history.map((row) => ({ ...row, id: `${row.year}-${row.month}` }))}
          columns={historyColumns} loading={historyLoading} disableRowSelectionOnClick hideFooter
          onRowClick={(params) => { setMonth(params.row.month); setReportTab(0); }} sx={gridStyle} />
      </Box>

      </Box>
      <Box role="tabpanel" id="networth-panel-2" aria-labelledby="networth-tab-2" hidden={reportTab !== 2}>
      <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} spacing={2} sx={{ mt: 1, mb: 2 }}>
        <Typography variant="h6">Investment Transactions</Typography>
        <Button size="small" variant="outlined" onClick={loadTransactions}>Refresh Transactions</Button>
      </Stack>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
        <FormControl size="small" sx={{ ...selectStyle, minWidth: 190 }}>
          <InputLabel id="transaction-account-label">Account</InputLabel>
          <Select labelId="transaction-account-label" label="Account" value={transactionAccount}
            onChange={(e) => setTransactionAccount(e.target.value)}>
            <MenuItem value="">All Accounts</MenuItem>
            {transactionAccounts.map((a) => <MenuItem key={a.id} value={String(a.id)}>{a.name}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ ...selectStyle, minWidth: 190 }}>
          <InputLabel id="transaction-type-label">Type</InputLabel>
          <Select labelId="transaction-type-label" label="Type" value={transactionType}
            onChange={(e) => setTransactionType(e.target.value)}>
            <MenuItem value="">All Types</MenuItem>
            {transactionTypes.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
          </Select>
        </FormControl>
        <TextField size="small" label="Search Description or Symbol" value={transactionSearch}
          onChange={(e) => setTransactionSearch(e.target.value)} sx={{ ...darkInput, minWidth: 240 }} />
        <Button variant="outlined" onClick={() => { setTransactionAccount(""); setTransactionType(""); setTransactionSearch(""); setTransactionDateRange(null); }}>Reset Filters</Button>
        <Button variant="contained" onClick={exportTransactionsCsv} disabled={transactionsLoading || filteredTransactions.length === 0}>Export CSV</Button>
      </Stack>
      <Box sx={{ mb: 2, maxWidth: 780, px: 2 }}>
        <Typography variant="body2" sx={{ color: "#ffffff", mb: 1 }}>
          Transaction dates: {earliestDate || "No dates"} to {latestDate || "No dates"}
        </Typography>
        <Slider
          value={selectedDateRange}
          min={0}
          max={maxDateIndex}
          step={1}
          disableSwap
          disabled={sortedTransactionDates.length < 2}
          onChange={(_, value) => { if (Array.isArray(value)) setTransactionDateRange(value); }}
          valueLabelDisplay="auto"
          valueLabelFormat={(index) => sortedTransactionDates[index] || ""}
          aria-label="Transaction date range"
          sx={{ color: "#90caf9" }}
        />
      </Box>
      {transactionsError && <Alert severity="error" sx={{ mb: 1 }}>{transactionsError}</Alert>}
      <Box sx={{ height: 520, width: "100%" }}>
        <DataGrid rows={filteredTransactions} columns={transactionColumns} loading={transactionsLoading}
          sortModel={transactionSortModel} onSortModelChange={setTransactionSortModel}
          pageSizeOptions={[10, 25, 50]} initialState={{ pagination: { paginationModel: { pageSize: 25, page: 0 } } }}
          disableRowSelectionOnClick sx={gridStyle} />
      </Box>
      <Box sx={{ mt: 1, mb: 3, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
        <Typography>{filteredTransactions.length} transaction(s)</Typography>
        <Typography fontWeight="bold">Filtered Amount Total: {currency(transactionTotal)}</Typography>
      </Box>

      </Box>
      <Dialog open={Boolean(clearTarget)} onClose={() => { if (!clearBusy) setClearTarget(null); }}
        maxWidth="sm" fullWidth slotProps={{ paper: { sx: { backgroundColor: "#252525", color: "#fff" } } }}>
        <DialogTitle>Clear {clearTarget?.month_name} {clearTarget?.year} Net Worth Data?</DialogTitle>
        <DialogContent dividers>
          {clearError && <Alert severity="error" sx={{ mb: 2 }}>{clearError}</Alert>}
          {clearBusy && !clearPreview && <Typography>Checking monthly snapshots...</Typography>}
          {clearPreview && <Stack spacing={2}>
            <Alert severity="warning">This permanently removes account snapshots for this month only. It does not delete transactions or accounts.</Alert>
            <Typography>Monthly account-detail rows: {clearPreview.snapshot_rows}</Typography>
            <Typography>Accounts affected: {clearPreview.account_count}</Typography>
            <Typography>Transactions deleted: 0</Typography>
          </Stack>}
        </DialogContent>
        <DialogActions>
          <Button disabled={clearBusy} onClick={() => setClearTarget(null)}>Cancel</Button>
          <Button color="error" variant="contained" disabled={clearBusy || !clearPreview || clearPreview.snapshot_rows === 0}
            onClick={confirmClearMonth}>Confirm Delete</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(selectedAccount)} onClose={closeAccount} maxWidth="lg" fullWidth
        PaperProps={{ sx: { backgroundColor: "#252525", color: "#ffffff" } }}>
        <DialogTitle>Account Details: {selectedAccount?.account_name}</DialogTitle>
        <DialogContent dividers>
          {selectedAccount && <Stack spacing={2} sx={{ pt: 1 }}>
            {saveError && <Alert severity="error">{saveError}</Alert>}
            {editing && editValues ? <>
              <Alert severity="info">Imported names and account identifiers remain unchanged. Custom names are used only for display.</Alert>
              <TextField label="Display Account Name" value={editValues.display_name}
                onChange={(e) => setEditValues((v) => ({ ...v, display_name: e.target.value }))}
                helperText={`Original: ${selectedAccount.imported_account_name || selectedAccount.account_name}`}
                sx={darkInput} inputProps={{ maxLength: 200 }} fullWidth />
              <TextField label="Display Institution" value={editValues.display_institution}
                onChange={(e) => setEditValues((v) => ({ ...v, display_institution: e.target.value }))}
                helperText={`Original: ${selectedAccount.imported_institution || selectedAccount.institution}`}
                sx={darkInput} inputProps={{ maxLength: 100 }} fullWidth />
              <TextField label="Account Type" value={editValues.account_type}
                onChange={(e) => setEditValues((v) => ({ ...v, account_type: e.target.value }))}
                sx={darkInput} inputProps={{ maxLength: 100 }} fullWidth />
              <FormControlLabel label="Include in Net Worth" control={<Checkbox checked={editValues.include_in_networth}
                onChange={(e) => setEditValues((v) => ({ ...v, include_in_networth: e.target.checked }))}
                sx={{ color: "#90caf9", "&.Mui-checked": { color: "#90caf9" } }} />} />
              <TextField label="Notes" multiline minRows={3} value={editValues.notes}
                onChange={(e) => setEditValues((v) => ({ ...v, notes: e.target.value }))}
                sx={darkInput} inputProps={{ maxLength: 2000 }} fullWidth />
            </> : <>
              <Typography>Institution: {selectedAccount.institution}</Typography>
              <Typography>Account type: {selectedAccount.account_type || "Not specified"}</Typography>
              <Typography>Account number: {selectedAccount.account_number || "Not specified"}</Typography>
              <Typography>Included in net worth: {selectedAccount.include_in_networth ? "Yes" : "No"}</Typography>
              {selectedAccount.notes && <Typography>Notes: {selectedAccount.notes}</Typography>}
            </>}
            <Typography>Snapshot: {MONTHS[month - 1]} {year}</Typography>
            <Typography fontWeight="bold">Balance: {selectedAccount.has_snapshot ? currency(selectedAccount.balance) : "No snapshot available"}</Typography>
            <Typography variant="h6">Investment Details / Balances</Typography>
            <Box sx={{ height: 350, width: "100%" }}>
              <DataGrid rows={selectedAccount.investments || []} columns={investmentColumns}
                pageSizeOptions={[5, 10, 25]} initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }} sx={gridStyle} />
            </Box>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }} sx={{ pt: 2 }}>
              <Typography variant="h6" sx={{ flexGrow: 1 }}>Account Balance History</Typography>
              <FormControl size="small" sx={selectStyle}>
                <InputLabel id="account-history-year-label">History Year</InputLabel>
                <Select labelId="account-history-year-label" label="History Year" value={accountHistoryYear}
                  onChange={(e) => setAccountHistoryYear(Number(e.target.value))}>
                  {years.map((y) => <MenuItem value={y} key={y}>{y}</MenuItem>)}
                </Select>
              </FormControl>
              <Button variant="outlined" onClick={() => loadAccountHistory(selectedAccount.id, accountHistoryYear)}>
                Refresh History
              </Button>
            </Stack>
            <Typography variant="body2" sx={{ color: "#cfd8dc" }}>
              Missing months show No snapshot. Changes are calculated only between consecutive months with snapshots.
            </Typography>
            {accountHistoryError && <Alert severity="error">{accountHistoryError}</Alert>}
            <Box sx={{ height: 520, width: "100%" }}>
              <DataGrid rows={accountHistory} columns={accountHistoryColumns} loading={accountHistoryLoading}
                hideFooter disableRowSelectionOnClick sx={gridStyle} />
            </Box>
          </Stack>}
        </DialogContent>
        <DialogActions>
          {editing ? <>
            <Button disabled={saveBusy} onClick={() => { setEditing(false); setSaveError(""); }}>Cancel Edits</Button>
            <Button disabled={saveBusy} variant="contained" onClick={saveAccount}>Save</Button>
          </> : <>
            <Button onClick={closeAccount}>Close</Button>
            <Button variant="contained" onClick={() => { setEditing(true); setSaveError(""); }}>Edit Account</Button>
          </>}
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(selectedDetail)} onClose={() => { if (!detailBusy) setSelectedDetail(null); }}
        maxWidth="sm" fullWidth slotProps={{ paper: { sx: { backgroundColor: "#252525", color: "#ffffff" } } }}>
        <DialogTitle>Edit {selectedDetail?.record_type === "BALANCE" ? "Account Balance" : "Investment"}</DialogTitle>
        <DialogContent dividers>
          {selectedDetail && detailValues && <Stack spacing={2} sx={{ pt: 1 }}>
            {detailError && <Alert severity="error">{detailError}</Alert>}
            <Typography variant="body2">Changes apply only to {MONTHS[month - 1]} {year}.</Typography>
            <TextField label="Description" value={detailValues.description} sx={darkInput} fullWidth
              onChange={(e) => setDetailValues((v) => ({ ...v, description: e.target.value }))} />
            {selectedDetail.record_type === "BALANCE" ? (
              <TextField label="Account Balance" type="number" value={detailValues.balance} sx={darkInput} fullWidth
                onChange={(e) => setDetailValues((v) => ({ ...v, balance: e.target.value }))} />
            ) : <>
              <Typography>Symbol: {selectedDetail.symbol || "Not specified"}</Typography>
              <TextField label="Quantity" type="number" value={detailValues.quantity} sx={darkInput} fullWidth
                onChange={(e) => setDetailValues((v) => ({ ...v, quantity: e.target.value }))} />
              <TextField label="Price" type="number" value={detailValues.price} sx={darkInput} fullWidth
                onChange={(e) => setDetailValues((v) => ({ ...v, price: e.target.value }))} />
              <TextField label="Cost Basis" type="number" value={detailValues.cost_basis} sx={darkInput} fullWidth
                onChange={(e) => setDetailValues((v) => ({ ...v, cost_basis: e.target.value }))} />
              <Alert severity="info">Market value is calculated as Quantity × Price when saved. It cannot be edited directly.</Alert>
            </>}
          </Stack>}
        </DialogContent>
        <DialogActions>
          <Button disabled={detailBusy} onClick={() => setSelectedDetail(null)}>Cancel</Button>
          <Button disabled={detailBusy} variant="contained" onClick={saveDetail}>Save Detail</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={importOpen} onClose={() => !importBusy && setImportOpen(false)} maxWidth="sm" fullWidth
        slotProps={{ paper: { sx: { backgroundColor: "#252525 !important", color: "#ffffff !important",
          "& .MuiDialogTitle-root": { color: "#ffffff !important" },
          "& .MuiDialogContent-root": { color: "#ffffff !important" },
          "& .MuiFormControlLabel-label": { color: "#ffffff !important" } } } }}>
        <DialogTitle sx={{ color: "#ffffff !important", fontWeight: 700 }}>Import Net Worth Data</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Button component="label" variant="outlined">Choose Excel File
              <input ref={fileInputRef} hidden type="file" accept=".xlsx" onChange={(e) => {
                const chosen = e.target.files?.[0] || null;
                setFile(chosen?.name.toLowerCase().endsWith(".xlsx") ? chosen : null);
                setPreview(null); setConfirmReplace(false);
                setImportMessage(chosen && !chosen.name.toLowerCase().endsWith(".xlsx") ? { severity: "error", text: "Choose an .xlsx file." } : null);
              }} />
            </Button>
            <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
              {defaultFileLoading ? "Loading default network workbook..." : file ? `${file.name} (${(file.size / 1024).toFixed(0)} KB)` : "No file selected"}
            </Typography>
            <Typography variant="body2">Select the snapshot month and year. Transactions keep their original transaction dates.</Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <FormControl fullWidth sx={selectStyle}><InputLabel id="import-month-label">Snapshot Month</InputLabel>
                <Select label="Snapshot Month" labelId="import-month-label" value={importMonth} onChange={(e) => { setImportMonth(Number(e.target.value)); setPreview(null); setConfirmReplace(false); }}>
                  {MONTHS.map((name, i) => <MenuItem value={i + 1} key={name}>{name}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl fullWidth sx={selectStyle}><InputLabel id="import-year-label">Snapshot Year</InputLabel>
                <Select label="Snapshot Year" labelId="import-year-label" value={importYear} onChange={(e) => { setImportYear(Number(e.target.value)); setPreview(null); setConfirmReplace(false); }}>
                  {years.map((y) => <MenuItem value={y} key={y}>{y}</MenuItem>)}
                </Select>
              </FormControl>
            </Stack>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: "#ffffff !important" }}>Worksheets to Import</Typography>
            <Stack direction="row" spacing={1}>
              <Button size="small" onClick={() => { setSelectedImportSheets([...SHEETS]); setPreview(null); setConfirmReplace(false); }}>Select All</Button>
              <Button size="small" onClick={() => { setSelectedImportSheets([]); setPreview(null); setConfirmReplace(false); }}>Clear All</Button>
            </Stack>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 0.5 }}>
              {SHEETS.map((sheet) => (
                <FormControlLabel key={sheet}
                  control={<Checkbox checked={selectedImportSheets.includes(sheet)}
                    onChange={(e) => {
                      setSelectedImportSheets((current) => e.target.checked
                        ? SHEETS.filter((name) => current.includes(name) || name === sheet)
                        : current.filter((name) => name !== sheet));
                      setPreview(null); setConfirmReplace(false); setImportMessage(null);
                    }} sx={{ color: "#90caf9", "&.Mui-checked": { color: "#90caf9" } }} />}
                  label={<Typography sx={{ color: "#ffffff !important", fontWeight: 500 }}>{sheet}</Typography>}
                  sx={{ color: "#ffffff !important", m: 0 }} />
              ))}
            </Box>
            <Alert severity="info">Reporting period: {MONTHS[importMonth - 1]} {importYear}. Selected: {selectedImportSheets.length} of {SHEETS.length} worksheets.</Alert>
            {preview && <Alert severity="info">Preview: {preview.account_detail_rows} account detail rows, {preview.transactions_in_file} transactions. {preview.requires_replacement_confirmation && `${preview.accounts_with_existing_snapshots} accounts already have snapshots.`}</Alert>}
            {importMessage && <Alert severity={importMessage.severity}>{importMessage.text}</Alert>}
            {confirmReplace && <Alert severity="warning">Existing snapshots for involved accounts will be replaced; duplicate transactions will be skipped.</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2, py: 2, gap: 1, flexWrap: "wrap", backgroundColor: "#252525" }}>
          <Button sx={{ color: "#90caf9", fontWeight: 700 }} disabled={importBusy} onClick={() => setImportOpen(false)}>Close</Button>
          <Button variant="outlined" disabled={importBusy || defaultFileLoading || !file || selectedImportSheets.length === 0}
            sx={{ color: "#90caf9", borderColor: "#90caf9", fontWeight: 700,
              "&.Mui-disabled": { color: "#b0bec5", borderColor: "#667580" } }}
            onClick={() => runImport("preview")}>Preview</Button>
          {confirmReplace ? <Button variant="contained" color="warning" disabled={importBusy}
              sx={{ fontWeight: 700, "&.Mui-disabled": { color: "#b0bec5", backgroundColor: "#424242" } }}
              onClick={() => runImport("import", true)}>Confirm Replace</Button>
            : <Button variant="contained" disabled={importBusy || defaultFileLoading || !file || !preview || selectedImportSheets.length === 0}
                sx={{ fontWeight: 700, "&.Mui-disabled": { color: "#b0bec5", backgroundColor: "#424242" } }}
                onClick={() => runImport("import")}>Import</Button>}
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default NetWorthTracker;
