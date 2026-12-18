import { useEffect, useMemo, useState } from "react";
import api from "./api";
import {
    Dialog as Dialog,
    DialogTitle as DialogTitle,
    DialogContent as DialogContent,
    DialogActions as DialogActions,
    Button as Button,
    Box,
    Typography as Typography,
    FormControl,
    InputLabel,
    MenuItem,
    Card,
    CardContent,
    Tooltip,
    IconButton,
    Slider,
    Select,
    Checkbox,
    FormControlLabel,
    FormGroup
} from "@mui/material";

import {
    Upload as UploadIcon,
    Download as DownloadIcon,
    RestartAlt as RestartAltIcon
} from "@mui/icons-material";

import { DataGrid } from "@mui/x-data-grid";
import TextField from "@mui/material/TextField";

const filterStyle = {
    width: 250,
    "& .MuiInputLabel-root": {
        color: "white"
    },
    "& .MuiOutlinedInput-root": {
        color: "white"
    },
    "& .MuiOutlinedInput-notchedOutline": {
        borderColor: "white"
    },
    "& .MuiSvgIcon-root": {
        color: "white"
    }
};
const IMPORT_ACCOUNTS = [
    "ChaseCheck",
    "ChaseSavings",
    "ChaseCredit",
    "ChaseSapphire",
    "ChaseCot",
    "HSA"
];

function App() {
    const today = new Date();
    const [selectedMonth, setSelectedMonth] =
        useState(today.getMonth() + 1);
    const [selectedYear, setSelectedYear] =
        useState(today.getFullYear());
    const [searchText, setSearchText] =
        useState("");
    const [transactions, setTransactions] =
        useState([]);
    const [accountFilter, setAccountFilter] =
        useState("");
    const [selectedRow, setSelectedRow] =
        useState(null);
    const [editOpen, setEditOpen] =
        useState(false);
    const [categoryFilter, setCategoryFilter] =
        useState("");
    const [categoryList, setCategoryList] =
        useState([]);
    const totalMonthlyBudget = categoryList.reduce(
        (total, category) =>
            total + Number(category.budget || 0),
        0
    );
    const totalYearlyBudget = totalMonthlyBudget * 12;
    const [dashboard, setDashboard] =
        useState(null);
    const [budgetReport, setBudgetReport] =
        useState([]);
    const [showBudgetReport, setShowBudgetReport] =
        useState(false);
    const [duplicateCount, setDuplicateCount] =
        useState(1);
    const [categoryManagerOpen,
        setCategoryManagerOpen] =
        useState(false);
    const [selectedCategory,
        setSelectedCategory] =
        useState(null);
    const [categoryKeywords,
        setCategoryKeywords] =
        useState([]);
    const [selectedKeyword,
        setSelectedKeyword] =
        useState(null);
    const [newKeyword,
        setNewKeyword] =
        useState("");
    const [transactionCount,
        setTransactionCount] =
        useState(0);
    const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December"
    ];
    const [budgetDetailOpen, setBudgetDetailOpen] =
        useState(false);
    const [budgetDetailCategory, setBudgetDetailCategory] =
        useState("");
    const [showAnnualProgress, setShowAnnualProgress] =
        useState(false);
    const [importDialogOpen, setImportDialogOpen] =
        useState(false);
    const [selectedImportAccounts, setSelectedImportAccounts] =
        useState([...IMPORT_ACCOUNTS]);
    const availableYears = [
        ...new Set(
            transactions
                .map(t =>
                    Number(
                        String(t.transaction_date).slice(0, 4)
                    )
                )
                .filter(year =>
                    Number.isInteger(year) &&
                    year >= 1900 &&
                    year <= 2100
                )
        )
    ].sort((a, b) => a - b);
    const currentYear = new Date().getFullYear();
    const minYear = availableYears.length
        ? Math.min(...availableYears, currentYear)
        : currentYear;
    const maxYear = availableYears.length
        ? Math.max(...availableYears, currentYear)
        : currentYear;
    const sortedTransactionDates = useMemo(() => {
        return [...new Set(
            transactions
                .map(t => t.transaction_date)
                .filter(Boolean)
        )].sort();
    }, [transactions]);

    const [dateRange,
        setDateRange] =
        useState([0, 0]);
    const currencyColumn = (
        field,
        headerName
    ) => ({
        field,
        headerName,
        width: 130,
        renderCell: (params) =>
            Number(
                params.value ?? 0
            ).toLocaleString(
                "en-US",
                {
                    style: "currency",
                    currency: "USD"
                }
            )
    });
    const remainingColumn = (
        field,
        headerName
    ) => ({
        field,
        headerName,
        width: 130,
        renderCell: (params) => (
            <span
                style={{
                    color:
                        params.value < 0
                            ? "#f44336"
                            : "#4caf50",
                    fontWeight: "bold"
                }}
            >
                {
                    Number(
                        params.value ?? 0
                    ).toLocaleString(
                        "en-US",
                        {
                            style: "currency",
                            currency: "USD"
                        }
                    )
                }
            </span>
        )
    });

    const percentColumn = (
        field,
        headerName
    ) => ({
        field,
        headerName,
        width: 120,
        renderCell: (params) => {
            const value =
                Number(
                    params.value ?? 0
                );
            let color = "#4caf50";
            if (value >= 100) {
                color = "#f44336";
            }
            else if (value >= 80) {
                color = "#ff9800";
            }
            return (
                <span
                    style={{
                        color,
                        fontWeight: "bold"
                    }}
                >
                    {value.toFixed(1)}%
                </span>
            );
        }
    });
    const clickableCategoryColumn = {
        field: "category",
        headerName: "Category",
        width: 200,
        renderCell: (params) => (
            <Button
                variant="text"
                size="small"
                onClick={(event) => {
                    event.stopPropagation();
                    openBudgetDetail(
                        params.row.category
                    );
                }}
                sx={{
                    textTransform: "none",
                    justifyContent: "flex-start",
                    fontWeight: "bold",
                    textDecoration: "underline"
                }}
            >
                {params.value}
            </Button>
        )
    };

    const monthlyColumns = [
        clickableCategoryColumn,
        currencyColumn(
            "budget",
            "Budget"
        ),
        currencyColumn(
            "added",
            "Added"
        ),
        currencyColumn(
            "spent",
            "Spent"
        ),
        remainingColumn(
            "remaining",
            "Left"
        ),
        percentColumn(
            "percent_used",
            "% Used"
        )
    ];
    const yearlyColumns = [
        clickableCategoryColumn,
        currencyColumn(
            "yearly_budget",
            "Budget"
        ),
        currencyColumn(
            "yearly_added",
            "Added"
        ),
        currencyColumn(
            "yearly_spent",
            "Spent"
        ),
        remainingColumn(
            "yearly_remaining",
            "Left"
        ),
        percentColumn(
            "yearly_percent",
            "% Used"
        )
    ];

    const annualProgressColumns = [
        {
            field: "month",
            headerName: "Month",
            width: 120
        },
        currencyColumn(
            "monthlyBudget",
            "Monthly Budget"
        ),
        currencyColumn(
            "credits",
            "Credits"
        ),
        currencyColumn(
            "spent",
            "Spent"
        ),
        {
            field: "net",
            headerName: "Net",
            width: 120,
            align: "left",
            headerAlign: "left",
            renderCell: (params) => {
                const amount = Number(params.value ?? 0);
                const color =
                    amount > 0
                        ? "#2e7d32"
                        : amount < 0
                            ? "#d32f2f"
                            : "#000000";
                return (
                    <span
                        style={{
                            color,
                            fontWeight: "bold"
                        }}
                    >
                        {amount.toLocaleString(
                            "en-US",
                            {
                                style: "currency",
                                currency: "USD",
                                signDisplay: "exceptZero"
                            }
                        )}
                    </span>
                );
            }
        },


        currencyColumn(
            "runningBudget",
            "Running Budget"
        ),
        currencyColumn(
            "runningNetSpent",
            "Running Spent"
        ),
        {
            field: "remaining",
            headerName: "Remaining",
            width: 150,
            align: "right",
            headerAlign: "right",
            renderCell: (params) => {
                const amount =
                    Number(params.value ?? 0);
                return (
                    <span
                        style={{
                            color:
                                amount >= 0
                                    ? "#2e7d32"
                                    : "#d32f2f",

                            fontWeight: "bold"
                        }}
                    >
                        {amount.toLocaleString(
                            "en-US",
                            {
                                style: "currency",
                                currency: "USD"
                            }
                        )}
                    </span>
                );
            }
        }
    ];

    const [budgetView,
        setBudgetView] =
        useState("monthly");
    const budgetColumns =
        budgetView === "monthly"
        ? monthlyColumns
        : yearlyColumns;

    const [importStartDate, setImportStartDate] =
        useState(() => {
            const date = new Date();
            date.setDate(date.getDate() - 7);
            return date
                .toISOString()
                .split("T")[0];
        });
    const annualProgressRows = (() => {
        // Total monthly budget across all categories
        const monthlyBudget = categoryList.reduce(
            (total, category) =>
                total + Number(category.budget ?? 0),
            0
        );
        let runningBudget = 0;
        let runningNetSpent = 0;
        const rows = [];
        const months = [
            "January",
            "February",
            "March",
            "April",
            "May",
            "June",
            "July",
            "August",
            "September",
            "October",
            "November",
            "December"
        ];
        for (let month = 1; month <= 12; month++) {
            const monthlyTransactions = transactions.filter(t => {
                const transactionDate =
                    String(t.transaction_date ?? "");
                const transactionYear =
                    Number(transactionDate.slice(0, 4));
                const transactionMonth =
                    Number(transactionDate.slice(5, 7));
                return (
                    transactionYear === Number(selectedYear) &&
                    transactionMonth === month
                );
            });
            // Expenses are stored as negative amounts
            const spent = monthlyTransactions.reduce(
                (total, t) => {
                    const amount = Number(t.amount ?? 0);
                    const hasValidCategory = categoryList.some(
                        category =>
                            category.name === t.category
                    );
                    if (amount < 0 && hasValidCategory) {
                        return total + Math.abs(amount);
                    }
                    return total;
                },
                0
            );
            // Credits are stored as positive amounts
            const credits = monthlyTransactions.reduce(
                (total, t) => {
                    const amount = Number(t.amount ?? 0);
                    const hasValidCategory = categoryList.some(
                        category =>
                            category.name === t.category
                    );
                    if (amount > 0 && hasValidCategory) {
                        return total + amount;
                    }
                    return total;
                },
                0
            );

            const net = monthlyBudget + credits - spent;
            runningBudget += monthlyBudget;
            runningNetSpent += spent - credits;
            const remaining =
                runningBudget - runningNetSpent;
            rows.push({
                id: month,
                month: months[month - 1],
                monthlyBudget,
                spent,
                credits,
                net,
                runningBudget,
                runningNetSpent,
                remaining
            });
        }
        return rows;
    })();


    useEffect(() => {
        loadTransactions();
        loadDashboard();
        loadCategories();
        loadBudgetReport();
    }, [selectedMonth, selectedYear]);
    useEffect(() => {
        if (sortedTransactionDates.length === 0) {
            setDateRange(null);
            return;
        }
        setDateRange([
            0,
            sortedTransactionDates.length - 1
        ]);
    }, [sortedTransactionDates]);

    async function refreshAllData() {
        await loadCategories();
        await loadTransactions();
        await loadDashboard();
        await loadBudgetReport();
    }


    async function saveTransaction() {
        const transactionToSave = {
            ...selectedRow,
            amount: Number(selectedRow.amount)
        };
        if (isNaN(transactionToSave.amount)) {
            alert("Please enter a valid amount.");
            return;
        }
        try {
            if (transactionToSave.id) {
                await api.put(
                    `/transactions/${transactionToSave.id}`,
                    transactionToSave
                );
            }
            else {
                await api.post(
                    "/transactions/",
                    transactionToSave
                );
            }
            await refreshAllData();
            setEditOpen(false);
        }
        catch (error) {
            console.error(
                "Failed to save transaction:",
                error
            );
            alert("Failed to save transaction.");
        }
    }
    async function loadDashboard() {
        const response =
            await api.get("/dashboard", {
                params: {
                year: selectedYear,
                month: selectedMonth
                }
            });
        setDashboard(
            response.data
        );
    }
    async function loadTransactions() {
        try {
            const response =
                await api.get(
                    "/transactions/"
                );
            setTransactions(
                response.data
            );
        }
        catch (error) {
            console.error(error);
        }
    }
    async function loadCategories() {
        const response =
            await api.get(
                "/categories"
            );
        const sorted =
            [...response.data]
                .sort(
                    (a, b) =>
                        a.name.localeCompare(
                            b.name
                        )
                );
        setCategoryList(
            sorted
        );
        return sorted;
    }
    async function loadKeywords(
        categoryId
    ) {
        try {
            const response =
                await api.get(
                    `/categories/${categoryId}/keywords`
                );
            setCategoryKeywords(
                response.data
            );
        }
        catch (error) {
            console.error(error);
            setCategoryKeywords([]);
        }
    }
    async function addKeyword() {
        const keywordExists =
            categoryKeywords.some(
                k =>
                    k.keyword
                        .trim()
                        .toUpperCase()
                    ===
                    newKeyword
                        .trim()
                        .toUpperCase()
            );
        if (keywordExists) {
            alert("That keyword already exists for this category.");
            return;
        }
        if (
            !selectedCategory ||
            !newKeyword.trim()
        ) {
            return;
        }
        try {
            await api.post(
                `/categories/${selectedCategory.id}/keywords`,
                {
                    keyword:
                        newKeyword.trim()
                }
            );
            setNewKeyword("");
            await loadKeywords(selectedCategory.id);
        }
        catch (error) {
            if (
                error.response?.data?.detail
            ) {
                alert(
                    error.response.data.detail
                );
            }
            else {
                alert("Failed to add keyword.");
            }
        }
    }
    async function deleteKeyword() {
        if (!selectedKeyword) {
            alert("Select a keyword first.");
            return;
        }
        try {
            await api.delete(
                `/categories/keywords/${selectedKeyword.id}`
            );
            await loadKeywords(selectedCategory.id);
            setSelectedKeyword(null);
            alert("Keyword deleted.");
        }
        catch (error) {
            console.error(error);
            alert("Failed to delete keyword.");
        }
    }
    async function saveKeyword() {
        if (!selectedKeyword) {
            return;
        }
        try {
            await api.put(
                `/categories/keywords/${selectedKeyword.id}`,
                {
                    keyword:
                        selectedKeyword.keyword
                }
            );
            await loadKeywords(selectedCategory.id);
            alert("Keyword updated.");
        }
        catch (error) {
            console.error(error);
            alert("Failed to update keyword.");
        }
    }
    async function selectCategory(
        category
    ) {
        setSelectedCategory(
            category
        );
        await loadKeywords(
            category.id
        );
    }
    function newCategory() {
        setSelectedCategory({
            id: null,
            name: "",
            budget: 0,
            notes: ""
        });
        setCategoryKeywords([]);
        setSelectedKeyword(null);
        setNewKeyword("");
    }
    async function saveCategory() {
        try {
            if (selectedCategory.id) {
                await api.put(
                    `/categories/${selectedCategory.id}`,
                    {
                        name: selectedCategory.name,
                        budget: selectedCategory.budget,
                        notes: selectedCategory.notes
                    }
                );
            }
            else {
                const response = await api.post(
                    "/categories",
                    {
                        name: selectedCategory.name,
                        budget: selectedCategory.budget,
                        notes: selectedCategory.notes
                    }
                );
                const newCategory =
                    response.data;
                const categories =
                    await loadCategories();
                const created =
                    categories.find(
                        c =>
                            c.id === newCategory.id
                    );
                setSelectedCategory(created);
                setCategoryKeywords([]);
                setSelectedKeyword(null);
                setNewKeyword("");
            }
            await refreshAllData();
            alert("Category saved.");
        }
        catch (error) {
            console.error(error);
    console.log(
        error.response?.data
    );

    alert(
        JSON.stringify(
            error.response?.data
        )
    );
        }
    }
    async function deleteCategory() {
        if (!selectedCategory?.id) {
            alert("Please select a category.");
            return;
        }
        const confirmed = window.confirm(
            `Delete category "${selectedCategory.name}"?\n\n` +
            "All keywords for this category will also be deleted."
        );
        if (!confirmed) {
            return;
        }
        try {
            await api.delete(
                `/categories/${selectedCategory.id}`
            );
            await refreshAllData();
            setSelectedCategory(null);
            setCategoryKeywords([]);
            setSelectedKeyword(null);
            alert("Category deleted.");
        }
        catch (error) {
            console.error(error);
            console.log(
                error.response?.data
            );

            alert(
                JSON.stringify(
                    error.response?.data
                )
            );

        }
    }
    async function reassignCategory() {
        if (!selectedCategory) {return;}
        const confirmed = window.confirm(
            `Are you sure you want to reassign transactions ` +
            `for category "${selectedCategory.name}"?\n\n` +
            `Existing transactions will automatically ` +
            `get categorized using this category's current keywords.`
        );
        if (!confirmed) {
            return;
        }
        try {

            const response = await api.post(
                `/categories/${selectedCategory.id}/reassign`
            );
            await refreshAllData();
            alert(
                `${response.data.assigned} transaction(s) ` +
                `assigned to category ` +
                `"${selectedCategory.name}".`
            );
        }
        catch (error) {
            console.error(error);
            alert("Failed to reassign transactions.");
        }
    }
    async function exportCategories() {
        try {
            const response =
                await api.get(
                    "/categories/export",
                    {
                        responseType: "blob"
                    }
                );
            const url =
                window.URL.createObjectURL(
                    new Blob(
                        [response.data]
                    )
                );
            const link =
                document.createElement("a");
            link.href = url;
            link.download =
                "FinanceTrackerCategories.csv";
            document.body.appendChild(link);
            link.click();
            link.remove();
        }
        catch (error) {
            console.error(error);
            alert(
                "Failed to export categories."
            );
        }
    }
    async function loadTransactionCount(
        categoryId
    ) {
        try {
            const response =
                await api.get(
                    `/categories/${categoryId}/transaction-count`
                );
            setTransactionCount(response.data.count);
        }
        catch (error) {
            console.error(error);
            setTransactionCount(0);
        }
    }

    async function deleteTransaction() {
        if (!selectedRow) {
            return;
        }
        const confirmed = window.confirm(
            `Delete transaction:\n\n${selectedRow.description}`
        );
        if (!confirmed) {
            return;
        }
        try {
            await api.delete(
                `/transactions/${selectedRow.id}`
            );
            setEditOpen(false);
            await refreshAllData();
        }
        catch (error) {
            console.error(error);
            alert(
                "Failed to delete transaction."
            );
        }
    }
    async function importTransactions() {
        try {
            const response =
                await api.post(
                    "/imports/fidelity",
                    null,
                    {
                        params: {
                            import_start_date:
                                importStartDate
                        }
                    }
                );
            alert(
                `Import Complete\n\n` +
                `Inserted: ${response.data.inserted}\n` +
                `Duplicates: ${response.data.duplicates}`
            );
            await refreshAllData();
            refreshAllData();
        }
        catch (error) {
            console.error(error);
            alert(
                "Import failed."
            );
        }
    }
    async function importSelectedTransactions() {
        if (selectedImportAccounts.length === 0) {
            alert("Please select at least one account.");
            return;
        }
        try {
            const response = await api.post(
                "/imports/fidelity",
                {
                    import_start_date: importStartDate,
                    accounts: selectedImportAccounts
                }
            );
            setImportDialogOpen(false);
            await refreshAllData();
            resetFilters();
            alert(
                `Import Complete\n\n` +
                `Accounts Selected: ${selectedImportAccounts.length}\n` +
                `Inserted: ${response.data.inserted}\n` +
                `Duplicates: ${response.data.duplicates}`
            );
        }
        catch (error) {
            console.error(error);
            alert(
                error.response?.data?.detail ||
                "Transaction import failed."
            );
        }
    }
    async function clearTransactions() {

        const confirmed =
            window.confirm(
                "Delete ALL transactions?\n\n" +
                "The transaction table will be completely emptied.\n\n" +
                "This cannot be undone."
            );
        if (!confirmed) {
            return;
        }
        try {
            const response =
                await api.delete("/transactions/");
            alert(`Deleted ${response.data.deleted_records} transactions.`);
            await refreshAllData();
        }
        catch (error) {
            console.error(error);
            alert("Failed to clear transactions.");
        }
    }
    async function handleCsvImport(
        event
    ) {

        const file =
            event.target.files[0];

        if (!file) {
            return;
        }
        const formData =
            new FormData();

        formData.append(
            "file",
            file
        );
        try {
            const response =
                await api.post(
                    "/transactions/import-csv",
                    formData,
                    {
                        headers: {
                            "Content-Type":
                                "multipart/form-data"
                        }
                    }
                );
            alert(
                `Import Complete\n\n` +
                `Inserted: ${response.data.inserted}\n` +
                `Duplicates: ${response.data.duplicates}`
            );
            await refreshAllData();
            resetFilters();
        }
        catch (error) {
            console.error(error);
            alert(
                "CSV import failed."
            );
        }
    }
    function openBudgetDetail(categoryName) {
        setBudgetDetailCategory(categoryName);
        setBudgetDetailOpen(true);
    }
    function closeBudgetDetail() {
        setBudgetDetailOpen(false);
    }
    const accounts = useMemo(() => {
        return [
            ...new Set(
                transactions.map(
                    t => t.account_name
                )
            )
        ].sort();

    }, [transactions]);

    async function confirmImport() {
        const confirmed =
            window.confirm(
                "Import transactions from Fidelity.xlsx?\n\n" +
                "Any new transactions will be added to the database."
            );
        if (!confirmed) {
            return;
        }
        await importTransactions();
    }

    async function loadBudgetReport() {
        const response =
            await api.get(
                "/budget-report",
                {
                    params: {
                        year: selectedYear,
                        month: selectedMonth
                    }
                }
            );
        console.log(
            "Budget report:",
            response.data
        );

        setBudgetReport(
            Array.isArray(response.data)
                ? response.data
                : []
        );


    }
    async function duplicateTransaction() {
        if (!selectedRow) {
            return;
        }
        try {
            const response =
                await api.post(
                    `/transactions/${selectedRow.id}/duplicate`,
                    null,
                    {
                        params: {
                            count:
                                duplicateCount
                        }
                    }
                );
            alert(
                `Successfully created ${
                    response.data.duplicated
                } duplicate transaction(s).`
            );
            setEditOpen(false);
            await refreshAllData();
        }
        catch (error) {
            console.error(error);
            alert(
                "Duplicate failed."
            );
        }
    }
    async function exportTransactions() {
        const exportDate =
            new Date()
                .toISOString()
                .split("T")[0];
        const filename =
            `Financial Transaction List - ${exportDate}.csv`;
        const headers = [
            "ID",
            "Transaction Date",
            "Imported Date",
            "Account",
            "Description",
            "Amount",
            "Category",
            "Notes"
        ];
        const rows =
            filteredTransactions.map(
                transaction => [
                    transaction.id,
                    transaction.transaction_date,
                    transaction.imported_date,
                    transaction.account_name,
                    `"${transaction.description ?? ""}"`,
                    transaction.amount,
                    `"${transaction.category ?? ""}"`,
                    `"${transaction.notes ?? ""}"`
                ]
            );
        const csvContent = [
            headers.join(","),
            ...rows.map(
                row => row.join(",")
            )
        ].join("\n");
        const blob = new Blob(
            [csvContent],
            {
                type:
                    "text/csv;charset=utf-8;"
            }
        );
        const url =
            window.URL.createObjectURL(
                blob
            );
        const link =
            document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(
            link
        );
        link.click();
        document.body.removeChild(
            link
        );
        window.URL.revokeObjectURL(
            url
        );
    }
    function newTransaction() {
        setSelectedRow({
            account_name: "",
            transaction_date: new Date()
                .toISOString()
                .split("T")[0],
            description: "",
            amount: 0,
            category: "",
            notes: ""
        });
        setEditOpen(true);
    }
    function resetFilters() {
        setAccountFilter("");
        setCategoryFilter("");
        setSearchText("");
        if (sortedTransactionDates.length > 0) {
            setDateRange([
                0,
                Math.max(0, sortedTransactionDates.length - 1)
            ]);
        }
    }
    function openImportDialog() {
        // Default to all six accounts
        setSelectedImportAccounts([...IMPORT_ACCOUNTS]);
        setImportDialogOpen(true);
    }
    function toggleImportAccount(account) {
        setSelectedImportAccounts(previous => {
            if (previous.includes(account)) {
                return previous.filter(
                    item => item !== account
                );
            }
            return [...previous, account];
        });
    }
    function selectAllImportAccounts() {
        setSelectedImportAccounts([...IMPORT_ACCOUNTS]);
    }
    function clearAllImportAccounts() {
        setSelectedImportAccounts([]);
    }
    const budgetDetailTransactions = transactions
        .filter(t => {
            // Match selected category
            const categoryMatch =
                t.category === budgetDetailCategory;
            // Get transaction year and month
            const transactionDate =
                String(t.transaction_date ?? "");
            const transactionYear =
                Number(transactionDate.slice(0, 4));
            const transactionMonth =
                Number(transactionDate.slice(5, 7));
            // Match selected year
            const yearMatch =
                transactionYear === Number(selectedYear);
            // Match selected month
            const monthMatch =
                transactionMonth === Number(selectedMonth);
            // Yearly report ignores month
            if (budgetView === "yearly") {
                return categoryMatch && yearMatch;
            }
            // Monthly report uses month and year
            return (
                categoryMatch &&
                yearMatch &&
                monthMatch
            );
        })
        .sort((a, b) =>
            String(b.transaction_date ?? "").localeCompare(
                String(a.transaction_date ?? "")
            )
        );
    const budgetDetailTotal = budgetDetailTransactions.reduce(
        (total, transaction) =>
            total + Number(transaction.amount ?? 0),
        0
    );
    const categories =
        categoryList.map(
            c => c.name
        );

    const filteredTransactions =
    transactions.filter(t => {
        const accountMatch =
            !accountFilter ||
            t.account_name === accountFilter;
        const categoryMatch =
            !categoryFilter ||
            t.category === categoryFilter;
        const searchMatch =
            !searchText ||
            t.description
                ?.toLowerCase()
                .includes(
                    searchText.toLowerCase()
                );
        const startDate =
            sortedTransactionDates[
                (dateRange ?? [0, 0])[0]
            ];
        const endDate =
            sortedTransactionDates[
                (dateRange ?? [0, 0])[1]
            ];
        const dateMatch =
            !dateRange ||
            sortedTransactionDates.length === 0 ||
            (
                t.transaction_date >= startDate &&
                t.transaction_date <= endDate
            );
        return (
            accountMatch &&
            categoryMatch &&
            searchMatch &&
            dateMatch
        );
    });

    const totalFilteredAmount =
        filteredTransactions.reduce(
            (total, transaction) =>
                total + (
                    Number(
                        transaction.amount
                    ) || 0
                ),
            0
        );

    const columns = [
        {
            field: "id",
            headerName: "ID",
            width: 60
        },
        {
            field: "transaction_date",
            headerName: "Date",
            width: 125
        },
        {
            field: "imported_date",
            headerName: "Imported",
            width: 125
        },
        {
            field: "account_name",
            headerName: "Account",
            width: 150
        },
        {
            field: "description",
            headerName: "Description",
            width: 400
        },
        {
            field: "amount",
            headerName: "Amount",
            width: 110,
            type: "number",
            renderCell: (params) => (
                <span
                    style={{
                        color:
                            params.value > 0
                                ? "#4caf50"
                                : "#f44336",
                        fontWeight: "bold"
                    }}
                >
                    {Number(params.value).toLocaleString(
                        "en-US",
                        {
                            style: "currency",
                            currency: "USD"
                        }
                    )}
                </span>
            )
        },
        {
            field: "category",
            headerName: "Category",
            width: 150
        },
        {
            field: "notes",
            headerName: "Notes",
            width: 300
        }
    ];

    const categoriesOverBudget =
        budgetReport.filter(item => item.remaining < 0).length;
    const categoriesUnderBudget =
        budgetReport.filter(item => item.remaining >= 0).length;
    const totalBudget =
        budgetReport.reduce(
            (sum, item) =>
                sum + (item.budget || 0),
            0
        );
    const totalSpent =
        budgetReport.reduce(
            (sum, item) =>
                sum + (item.spent || 0),
            0
        );
    const totalRemaining =
        totalBudget - totalSpent;

    return (
        <Box sx={{ p: 2 }}>
            <Typography variant="h4">
                Finance Tracker
            </Typography>
            <Typography
                variant="caption"
                sx={{
                    color: "gray",
                    display: "block",
                    mb: 2
                }}
            >
                Version 1.3
            </Typography>
            <Tooltip
                title="Transactions will not be imported prior to this date"
            >
                <TextField
                    type="date"
                    label="Import Start Date"
                    InputLabelProps={{
                        shrink: true
                    }}
                    value={importStartDate}
                    onChange={(e) =>
                        setImportStartDate(e.target.value)
                    }
                    sx={{
                        width: 160,
                        ml: 2,
                        "& .MuiInputLabel-root": {
                            color: "white"
                        },
                        "& .MuiInputBase-input": {
                            color: "white"
                        },
                        "& .MuiOutlinedInput-notchedOutline": {
                            borderColor: "white"
                        }
                    }}
                />
            </Tooltip>
            <Button
                variant="contained"
                color="primary"
                onClick={openImportDialog}
                >
                Import
            </Button>
            <Button
                variant="contained"
                color="secondary"
                onClick={() => {
                    setCategoryManagerOpen(true);
                }}
            >
                Manage Categories
            </Button>

            <Button
                variant="contained"
                color="success"
                onClick={newTransaction}
                >
                Add Transaction
            </Button>
            <Button
                variant="contained"
                color="error"
                onClick={clearTransactions}
            >
                Clear Transactions
            </Button>


            <Tooltip
                title={
                    `Download ${
                        filteredTransactions.length
                    } transactions as CSV`
                }>
                <IconButton
                    color="primary"
                    onClick={exportTransactions}
                >
                    <DownloadIcon />
                </IconButton>
            </Tooltip>
            <Tooltip
                title="Import transactions from CSV"
            >
                <IconButton
                    color="primary"
                    component="label"
                    htmlFor="transaction-import"
                >
                    <UploadIcon />
                </IconButton>
            </Tooltip>

            <input
                type="file"
                accept=".csv"
                id="transaction-import"
                style={{ display: "none" }}
                onChange={handleCsvImport}
            />


<Box
    sx={{
        display: "flex",
        alignItems: "center",
        gap: 5,
        width: "100%",
        mb: 3,
        flexWrap: "wrap"
    }}
>
    {/* MONTH SLIDER */}
    <Box
        sx={{
            width: 200,
            px: 2
        }}
    >
        <Typography
            variant="subtitle2"
            sx={{
                fontWeight: "bold",
                mb: 1
            }}
        >
            Month: {monthNames[Number(selectedMonth) - 1]}
        </Typography>
        <Slider
            value={Number(selectedMonth)}
            onChange={(_, value) =>
                setSelectedMonth(String(value))
            }
            min={1}
            max={12}
            step={1}
            marks={[
                { value: 1, label: "Jan" },
                { value: 3, label: "Mar" },
                { value: 6, label: "Jun" },
                { value: 9, label: "Sep" },
                { value: 12, label: "Dec" }
            ]}
            valueLabelDisplay="auto"
            valueLabelFormat={(value) =>
                monthNames[value - 1]
            }
            aria-label="Select month"
        />
    </Box>
    {/* YEAR SLIDER */}
    <Box
        sx={{
            width: 200,
            px: 2
        }}
    >
        <Typography
            variant="subtitle2"
            sx={{
                fontWeight: "bold",
                mb: 1
            }}
        >
            Year: {selectedYear}
        </Typography>
        <Slider
            value={Math.min(
                maxYear,
                Math.max(minYear, Number(selectedYear) || currentYear)
            )}
            onChange={(_, value) =>
                setSelectedYear(String(value))
            }
            min={minYear}
            max={Math.max(minYear + 1, maxYear)}
            step={1}
            marks={[
                { value: minYear, label: String(minYear) },
                {
                    value: Math.max(minYear + 1, maxYear),
                    label: String(Math.max(minYear + 1, maxYear))
                }
            ].filter((mark, index, array) =>
                array.findIndex(m => m.value === mark.value) === index
            )}
            valueLabelDisplay="auto"
            valueLabelFormat={(value) => String(value)}
            aria-label="Select year"
        />
    </Box>
</Box>



            {
                dashboard && (
                    <Box
                        sx={{
                            display: "flex",
                            gap: 2,
                            mb: 3
                        }}
                    >
                        <Card sx={{ minWidth: 220 }}>
                            <CardContent>
                                <Typography>
                                    Income
                                </Typography>
                                <Typography
                                    variant="h5"
                                >
                                    $
                                    {(dashboard?.income ?? 0)
                                        .toLocaleString()}
                                </Typography>
                            </CardContent>
                        </Card>
                        <Card sx={{ minWidth: 220 }}>
                            <CardContent>
                                <Typography>
                                    Expenses
                                </Typography>
                                <Typography
                                    variant="h5"
                                >
                                    $
                                    {(dashboard?.expenses ?? 0)
                                        .toLocaleString()}
                                </Typography>

                            </CardContent>

                        </Card>
                        <Card sx={{ minWidth: 220 }}>
                            <CardContent>
                                <Typography>
                                    Net
                                </Typography>

                                <Typography
                                    variant="h5"
                                >
                                    $
                                    {(dashboard?.net ?? 0)
                                        .toLocaleString()}
                                </Typography>

                            </CardContent>
                        </Card>
                        <Card sx={{ minWidth: 220 }}>
                            <CardContent>
                                <Typography>
                                    Transactions
                                </Typography>
                                <Typography
                                    variant="h5"
                                >
                                    {
                                        dashboard.transaction_count
                                    }
                                </Typography>
                            </CardContent>
                        </Card>
                    </Box>


                )
            }

            <Card
                sx={{
                    mb: 2,
                    backgroundColor: "#2d3748",
                    color: "white"
                }}
            >
                <CardContent>
                    <Typography variant="h6">
                        Budget Status
                    </Typography>
                    <Typography>
                        Under Budget:
                        {" "}
                        <strong>
                            {categoriesUnderBudget}
                        </strong>
                    </Typography>
                    <Typography>
                        Over Budget:
                        {" "}
                        <strong>
                            {categoriesOverBudget}
                            </strong>
                    </Typography>
                    <Typography>
                        Remaining:
                        {" "}
                        <strong
                            style={{
                                color:
                                    totalRemaining < 0
                                        ? "#f44336"
                                        : "#4caf50"
                            }}
                        >
                            {
                                (totalRemaining ?? 0)
                                    .toLocaleString(
                                        "en-US",
                                        {
                                            style: "currency",
                                            currency: "USD"
                                        }
                                    )
                            }
                        </strong>
                    </Typography>
                </CardContent>
            </Card>







            <Box
                sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 2,
                    flexWrap: "wrap",
                    mb: 2
                }}
            >
                {/* BUDGET VIEW SELECTOR */}

                <FormControl
                    variant="outlined"
                    sx={{
                        width: 200,
                        m: 0
                    }}
                >
                    <InputLabel
                        id="budget-view-label"
                        sx={{
                            color: "#ffffff",
                            "&.Mui-focused": {
                                color: "#90caf9"
                            }
                        }}
                    >
                        Budget View
                    </InputLabel>
                    <Select
                        labelId="budget-view-label"
                        value={budgetView}
                        label="Budget View"
                        onChange={(e) =>
                            setBudgetView(e.target.value)
                        }
                        sx={{
                            height: 56,
                            color: "#ffffff",
                            "& .MuiSelect-icon": {
                                color: "#ffffff"
                            },
                            "& .MuiOutlinedInput-notchedOutline": {
                                borderColor: "#aaaaaa"
                            },
                            "&:hover .MuiOutlinedInput-notchedOutline": {
                                borderColor: "#ffffff"
                            },
                            "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                                borderColor: "#90caf9"
                            }
                        }}
                    >
                        <MenuItem value="monthly">
                            Monthly
                        </MenuItem>
                        <MenuItem value="yearly">
                            Yearly
                        </MenuItem>
                    </Select>
                </FormControl>
                {/* BUDGET REPORT DETAILS BUTTON */}

                <Button
                    variant="contained"
                    color="info"
                    sx={{
                        height: 56,
                        px: 3
                    }}
                    onClick={() =>
                        setShowBudgetReport(!showBudgetReport)
                    }
                >
                    {showBudgetReport
                        ? "Hide Budget Report Details"
                        : "Show Budget Report Details"
                    }
                </Button>

                {/* ANNUAL BUDGET PROGRESS BUTTON */}

                <Button
                    variant="contained"
                    color="secondary"
                    sx={{
                        height: 56,
                        px: 3
                    }}
                    onClick={() =>
                        setShowAnnualProgress(prev => !prev)
                    }
                >
                    {showAnnualProgress
                        ? "Hide Annual Budget Progress"
                        : "Show Annual Budget Progress"
                    }
                </Button>

            </Box>


            {
                showBudgetReport &&
                budgetReport.length > 0 && (

                <Box sx={{ mt: 3, width: "100%" }}>
                    <Typography
                        variant="h5"
                        sx={{ mb: 2 }}
                    >
                        Budget Report
                    </Typography>

                    <Box
                        sx={{ mt: 3,
                            height: 600,
                            width: "100%"
                        }}>

                        <DataGrid
                            rows={
                                budgetReport.map(
                                    (r,index) => ({
                                        id: index,
                                        ...r
                                    })
                                )
                            }
                            columns={budgetColumns}

                            hideFooter

                            getRowClassName={(params) =>
                                params.indexRelativeToCurrentPage % 2 === 0
                                    ? "even-row"
                                    : "odd-row"
                            }
                            sx={{
                                backgroundColor: "#ffffff",

                                "& .MuiDataGrid-columnHeaders": {
                                    backgroundColor: "#f5f5f5",
                                    borderBottom: "2px solid #d0d0d0"
                                },

                                "& .MuiDataGrid-columnHeaderTitle": {
                                    color: "#222",
                                    fontWeight: "bold"
                                },

                                "& .MuiDataGrid-cell": {
                                    color: "#222"
                                },

                                "& .even-row": {
                                    backgroundColor: "#ffffff"
                                },

                                "& .odd-row": {
                                    backgroundColor: "#f8f9fa"
                                },

                                "& .MuiDataGrid-row:hover": {
                                    backgroundColor:
                                        "#e8f0fe !important"
                                }
                            }}

                        />
                    </Box>
                </Box>
                )
            }



            <Box
                sx={{
                    display: "flex",
                    gap: 2,
                    mb: 2
                }}
            >
                <FormControl
                    sx={filterStyle}>
                    <InputLabel>
                        Account
                    </InputLabel>
                    <Select
                        value={
                            accountFilter
                        }
                        label="Account"
                        onChange={(e) =>
                            setAccountFilter(
                                e.target.value
                            )
                        }
                    >
                        <MenuItem value="">
                            All Accounts
                        </MenuItem>
                        {
                            accounts.map(
                                account => (
                                    <MenuItem
                                        key={
                                            account
                                        }

                                        value={
                                            account
                                        }
                                    >
                                        {account}
                                    </MenuItem>
                                )
                            )
                        }
                    </Select>

                </FormControl>
                <FormControl sx={filterStyle}>
                    <InputLabel>
                        Category
                    </InputLabel>
                    <Select
                        value={categoryFilter}
                        label="Category"
                        onChange={(e) =>
                            setCategoryFilter(e.target.value)
                        }
                    >
                        <MenuItem value="">
                            All Categories
                        </MenuItem>
                        {
                            categories.map(
                                category => (
                                    <MenuItem
                                        key={category}
                                        value={category}
                                    >
                                        {category}
                                    </MenuItem>
                                )
                            )
                        }
                    </Select>
                </FormControl>
                <TextField
                    label="Search Description"
                    value={searchText}
                    onChange={(e) =>
                        setSearchText(e.target.value)
                    }
                    sx={{
                        width: 200,
                        mb: 2,
                        "& .MuiInputLabel-root": {
                            color: "white"
                        },
                        "& .MuiInputBase-input": {
                            color: "white"
                        },
                        "& .MuiOutlinedInput-notchedOutline": {
                            borderColor: "white"
                        }
                    }}
                />
                <Box
                    sx={{
                        width: 220,
                        ml: 2
                    }}
                >
                    <Typography>
                        Date Range
                    </Typography>
                    <Typography
                        variant="body2"
                    >
                        {
                            sortedTransactionDates[
                                (dateRange ?? [0, 0])[0]
                            ]
                        }
                        {" - "}
                        {
                            sortedTransactionDates[
                                (dateRange ?? [0, 0])[1]
                            ]
                        }
                    </Typography>
                    <Slider
                        value={dateRange ?? [0, 0]}
                        onChange={(_, value) =>
                            setDateRange(value)
                        }
                        min={0}
                        max={Math.max(
                            sortedTransactionDates.length - 1,
                            1
                        )}
                        step={1}
                        disabled={sortedTransactionDates.length < 2}
                        valueLabelDisplay="off"
                    />


                </Box>
                <Tooltip
                    title="Reset all filters"
                >
                    <IconButton
                        color="primary"
                        onClick={resetFilters}
                    >
                        <RestartAltIcon />
                    </IconButton>
                </Tooltip>


<Dialog
    open={importDialogOpen}
    onClose={() => setImportDialogOpen(false)}
    maxWidth="sm"
    fullWidth
>
    <DialogTitle
        sx={{
            fontWeight: "bold",
            color: "#1976d2"
        }}
    >
        Import Transactions
    </DialogTitle>

    <DialogContent dividers>

        <Typography sx={{ mb: 2 }}>
            Select the accounts you want to import:
        </Typography>

        <FormGroup>

            {IMPORT_ACCOUNTS.map(account => (

                <FormControlLabel
                    key={account}
                    label={account}
                    control={
                        <Checkbox
                            checked={
                                selectedImportAccounts.includes(account)
                            }
                            onChange={() =>
                                toggleImportAccount(account)
                            }
                        />
                    }
                />

            ))}

        </FormGroup>

        <Box
            sx={{
                display: "flex",
                gap: 1,
                mt: 2,
                mb: 3
            }}
        >
            <Button
                variant="outlined"
                onClick={selectAllImportAccounts}
            >
                Select All
            </Button>

            <Button
                variant="outlined"
                onClick={clearAllImportAccounts}
            >
                Clear All
            </Button>
        </Box>

        <TextField
            label="Import Start Date"
            type="date"
            value={importStartDate}
            onChange={(e) =>
                setImportStartDate(e.target.value)
            }
            fullWidth
            slotProps={{
                inputLabel: {
                    shrink: true
                }
            }}
            helperText="Transactions before this date will not be imported."
        />

    </DialogContent>

    <DialogActions>

        <Button
            onClick={() => setImportDialogOpen(false)}
        >
            Cancel
        </Button>

        <Button
            variant="contained"
            color="primary"
            disabled={selectedImportAccounts.length === 0}
            onClick={importSelectedTransactions}
        >
            Import Selected ({selectedImportAccounts.length})
        </Button>

    </DialogActions>

</Dialog>

                <Dialog
                    open={editOpen}
                    onClose={() =>
                        setEditOpen(false)
                    }
                >
                    <DialogTitle>
                        Edit Transaction
                    </DialogTitle>

                    <DialogContent>
                        {selectedRow && (
                            <>
                                <p>
                                    {selectedRow.description}
                                </p>
                            <FormControl fullWidth>
                                <InputLabel>
                                    Category
                                </InputLabel>
                                <Select
                                    value={
                                        selectedRow.category || ""
                                    }
                                    label="Category"
                                    onChange={(e) =>
                                        setSelectedRow({
                                            ...selectedRow,
                                            category:
                                                e.target.value
                                        })
                                    }
                                >
                                    {
                                        categoryList.map(c => (
                                            <MenuItem
                                                key={c.id}
                                                value={c.name}
                                            >
                                                {c.name}
                                            </MenuItem>

                                        ))
                                    }
                                </Select>
                            </FormControl>
                                <TextField
                                    label="Date"
                                    type="date"
                                    fullWidth
                                    margin="normal"
                                    InputLabelProps={{
                                        shrink: true
                                    }}
                                    value={selectedRow.transaction_date}
                                    onChange={(e) =>
                                        setSelectedRow({
                                            ...selectedRow,
                                            transaction_date:
                                                e.target.value
                                        })
                                    }
                                />

                                <TextField
                                    label="Account"
                                    fullWidth
                                    margin="normal"
                                    value={selectedRow.account_name}
                                    onChange={(e) =>
                                        setSelectedRow({
                                            ...selectedRow,
                                            account_name:
                                                e.target.value
                                        })
                                    }
                                />

                                <TextField
                                    label="Description"
                                    fullWidth
                                    margin="normal"
                                    value={selectedRow.description}
                                    onChange={(e) =>
                                        setSelectedRow({
                                            ...selectedRow,
                                            description:
                                                e.target.value
                                        })
                                    }
                                />

                                <TextField
                                    label="Amount"
                                    type="text"
                                    fullWidth
                                    margin="normal"
                                    value={selectedRow.amount}
                                    onChange={(e) =>
                                        setSelectedRow({
                                            ...selectedRow,
                                            amount: e.target.value
                                        })
                                    }
                                />

                                <TextField
                                    label="Notes"
                                    fullWidth
                                    multiline
                                    rows={4}
                                    margin="normal"
                                    value={
                                        selectedRow.notes || ""
                                    }
                                    onChange={(e) =>
                                        setSelectedRow({
                                        ...selectedRow,
                                        notes:
                                            e.target.value
                                        })
                                    }
                                />
                            </>
                        )}
                    </DialogContent>
                    <DialogActions>
                        <Button
                            color="warning"
                            variant="contained"
                            onClick={() =>
                                setSelectedRow({
                                    ...selectedRow,
                                    category: null
                                })
                            }
                        >
                            Clear Category
                        </Button>

                        <Button
                            color="info"
                            variant="contained"
                            onClick={duplicateTransaction}
                        >
                            Duplicate
                        </Button>
                        <Button
                            color="error"
                            variant="contained"
                            onClick={deleteTransaction}
                        >
                            Delete
                        </Button>
                        <Button
                            onClick={() =>
                                setEditOpen(false)
                            }
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="contained"
                            onClick={saveTransaction}
                        >
                            Save
                        </Button>
                        <TextField
                            label="Copies"
                            type="number"
                            size="small"
                            value={duplicateCount}
                            inputProps={{
                                min: 1
                            }}
                            onChange={(e) =>
                                setDuplicateCount(
                                    Number(
                                        e.target.value
                                    )
                                )
                            }
                            sx={{
                                width: 100,
                                mr: 1
                            }}
                        />

                    </DialogActions>

                </Dialog>
                    <Dialog
                        open={categoryManagerOpen}
                        onClose={() =>
                            setCategoryManagerOpen(false)
                        }
                        maxWidth="xl"
                        fullWidth
                    >
                    <DialogTitle
                        sx={{borderBottom: "1px solid #444"}}
                    >
                        <Typography
                            variant="h4"
                            sx={{
                                fontWeight: "bold",
                                color: "black"
                            }}
                        >
                            Manage Categories
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                mt: 1,
                                color: "text.secondary"
                            }}
                        >
                            {categoryList.length} Categories
                            {selectedCategory &&
                                ` • ${categoryKeywords.length} Keywords in ${selectedCategory.name}`
                            }
                        </Typography>
                    </DialogTitle>
                    <DialogContent>
                        <Box
                            sx={{
                                display: "flex",
                                gap: 2,
                                width: "100%",
                                minHeight: 500
                            }}
                        >
                            <Box
                                sx={{width: "60%",
                                    height: 730,
                                }}
                            >
                                <Button
                                    variant="contained"
                                    color="success"
                                    sx={{ mb: 2 }}
                                    onClick={newCategory}
                                >
                                    New Category
                                </Button>
                                <Tooltip
                                    title="Export Categories to CSV"
                                >
                                    <IconButton
                                        color="primary"
                                        onClick={
                                            exportCategories
                                        }
                                    >
                                        <DownloadIcon />
                                    </IconButton>
                                </Tooltip>
                                <DataGrid
                                    rows={categoryList}
                                    columns={[
                                        {
                                            field: "name",
                                            headerName: "Category",
                                            width: 200
                                        },
                                        {
                                            field: "budget",
                                            headerName: "Budget",
                                            width: 100,
                                            valueFormatter: (value) =>
                                                Number(value ?? 0).toLocaleString(
                                                    "en-US",
                                                    {
                                                        style: "currency",
                                                        currency: "USD"
                                                    }
                                                )
                                        },
                                        {
                                            field: "yearlyBudget",
                                            headerName: "Yearly",
                                            width: 100,
                                            type: "number",
                                            valueGetter: (value, row) =>
                                                Number(row.budget ?? 0) * 12,
                                            valueFormatter: (value) =>
                                                Number(value ?? 0).toLocaleString(
                                                    "en-US",
                                                    {
                                                        style: "currency",
                                                        currency: "USD"
                                                    }
                                                )
                                        },
                                        {
                                            field: "notes",
                                            headerName: "Notes",

                                            flex: 2,
                                            renderCell: (params) => {
                                                const note =
                                                    params.value || "";
                                                const preview =
                                                    note.length > 40
                                                        ? `${note.substring(0, 40)}...`
                                                        : note;
                                                return (
                                                    <Tooltip
                                                        title={note}
                                                    >
                                                        <span>
                                                            {preview}
                                                        </span>
                                                    </Tooltip>
                                                );
                                            }
                                        }

                                    ]}
                                    pagination
                                    initialState={{
                                        pagination: {
                                            paginationModel: {
                                                page: 0,
                                                pageSize: 10
                                            }
                                        }
                                    }}
                                    pageSizeOptions={[10, 20, 50, 100]}
                                    getRowClassName={(params) =>
                                    params.indexRelativeToCurrentPage % 2 === 0
                                        ? "even-row"
                                        : "odd-row"
                                    }
                                    sx={{
                                        "& .even-row": {
                                            backgroundColor: "#f5f5f5"
                                        },

                                        "& .odd-row": {
                                            backgroundColor: "#ffffff"
                                        },

                                        "& .MuiDataGrid-row:hover": {
                                            backgroundColor: "#dbeafe !important"
                                        }
                                    }}
                                    onRowClick={async (params) => {
                                        setSelectedCategory(
                                            params.row
                                        );
                                        await loadKeywords(
                                            params.row.id
                                        );
                                        await loadTransactionCount(
                                            params.row.id
                                        );
                                    }}
                                />
                            </Box>
                            {selectedCategory && (
                                <Box
                                    sx={{
                                        flex: 1,
                                        p: 2,
                                        border: "1px solid #444",
                                        overflowY: "auto"
                                    }}
                                >
                                    <Typography
                                        variant="h6"
                                        sx={{ mb: 2 }}
                                    >
                                        Edit Category
                                    </Typography>
                                    <TextField
                                        label="Category Name"
                                        fullWidth
                                        margin="normal"
                                        value={
                                            selectedCategory.name || ""
                                        }
                                        onChange={(e) =>
                                            setSelectedCategory({
                                                ...selectedCategory,
                                                name: e.target.value
                                            })
                                        }
                                    />
                                    <Box
                                        sx={{
                                            display: "flex",
                                            gap: 2,
                                            mt: 1
                                        }}
                                    >
                                        <TextField
                                            label="Monthly Budget"
                                            type="number"
                                            value={
                                                selectedCategory.budget || 0
                                            }
                                            onChange={(e) =>
                                                setSelectedCategory({
                                                    ...selectedCategory,
                                                    budget: Number(
                                                        e.target.value
                                                    )
                                                })
                                            }
                                            sx={{width: 180}}
                                        />
                                        <TextField
                                            label="Transactions"
                                            value={transactionCount}
                                            InputProps={{readOnly: true}}
                                            sx={{width: 150}}
                                        />

                                        <TextField
                                            label="Keywords"
                                            value={categoryKeywords.length}
                                            InputProps={{readOnly: true}}
                                            sx={{width: 120}}
                                        />
                                    </Box>
                                    <TextField
                                        label="Category Notes"
                                        multiline
                                        rows={4}
                                        fullWidth
                                        margin="normal"
                                        value={
                                            selectedCategory.notes || ""
                                        }
                                        onChange={(e) =>
                                            setSelectedCategory({
                                                ...selectedCategory,
                                                notes:
                                                    e.target.value
                                            })
                                        }
                                    />
                                    <Box
                                        sx={{
                                            display: "flex",
                                            gap: 1,
                                            mt: 2
                                        }}
                                    >
                                        <Tooltip
                                            title="Save a Category"
                                        >
                                            <Button
                                                variant="contained"
                                                color="primary"
                                                onClick={saveCategory}
                                            >
                                                Save
                                            </Button>
                                        </Tooltip>
                                        <Tooltip
                                            title="Delete a Category"
                                        >
                                            <Button
                                                variant="contained"
                                                color="error"
                                                onClick={deleteCategory}
                                            >
                                                Delete
                                            </Button>
                                        </Tooltip>
                                        <Tooltip
                                            title="Existing transactions will automatically get categorized using this category's current keywords."
                                        >
                                            <Button
                                                variant="contained"
                                                color="secondary"
                                                onClick={reassignCategory}
                                            >
                                                Reassign
                                            </Button>
                                        </Tooltip>


                                    </Box>
                                    <Typography
                                        variant="h6"
                                        sx={{
                                            mt: 3,
                                            mb: 1
                                        }}
                                    >
                                        Keywords
                                    </Typography>
                                <Box
                                    sx={{height: 350,
                                        mb: 3
                                    }}
                                >
                                    <DataGrid
                                        rows={categoryKeywords}
                                        columns={[
                                            {
                                                field: "keyword",
                                                headerName: "Keyword",
                                                flex: 1
                                            }
                                        ]}
                                        hideFooter
                                        onRowClick={(params) =>
                                            setSelectedKeyword(
                                                params.row
                                            )
                                        }
                                        getRowClassName={(params) =>
                                            params.indexRelativeToCurrentPage % 2 === 0
                                                ? "even-row"
                                                : "odd-row"
                                        }
                                        sx={{
                                            "& .even-row": {
                                                backgroundColor: "#f5f5f5"
                                            },
                                            "& .odd-row": {
                                                backgroundColor: "#ffffff"
                                            },
                                            "& .MuiDataGrid-row:hover": {
                                                backgroundColor: "#dbeafe !important"
                                            },
                                            "& .Mui-selected": {
                                                backgroundColor: "#bbdefb !important"
                                            }
                                        }}
                                    />
                                    {selectedKeyword && (
                                        <Box sx={{ mt: 2 }}>
                                            <Typography
                                                variant="subtitle1"
                                                sx={{ mb: 1 }}
                                            >
                                                Edit Keyword
                                            </Typography>
                                            <TextField
                                                fullWidth
                                                value={selectedKeyword.keyword || ""}
                                                onChange={(e) =>
                                                    setSelectedKeyword({
                                                        ...selectedKeyword,
                                                        keyword: e.target.value
                                                    })
                                                }
                                            />
                                            <Box
                                                sx={{
                                                    display: "flex",
                                                    gap: 1,
                                                    mt: 2,
                                                    mb: 3
                                                }}
                                            >
                                                <Button
                                                    variant="contained"
                                                    onClick={saveKeyword}
                                                >
                                                    Save
                                                </Button>
                                                <Button
                                                    variant="contained"
                                                    color="error"
                                                    onClick={deleteKeyword}
                                                >
                                                    Delete
                                                </Button>
                                            </Box>
                                        </Box>
                                    )}
                                    <Typography
                                        variant="subtitle1"
                                        sx={{
                                            mt: 2,
                                            mb: 1
                                        }}
                                    >
                                        New Keyword
                                    </Typography>
                                    <Box
                                        sx={{
                                            display: "flex",
                                            gap: 1
                                        }}
                                    >
                                        <TextField
                                            fullWidth
                                            value={newKeyword}
                                            onChange={(e) =>
                                                setNewKeyword(
                                                    e.target.value
                                                )
                                            }
                                        />
                                        <Button
                                            variant="contained"
                                            onClick={addKeyword}
                                        >
                                            Add
                                        </Button>
                                    </Box>
                                </Box>



                                </Box>
                            )}
                        </Box>
                    </DialogContent>


                    <DialogActions
                        sx={{
                            borderTop: "1px solid #555",
                            px: 3,
                            py: 2,
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center"
                        }}
                    >
                        <Box
                            sx={{
                                display: "flex",
                                gap: 4,
                                alignItems: "center",
                                flexWrap: "wrap"
                            }}
                        >
                            <Typography
                                variant="subtitle1"
                                sx={{ fontWeight: "bold" }}
                            >
                                Total Monthly Budget:
                                {" "}
                                {totalMonthlyBudget.toLocaleString(
                                    "en-US",
                                    {
                                        style: "currency",
                                        currency: "USD"
                                    }
                                )}
                            </Typography>
                            <Typography
                                variant="subtitle1"
                                sx={{ fontWeight: "bold" }}
                            >
                                Total Yearly Budget:
                                {" "}
                                {totalYearlyBudget.toLocaleString(
                                    "en-US",
                                    {
                                        style: "currency",
                                        currency: "USD"
                                    }
                                )}
                            </Typography>
                        </Box>
                        <Button
                            variant="contained"
                            onClick={() =>
                                setCategoryManagerOpen(false)
                            }
                        >
                            Close
                        </Button>
                    </DialogActions>


                </Dialog>


            </Box>

            <Dialog
                open={budgetDetailOpen}
                onClose={closeBudgetDetail}
                maxWidth="md"
                fullWidth
            >
                <DialogTitle
                    sx={{
                        fontWeight: "bold",
                        backgroundColor: "#1976d2",
                        color: "white"
                    }}
                >
                    Transactions: {budgetDetailCategory}
                </DialogTitle>
                <DialogContent>
                    <Typography
                        variant="subtitle1"
                        sx={{
                            mt: 2,
                            mb: 2,
                            fontWeight: "bold"
                        }}
                    >
                        {budgetView === "monthly"
                            ? `${monthNames[Number(selectedMonth) - 1]} ${selectedYear}`
                            : `Year ${selectedYear}`
                        }
                        {" | "}
                        {budgetDetailTransactions.length} Transactions
                    </Typography>
                    <Box
                        sx={{
                            width: "100%",
                            height: 500
                        }}
                    >
                        <DataGrid
                            getRowClassName={(params) =>
                                params.indexRelativeToCurrentPage % 2 === 0
                                    ? "even-row"
                                    : "odd-row"
                            }
                            sx={{
                                "& .even-row": {backgroundColor: "#f5f5f5"},
                                "& .odd-row": {backgroundColor: "#ffffff"},
                                "& .MuiDataGrid-row:hover": {backgroundColor: "#dbeafe !important"}
                            }}
                            rows={budgetDetailTransactions}
                            columns={[
                                {
                                    field: "transaction_date",
                                    headerName: "Date",
                                    width: 140
                                },
                                {
                                    field: "description",
                                    headerName: "Description",
                                    flex: 1,
                                    minWidth: 350,
                                    maxWidth: 400
                                },

                                {
                                    field: "amount",
                                    headerName: "Amount",
                                    width: 130,
                                    align: "right",
                                    headerAlign: "right",
                                    renderCell: (params) => {
                                        const amount = Number(params.value ?? 0);
                                        const color =
                                            amount > 0
                                                ? "#2e7d32"
                                                : amount < 0
                                                    ? "#d32f2f"
                                                    : "#000000";
                                        return (
                                            <span
                                                style={{
                                                    color: color,
                                                    fontWeight: "bold"
                                                }}
                                            >
                                                {amount.toLocaleString(
                                                    "en-US",
                                                    {
                                                        style: "currency",
                                                        currency: "USD"
                                                    }
                                                )}
                                            </span>
                                        );
                                    }
                                }

                            ]}
                            initialState={{
                                sorting: {
                                    sortModel: [
                                        {
                                            field: "transaction_date",
                                            sort: "desc"
                                        }
                                    ]
                                },
                                pagination: {
                                    paginationModel: {
                                        page: 0,
                                        pageSize: 50
                                    }
                                }
                            }}
                            pageSizeOptions={[10, 20, 50, 100]}
                            disableRowSelectionOnClick
                        />
                    </Box>
                    <Box
                        sx={{
                            display: "flex",
                            justifyContent: "flex-end",
                            alignItems: "center",
                            mt: 2,
                            p: 2,
                            backgroundColor: "#e3f2fd",
                            borderRadius: 1,
                            border: "1px solid #90caf9"
                        }}
                    >
                        <Typography
                            variant="h6"
                            sx={{
                                fontWeight: "bold"
                            }}
                        >
                            Transaction Total:{" "}
                            {budgetDetailTotal.toLocaleString(
                                "en-US",
                                {
                                    style: "currency",
                                    currency: "USD"
                                }
                            )}
                        </Typography>
                    </Box>


                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={closeBudgetDetail}
                        variant="contained"
                    >
                        Close
                    </Button>
                </DialogActions>
            </Dialog>

            {showAnnualProgress && (
                <Box
                    sx={{
                        mt: 3,
                        p: 2,
                        border: "1px solid #ccc",
                        borderRadius: 2
                    }}
                >
                    <Typography
                        variant="h6"
                        sx={{
                            fontWeight: "bold",
                            mb: 2
                        }}
                    >
                        Annual Budget Progress - {selectedYear}
                    </Typography>
                    <Box
                        sx={{
                            width: "100%",
                            height: 760
                        }}
                    >
                        <DataGrid
                            rows={annualProgressRows}
                            columns={annualProgressColumns}
                            hideFooter
                            disableRowSelectionOnClick
                            getRowClassName={(params) =>
                                params.indexRelativeToCurrentPage % 2 === 0
                                    ? "even-row"
                                    : "odd-row"
                            }
                            sx={{
                                "& .even-row": {
                                    backgroundColor: "#f5f5f5"
                                },

                                "& .odd-row": {
                                    backgroundColor: "#ffffff"
                                },

                                "& .MuiDataGrid-row:hover": {
                                    backgroundColor: "#dbeafe"
                                }
                            }}
                        />
                    </Box>
                </Box>
            )}



            <div
                style={{
                    height: 750
                }}
            >
                <DataGrid
                    rows={filteredTransactions}
                    columns={columns}
                    initialState={{
                        sorting: {
                            sortModel: [
                                {
                                    field: "transaction_date",
                                    sort: "desc"
                                }
                            ]
                        }
                    }}

                    onRowClick={(params) => {
                        setSelectedRow(params.row);
                        setEditOpen(true);
                    }}
                    pageSizeOptions={[25,50,100]}
                    getRowClassName={(params) => {
                        if (
                            !params.row.category ||
                            params.row.category.trim() === ""
                        ) {
                            return "missing-category";
                        }
                        return (
                            params.indexRelativeToCurrentPage % 2 === 0
                                ? "even-row"
                                : "odd-row"
                        );
                    }}
                    sx={{
                        backgroundColor: "#ffffff",
                        color: "#222",
                        "& .MuiDataGrid-columnHeaders": {
                            backgroundColor: "#f5f5f5",
                            borderBottom: "2px solid #d0d0d0"
                        },
                        "& .MuiDataGrid-columnHeaderTitle": {
                            color: "#222",
                            fontWeight: "bold"
                        },
                        "& .MuiDataGrid-columnHeader": {
                            color: "#222"
                        },
                        "& .MuiDataGrid-sortIcon": {
                            color: "#222"
                        },
                        "& .MuiDataGrid-menuIcon button": {
                            color: "#222"
                        },
                        "& .MuiDataGrid-cell": {
                            color: "#222"
                        },
                        "& .even-row": {
                            backgroundColor: "#ffffff"
                        },
                        "& .odd-row": {
                            backgroundColor: "#f8f9fa"
                        },
                        "& .missing-category": {
                            backgroundColor: "#fff9c4"
                        },
                        "& .MuiDataGrid-row:hover": {
                            backgroundColor: "#e8f0fe !important"
                        }
                    }}

                />

            </div>

            <Box
                sx={{
                    mt: 1,
                    p: 1,
                    color: "white",
                    backgroundColor: "#1e1e1e",
                    borderTop: "1px solid #444",
                    display: "flex",
                    justifyContent: "space-between"
                }}
            >
                <div>
                    Showing
                    {" "}
                    <strong>
                        {filteredTransactions.length.toLocaleString()}
                    </strong>
                    {" "}
                    transactions
                    {" | "}
                    Total:
                    {" "}
                    <strong>
                        {
                            totalFilteredAmount
                                .toLocaleString(
                                    "en-US",
                                    {
                                        style: "currency",
                                        currency: "USD"
                                    }
                                )
                        }
                    </strong>
                </div>

                <div>
                    Account:
                    {" "}
                    <strong>
                        {accountFilter || "All"}
                    </strong>

                    {" | "}

                    Category:
                    {" "}
                    <strong>
                        {categoryFilter || "All"}
                    </strong>
                </div>
            </Box>
        </Box>
    );
}
export default App;