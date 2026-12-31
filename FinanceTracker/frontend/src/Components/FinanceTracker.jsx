import React, { useEffect, useMemo, useState } from "react";
import api from "../api";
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
    Tab,
    Tabs,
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

// Control colors are scoped to Finance Tracker and adapt to the browser's
// light/dark appearance even when the parent app's MUI palette is not synced.
const controlStyle = {
    "& .MuiInputLabel-root": { color: "var(--ft-muted)" },
    "& .MuiInputLabel-root.Mui-focused": { color: "var(--ft-accent)" },
    "& .MuiInputBase-root": { color: "var(--ft-text)" },
    "& .MuiInputBase-input": { color: "var(--ft-text)" },
    "& .MuiInputBase-input::placeholder": { color: "var(--ft-muted)", opacity: 1 },
    "& .MuiOutlinedInput-notchedOutline": { borderColor: "var(--ft-border)" },
    "& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": {
        borderColor: "var(--ft-text)"
    },
    "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
        borderColor: "var(--ft-accent)"
    },
    "& .MuiSelect-icon": { color: "var(--ft-text)" },
    "& input[type='date']::-webkit-calendar-picker-indicator": {
        filter: "var(--ft-date-icon-filter)"
    }
};
const filterStyle = { width: 250, ...controlStyle };

const IMPORT_ACCOUNTS = [
    "ChaseCheck",
    "ChaseSavings",
    "ChaseCredit",
    "ChaseSapphire",
    "ChaseCot",
    "HSA"
];

// Interactive SVG chart: no extra charting package required.
const PIE_COLORS = [
    "#1688f7", "#192b9d", "#e76d30", "#720080", "#dd3b9f",
    "#7650c6", "#e0b900", "#d64151", "#19787d", "#16aa48",
    "#13c0ec", "#388cf8", "#ff984c", "#b04fc7", "#f064ca",
    "#b29d05", "#ff746d", "#00cdb0", "#3e9a9d", "#8a59dd"
];
const moneyLabel = (value) => Number(value || 0).toLocaleString("en-US", {
    style: "currency", currency: "USD"
});

  // CSV parser handles quoted commas, escaped quotes and multiline notes.
  function parseCategoryCsv(text) {
      const rows = [];
      let row = [], field = "", quoted = false;
      const input = text.replace(/^\uFEFF/, "");
      for (let i = 0; i < input.length; i++) {
          const ch = input[i];
          if (quoted) {
              if (ch === '"' && input[i + 1] === '"') { field += '"'; i++; }
              else if (ch === '"') quoted = false;
              else field += ch;
          } else if (ch === '"' && field === "") quoted = true;
          else if (ch === ',') { row.push(field); field = ""; }
          else if (ch === '\n' || ch === '\r') {
              if (ch === '\r' && input[i + 1] === '\n') i++;
              row.push(field); field = "";
              if (row.some(cell => cell.trim() !== "")) rows.push(row);
              row = [];
          } else field += ch;
      }
      if (quoted) throw new Error("CSV has an unclosed quoted field.");
      row.push(field);
      if (row.some(cell => cell.trim() !== "")) rows.push(row);
      return rows;
  }
function CategorySpendingPie({ rows, selected, onSelect }) {
    const total = rows.reduce((sum, row) => sum + row.spent, 0);
    if (total <= 0) {
        return <Typography sx={{ p: 3 }}>No categorized spending for this period.</Typography>;
    }

    const height = Math.max(850, rows.length * 37 + 120);
    const cx = 520, cy = height / 2, radius = 205;
    let angle = -Math.PI / 2;
    const slices = rows.map((row, index) => {
        const start = angle;
        const sweep = (row.spent / total) * Math.PI * 2;
        angle += sweep;
        const mid = start + sweep / 2;
        const polar = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        const [x1, y1] = polar(radius, start);
        const [x2, y2] = polar(radius, angle);
        const path = sweep >= Math.PI * 2 - 0.000001
            ? `M ${cx-radius} ${cy} A ${radius} ${radius} 0 1 1 ${cx+radius} ${cy} A ${radius} ${radius} 0 1 1 ${cx-radius} ${cy} Z`
            : `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${sweep > Math.PI ? 1 : 0} 1 ${x2} ${y2} Z`;
        return { ...row, index, path, mid, percent: row.spent / total * 100,
            color: PIE_COLORS[index % PIE_COLORS.length] };
    });
    // Distribute labels into four regions: above, below, left and right.
    const labelPositions = new Map();
    const regions = { top: [], bottom: [], left: [], right: [] };
    slices.forEach(slice => {
        const sin = Math.sin(slice.mid);
        const cos = Math.cos(slice.mid);
        const region = sin < -0.78 ? "top" : sin > 0.78 ? "bottom"
            : cos < 0 ? "left" : "right";
        regions[region].push({ slice, sin, cos });
    });
    // Limit horizontal callouts to the available width. Extra top/bottom
    // labels are placed on their nearest side rather than pushed off-screen.
    for (const region of ["top", "bottom"]) {
        const items = regions[region].sort((a, b) => Math.abs(a.cos) - Math.abs(b.cos));
        regions[region] = items.slice(0, 5);
        items.slice(5).forEach(item => {
            regions[item.cos < 0 ? "left" : "right"].push(item);
        });
    }
    const spread = (values, min, max, gap) => {
        const out = values.map(v => Math.max(min, Math.min(max, v)));
        for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + gap);
        if (out.length && out[out.length - 1] > max) {
            out[out.length - 1] = max;
            for (let i = out.length - 2; i >= 0; i--)
                out[i] = Math.min(out[i], out[i + 1] - gap);
        }
        return out;
    };
    for (const region of ["left", "right"]) {
        const side = region === "left" ? -1 : 1;
        const items = regions[region].sort((a, b) => a.sin - b.sin);
        const positions = spread(items.map(item => cy + 330 * item.sin), 55, height - 60, 35);
        items.forEach((item, i) => {
            const x = cx + side * (radius + 95 + 25 * (1 - Math.abs(item.sin)));
            labelPositions.set(item.slice.index, { x, y: positions[i], side, region });
        });
    }
    for (const region of ["top", "bottom"]) {
        const items = regions[region].sort((a, b) => a.cos - b.cos);
        const positions = spread(items.map(item => cx + 360 * item.cos), 160, 880, 165);
        items.forEach((item, i) => {
            const y = region === "top" ? cy - radius - 125 : cy + radius + 105;
            labelPositions.set(item.slice.index, {
                x: positions[i], y, side: 0, region
            });
        });
    }
    return (
        <Box sx={{
            width: "100%", overflowX: "auto",
            color: "#243247",
            "@media (prefers-color-scheme: dark)": { color: "#f2f5fa" },
            "[data-mui-color-scheme='dark'] &": { color: "#f2f5fa" },
            "[data-mui-color-scheme='light'] &": { color: "#243247" }
        }}>
            <svg viewBox={`0 0 1040 ${height}`} role="img"
                aria-label="Category spending pie chart. Select a slice or label to see budget details."
                style={{ display: "block", width: "100%", minWidth: 720, maxHeight: 1100 }}>
                {slices.map(slice => (
                    <path key={slice.category} d={slice.path} fill={slice.color}
                        stroke={selected === slice.category ? "#111827" : "#ffffff"}
                        strokeWidth={selected === slice.category ? 4 : 1}
                        tabIndex={0} role="button"
                        aria-label={`${slice.category}, ${moneyLabel(slice.spent)}, ${slice.percent.toFixed(2)} percent`}
                        style={{ cursor: "pointer", outlineOffset: 2 }}
                        onClick={() => onSelect(slice.category)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault(); onSelect(slice.category);
                        } }}>
                        <title>{`${slice.category}: ${moneyLabel(slice.spent)} (${slice.percent.toFixed(2)}%)`}</title>
                    </path>
                ))}
                {slices.map(slice => {
                    const pos = labelPositions.get(slice.index);
                    const x0 = cx + (radius + 3) * Math.cos(slice.mid);
                    const y0 = cy + (radius + 3) * Math.sin(slice.mid);
                    const x1 = cx + (radius + 22) * Math.cos(slice.mid);
                    const y1 = cy + (radius + 22) * Math.sin(slice.mid);
                    const endX = pos.side === 0 ? pos.x : pos.x + (pos.side < 0 ? 8 : -8);
                    return <g key={`label-${slice.category}`}
                        onClick={() => onSelect(slice.category)} style={{ cursor: "pointer" }}>
                        <polyline points={`${x0},${y0} ${x1},${y1} ${endX},${pos.y}`}
                            fill="none" stroke="#7c8796" strokeWidth="1.2" />
                        <text x={pos.x} y={pos.y - 4}
                            textAnchor={pos.side === 0 ? "middle" : pos.side < 0 ? "end" : "start"}
                            fontSize="13" fontWeight={selected === slice.category ? "800" : "600"}
                            fill="currentColor">
                            <tspan x={pos.x}>{slice.category.length > 24 ? `${slice.category.slice(0, 22)}…` : slice.category}</tspan>
                            <tspan x={pos.x} dy="15">{`${moneyLabel(slice.spent)} (${slice.percent.toFixed(2)}%)`}</tspan>
                        </text>
                    </g>;
                })}
            </svg>
        </Box>
    );
}


function AnnualBudgetLineChart({ rows, year }) {
    const W = 1100, H = 440, L = 85, R = 35, T = 40, B = 60;
    const values = rows.flatMap(r => [Number(r.runningBudget) || 0, Number(r.runningNetSpent) || 0]);
    const minimum = Math.min(0, ...values), maximum = Math.max(0, ...values);
    const span = Math.max(1, maximum - minimum);
    const base = Math.pow(10, Math.floor(Math.log10(span / 5)));
    const step = [1, 2, 5, 10].map(n => n * base).find(n => span / n <= 6) || 10 * base;
    const lo = Math.floor(minimum / step) * step;
    const hi = Math.max(step, Math.ceil(maximum / step) * step);
    const x = i => L + i * (W - L - R) / Math.max(1, rows.length - 1);
    const y = v => T + (hi - v) * (H - T - B) / (hi - lo);
    const ticks = Array.from({length: Math.round((hi - lo) / step) + 1}, (_, i) => lo + i * step);
    const series = [
        { field: "runningBudget", label: "Running Budget", color: "#166534" },
        { field: "runningNetSpent", label: "Running Spent", color: "#1688f7" }
    ];
    return <Box sx={{
        mt: 4, p: 2, border: "1px solid", borderColor: "divider", borderRadius: 2,
        color: "#243247",
        "@media (prefers-color-scheme: dark)": { color: "#f2f5fa" },
        "[data-mui-color-scheme='dark'] &": { color: "#f2f5fa" },
        "[data-mui-color-scheme='light'] &": { color: "#243247" },
        "& .MuiTypography-root": { color: "inherit" }
    }}>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
            Yearly Budget: Running Budget vs Running Spent ({year})
        </Typography>
        <Box sx={{ display: "flex", gap: 3, mb: 1, flexWrap: "wrap" }}>
            {series.map(line => <Box key={line.field} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Box sx={{ bgcolor: line.color, width: 13, height: 13, borderRadius: "50%" }} />
                <Typography variant="body2">{line.label}</Typography>
            </Box>)}
        </Box>
        <Box sx={{ overflowX: "auto" }}>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Running budget versus running spent for ${year}`}
                style={{ display: "block", width: "100%", minWidth: 620 }}>
                {ticks.map(t => <g key={t}>
                    <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#94a3b8" strokeDasharray="3 5" opacity="0.5" />
                    <text x={L - 10} y={y(t) + 4} textAnchor="end" fill="currentColor" fontSize="13">
                        {Math.abs(t) >= 1000 ? `${t < 0 ? "-" : ""}$${(Math.abs(t) / 1000).toFixed(1)}K` : moneyLabel(t)}
                    </text>
                </g>)}
                {rows.map((r, i) => <text key={r.id} x={x(i)} y={H - 25} textAnchor="middle"
                    fill="currentColor" fontSize="13">{r.month.slice(0, 3)}</text>)}
                {series.map(line => <g key={line.field}>
                    <polyline fill="none" stroke={line.color} strokeWidth="3.5" strokeLinejoin="round"
                        points={rows.map((r, i) => `${x(i)},${y(Number(r[line.field]) || 0)}`).join(" ")} />
                    {rows.map((r, i) => <circle key={r.id} cx={x(i)} cy={y(Number(r[line.field]) || 0)}
                        r="4.5" fill={line.color} stroke="#ffffff" strokeWidth="1">
                        <title>{`${r.month}: ${line.label} ${moneyLabel(r[line.field])}`}</title>
                    </circle>)}
                </g>)}
            </svg>
        </Box>
        <Typography variant="caption" sx={{ color: "inherit", opacity: 0.85 }}>
            Running Spent reflects categorized expenses less categorized credits, matching the table.
        </Typography>
    </Box>;
}

function BudgetCalculator({ onClose, onUse, applyLabel = "Use for Monthly Budget" }) {
 const [value,setValue]=useState("0"),[first,setFirst]=useState(null),[op,setOp]=useState(null),[fresh,setFresh]=useState(false);
 const [pos,setPos]=useState({x:0,y:0}); const drag=React.useRef(null);
 const pressRef=React.useRef(null);
 const press=k=>{
  if(k==="±"){setValue(v=>v==="Error"?"0":v.startsWith("-")?v.slice(1):"-"+v);return;}
  if(k==="C"){setValue("0");setFirst(null);setOp(null);setFresh(false);return;}
  if(k==="⌫"){setValue(v=>v.length<=1||v.length===2&&v.startsWith("-")?"0":v.slice(0,-1));return;}
  if(/[0-9.]/.test(k)&&k.length===1){setValue(v=>fresh?(k==="."?"0.":k):k==="."?(v.includes(".")?v:v+"."):(v==="0"?k:v==="-0"?"-"+k:v+k));setFresh(false);return;}
  if(["+","−","×","÷"].includes(k)){
   if(op && first!==null && !fresh){
    const b=Number(value);
    const n=op==="+"?first+b:op==="−"?first-b:op==="×"?first*b:b===0?NaN:first/b;
    if(!Number.isFinite(n)){setValue("Error");setFirst(null);setOp(null);setFresh(true);return;}
    const result=Number(n.toFixed(8));
    setValue(String(result));setFirst(result);
   }else if(!op){setFirst(Number(value));}
   setOp(k);setFresh(true);return;
  }
  if(k==="="&&op&&first!==null){const b=Number(value);const n=op==="+"?first+b:op==="−"?first-b:op==="×"?first*b:b===0?NaN:first/b;setValue(Number.isFinite(n)?String(Number(n.toFixed(8))):"Error");setOp(null);setFirst(null);setFresh(true);}
 };
 pressRef.current=press;
 useEffect(()=>{
  const handleKey=e=>{
   if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
   const target=e.target;
   if(target instanceof HTMLElement && (target.isContentEditable || ["INPUT","TEXTAREA","SELECT"].includes(target.tagName)))return;
   const mapped={"/":"÷","*":"×","-":"−","+":"+","Enter":"=","NumpadEnter":"=","Backspace":"⌫","Escape":"C","Delete":"C","Decimal":".","Add":"+","Subtract":"−","Multiply":"×","Divide":"÷"};
   let key=e.key==="F9"?"±":mapped[e.key]||e.key;
   if(/^Numpad[0-9]$/.test(e.code))key=e.code.slice(-1);
   if(e.code==="NumpadDecimal")key=".";
   if(e.code==="NumpadAdd")key="+";
   if(e.code==="NumpadSubtract")key="−";
   if(e.code==="NumpadMultiply")key="×";
   if(e.code==="NumpadDivide")key="÷";
   if(e.code==="NumpadEnter")key="=";
   if(!(/^[0-9.]$/.test(key)||["+","−","×","÷","=","⌫","C","±"].includes(key)))return;
   e.preventDefault();pressRef.current(key);
  };
  window.addEventListener("keydown",handleKey);
  return ()=>window.removeEventListener("keydown",handleKey);
 },[]);
 return <Box sx={{position:"absolute",top:65,right:25,zIndex:20,transform:`translate(${pos.x}px, ${pos.y}px)`,width:255,p:1.5,bgcolor:"background.paper",color:"text.primary",border:"1px solid",borderColor:"divider",borderRadius:2,boxShadow:12}}>
  <Box onPointerDown={e=>{if(e.target.closest("button"))return;drag.current={x:e.clientX,y:e.clientY,px:pos.x,py:pos.y};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(drag.current)setPos({x:drag.current.px+e.clientX-drag.current.x,y:drag.current.py+e.clientY-drag.current.y});}} onPointerUp={()=>{drag.current=null;}} sx={{display:"flex",justifyContent:"space-between",alignItems:"center",cursor:"move",touchAction:"none"}}><Typography fontWeight="bold">Calculator</Typography><IconButton size="small" onClick={onClose}>×</IconButton></Box>
  <Box sx={{textAlign:"right",fontSize:24,p:1,my:1,border:"1px solid",borderColor:"divider",overflowX:"auto"}}>{value}</Box>
  <Box sx={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:.5}}>{["7","8","9","÷","4","5","6","×","1","2","3","−","C","0",".","+","⌫","±","="].map(k=><Button key={k} variant="outlined" size="small" sx={{minWidth:0,gridColumn:k==="="?"span 2":undefined}} onClick={()=>press(k)}>{k}</Button>)}</Box>
  <Button fullWidth sx={{mt:1}} variant="contained" color="success" disabled={!Number.isFinite(Number(value))||value==="Error"} onClick={()=>onUse(Number(Number(value).toFixed(2)))}>{applyLabel}</Button>
 </Box>;
}

function FinanceTracker({ userRole = "user" }) {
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
      const [transactionCalculatorOpen, setTransactionCalculatorOpen] = useState(false);
      const [pendingTransactionAmount, setPendingTransactionAmount] = useState(null);
      const requestTransactionAmount = value => {
          if (!selectedRow || !Number.isFinite(value)) return;
          setPendingTransactionAmount({ value, id: selectedRow.id ?? null, description: selectedRow.description });
      };
      const confirmTransactionAmount = () => {
          if (!pendingTransactionAmount) return;
          if (!selectedRow || (selectedRow.id ?? null) !== pendingTransactionAmount.id || selectedRow.description !== pendingTransactionAmount.description) {
              setPendingTransactionAmount(null);
              alert("Transaction changed. Please calculate again.");
              return;
          }
          setSelectedRow(previous => ({ ...previous, amount: pendingTransactionAmount.value }));
          setPendingTransactionAmount(null);
      };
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
    const [reportTab, setReportTab] = useState(0);
    // Independent multi-column filters for the free DataGrid.
    const [columnFilters, setColumnFilters] = useState([]);
    const [columnFilterLogic, setColumnFilterLogic] = useState("and");
      const [duplicateCheckOn, setDuplicateCheckOn] = useState(false);
        const [splitCheckOn, setSplitCheckOn] = useState(false);
    const filterFields = [
        { field: "id", label: "ID", kind: "number" },
        { field: "transaction_date", label: "Date", kind: "date" },
        { field: "imported_date", label: "Imported", kind: "date" },
        { field: "account_name", label: "Account", kind: "text" },
        { field: "description", label: "Description", kind: "text" },
        { field: "amount", label: "Amount", kind: "number" },
        { field: "category", label: "Category", kind: "text" },
        { field: "notes", label: "Notes", kind: "text" }
    ];
    const filterOperators = kind => kind === "text"
        ? [{ value: "contains", label: "Contains" }, { value: "equals", label: "Equals" },
           { value: "starts", label: "Starts with" }, { value: "notContains", label: "Does not contain" },
           { value: "empty", label: "Is empty" }, { value: "notEmpty", label: "Is not empty" }]
        : [{ value: "equals", label: "Equals" }, { value: "gt", label: "Greater than" },
           { value: "lt", label: "Less than" }, { value: "gte", label: "At least" },
           { value: "lte", label: "At most" }, { value: "notEquals", label: "Not equal" }];
    const addColumnFilter = () => setColumnFilters(previous => [
        ...previous, { id: Date.now() + Math.random(), field: "description", operator: "contains", value: "" }
    ]);
    const updateColumnFilter = (id, changes) => setColumnFilters(previous =>
        previous.map(filter => filter.id === id ? { ...filter, ...changes } : filter));
    const matchesColumnFilter = (transaction, filter) => {
        const kind = filterFields.find(item => item.field === filter.field)?.kind || "text";
        const raw = transaction[filter.field];
        const text = String(raw ?? "").toLowerCase();
        const query = String(filter.value ?? "").toLowerCase();
        if (filter.operator === "empty") return !text.trim();
        if (filter.operator === "notEmpty") return Boolean(text.trim());
        if (!query.trim()) return true;
        if (kind === "text") {
            if (filter.operator === "contains") return text.includes(query);
            if (filter.operator === "notContains") return !text.includes(query);
            if (filter.operator === "starts") return text.startsWith(query);
            return text === query;
        }
        const left = kind === "number" ? Number(raw) : text;
        const right = kind === "number" ? Number(filter.value) : query;
        if (kind === "number" && (!Number.isFinite(left) || !Number.isFinite(right))) return false;
        switch (filter.operator) {
            case "equals": return left === right;
            case "notEquals": return left !== right;
            case "gt": return left > right;
            case "gte": return left >= right;
            case "lt": return left < right;
            case "lte": return left <= right;
            default: return true;
        }
    };

    const [duplicateCount, setDuplicateCount] =
        useState(1);
    const [categoryManagerOpen,
        setCategoryManagerOpen] =
        useState(false);
    const [selectedCategory,
        setSelectedCategory] =
        useState(null);
    const [calculatorOpen,setCalculatorOpen]=useState(false);
    const [pendingCalculatorBudget,setPendingCalculatorBudget]=useState(null);
    function requestCalculatorBudget(value) {
        if (!selectedCategory) { alert("Select a category before applying a budget."); return; }
        setPendingCalculatorBudget({ value, categoryId: selectedCategory.id, categoryName: selectedCategory.name });
    }
    function confirmCalculatorBudget() {
        if (!pendingCalculatorBudget) return;
        if (!selectedCategory || selectedCategory.id !== pendingCalculatorBudget.categoryId || selectedCategory.name !== pendingCalculatorBudget.categoryName) {
            alert("The selected category has changed. Please try again.");
            setPendingCalculatorBudget(null); return;
        }
        setSelectedCategory(previous => ({ ...previous, budget: pendingCalculatorBudget.value }));
        setPendingCalculatorBudget(null);
    }
    const [categoryDeleteTarget, setCategoryDeleteTarget] = useState(null);
    const [categoryDeleteText, setCategoryDeleteText] = useState("");
    const [categoryDeleting, setCategoryDeleting] = useState(false);
    const [reassignAllOpen, setReassignAllOpen] = useState(false);
    const [reassignAllText, setReassignAllText] = useState("");
    const [reassignAllBusy, setReassignAllBusy] = useState(false);
    async function reassignAllCategories() {
        if (userRole !== "admin" || reassignAllText !== "REASSIGN" || reassignAllBusy) return;
        setReassignAllBusy(true);
        try {
            const { data } = await api.post("/categories/reassign-all");
            await refreshAllData();
            setReassignAllOpen(false);
            setReassignAllText("");
            alert(`Reassignment complete. Updated: ${data.updated}, already correct: ${data.unchanged}, no keyword match: ${data.unmatched}.`);
        } catch (error) {
            alert(error.response?.data?.detail || "Unable to reassign categories.");
        } finally { setReassignAllBusy(false); }
    }
    const [deleteAllOpen, setDeleteAllOpen] = useState(false);
    const [deleteAllText, setDeleteAllText] = useState("");
    const [deleteAllBusy, setDeleteAllBusy] = useState(false);
    async function deleteAllCategories() {
        if (userRole !== "admin" || deleteAllText !== "DELETE ALL" || deleteAllBusy) return;
        setDeleteAllBusy(true);
        try {
            const result = await api.delete("/categories/");
            await refreshAllData();
            setSelectedCategory(null);
            setCategoryKeywords([]);
            setSelectedKeyword(null);
            setDeleteAllOpen(false);
            setDeleteAllText("");
            alert(`Deleted ${result.data.deleted_records} categories and ${result.data.deleted_keywords} keywords.`);
        } catch (error) {
            alert(error.response?.data?.detail || "Unable to delete categories.");
        } finally { setDeleteAllBusy(false); }
    }

    function closeCategoryDeleteDialog() {
        if (categoryDeleting) return;
        setCategoryDeleteTarget(null);
        setCategoryDeleteText("");
    }
    function requestCategoryDelete() {
        if (!selectedCategory?.id) {
            alert("Please select an existing category.");
            return;
        }
        setCategoryDeleteTarget({ id: selectedCategory.id, name: selectedCategory.name });
        setCategoryDeleteText("");
    }
      const [categoryImporting, setCategoryImporting] = useState(false);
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
    const [selectedPieCategory, setSelectedPieCategory] = useState(null);
    const pieRows = useMemo(() => budgetReport
        .map(row => ({
            category: row.category,
            budget: Number(budgetView === "monthly" ? row.budget : row.yearly_budget) || 0,
            added: Number(budgetView === "monthly" ? row.added : row.yearly_added) || 0,
            spent: Number(budgetView === "monthly" ? row.spent : row.yearly_spent) || 0,
            remaining: Number(budgetView === "monthly" ? row.remaining : row.yearly_remaining) || 0,
            percent: Number(budgetView === "monthly" ? row.percent_used : row.yearly_percent) || 0
        }))
        .filter(row => row.spent > 0)
        .sort((a, b) => b.spent - a.spent), [budgetReport, budgetView]);
    const selectedPieRow = pieRows.find(row => row.category === selectedPieCategory)
        || pieRows[0] || null;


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
        const updatedTransactions = await loadTransactions();
        await loadDashboard();
        await loadBudgetReport();
        return updatedTransactions;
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
            await api.get("/dashboard/", {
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
            const response = await api.get("/transactions/");
            const updatedTransactions = Array.isArray(response.data)
                ? response.data
                : [];
            setTransactions(updatedTransactions);
            return updatedTransactions;
        }
        catch (error) {
            console.error("Failed to load transactions:", error);
            throw error;
        }
    }
    async function loadCategories() {
        const response =
            await api.get(
                "/categories/"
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
                    "/categories/",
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
        if (!categoryDeleteTarget || categoryDeleteText !== "DELETE" || categoryDeleting) return;
        setCategoryDeleting(true);
        try {
            await api.delete(`/categories/${categoryDeleteTarget.id}`);
            await refreshAllData();
            setSelectedCategory(null);
            setCategoryKeywords([]);
            setSelectedKeyword(null);
            setCategoryDeleteTarget(null);
            setCategoryDeleteText("");
            alert("Category deleted.");
        } catch (error) {
            console.error("Failed to delete category:", error);
            alert(error.response?.data?.detail || "Failed to delete category.");
        } finally {
            setCategoryDeleting(false);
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
      async function importCategoriesCsv(event) {
          const file = event.target.files?.[0];
          event.target.value = ""; // Allow selecting the same file again.
          if (!file || categoryImporting) return;
          setCategoryImporting(true);
          let created = 0, skipped = 0, failed = [];
          try {
              const rows = parseCategoryCsv(await file.text());
              if (!rows.length || rows[0].map(v => v.trim().toLowerCase()).join(",") !==
                  "category,budget,keywords,notes") {
                  throw new Error("Expected CSV columns: Category,Budget,Keywords,Notes");
              }
              const entries = rows.slice(1).map((cells, index) => {
                  if (cells.length !== 4) throw new Error(`CSV row ${index + 2} must have four columns.`);
                  const [name, rawBudget, rawKeywords, notes] = cells;
                  const budget = Number(rawBudget.trim());
                  if (!name.trim() || !rawBudget.trim() || !Number.isFinite(budget) || budget < 0)
                      throw new Error(`Invalid category or budget on CSV row ${index + 2}.`);
                  return { name: name.trim(), budget, notes, keywords: rawKeywords.split(",")
                      .map(k => k.trim()).filter(Boolean) };
              });
              const existingResponse = await api.get("/categories/");
              const known = new Set(existingResponse.data.map(c => c.name.trim().toLocaleLowerCase()));
              const pending = entries.filter(entry => {
                  const key = entry.name.toLocaleLowerCase();
                  if (known.has(key)) { skipped++; return false; }
                  known.add(key); // Also skip duplicate names within the CSV.
                  return true;
              });
              if (!window.confirm(`Import ${pending.length} new categories from ${file.name}?\n` +
                  `${skipped} existing or duplicate categories will be skipped without changes.\n` +
                  `Budgets, notes and keywords will be imported for new categories only.`)) return;
              for (const entry of pending) {
                  try {
                      const response = await api.post("/categories/", {
                          name: entry.name, budget: entry.budget, notes: entry.notes
                      });
                      created++;
                      let id = response.data?.id;
                      if (!id) {
                          const categories = (await api.get("/categories/")).data;
                          id = categories.find(c => c.name === entry.name)?.id;
                      }
                      if (!id && entry.keywords.length) {
                          failed.push(`${entry.name}: created, but category ID unavailable for keywords`);
                          continue;
                      }
                      for (const keyword of [...new Set(entry.keywords.map(k => k.toLocaleLowerCase()))]) {
                          const original = entry.keywords.find(k => k.toLocaleLowerCase() === keyword);
                          try { await api.post(`/categories/${id}/keywords`, { keyword: original }); }
                          catch (error) { failed.push(`${entry.name}: keyword ${original} failed`); }
                      }
                  } catch (error) {
                      failed.push(`${entry.name}: ${error.response?.data?.detail || error.message}`);
                  }
              }
              await refreshAllData();
              alert(`Category import complete.\nCreated: ${created}\nSkipped: ${skipped}\nIssues: ${failed.length}` +
                  (failed.length ? `\n\n${failed.slice(0, 15).join("\n")}` : ""));
          } catch (error) {
              alert(`Category import failed: ${error.message}`);
          } finally { setCategoryImporting(false); }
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
            const updatedTransactions = await refreshAllData();
            resetFilters(updatedTransactions);
            alert(
                `Import Complete\n\n` +
                `Inserted: ${response.data.inserted}\n` +
                `Duplicates: ${response.data.duplicates}`
            );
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
            const updatedTransactions = await refreshAllData();
            resetFilters(updatedTransactions);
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
        if (userRole !== "admin") {
            alert("Administrator privileges required.");
            return;
        }
        const startDate = dateRange && sortedTransactionDates[dateRange[0]];
        const endDate = dateRange && sortedTransactionDates[dateRange[1]];
        if (!startDate || !endDate || startDate > endDate) {
            alert("Select a valid Date Range before clearing transactions.");
            return;
        }
        try {
            const params = { start_date: startDate, end_date: endDate };
            const preview = await api.get("/transactions/clear-preview", { params });
            const count = preview.data.count;
            if (count === 0) {
                alert(`No transactions found between ${startDate} and ${endDate}. Nothing was deleted.`);
                return;
            }
            const confirmed = window.confirm(
                `Clear Transactions\n\nDate Range: ${startDate} through ${endDate}\n` +
                `Transactions to delete: ${count}\n\n` +
                "This permanently deletes matching transactions only. This cannot be undone."
            );
            if (!confirmed) return;
            const response = await api.delete("/transactions/", {
                params: { ...params, expected_count: count }
            });
            alert(`Deleted ${response.data.deleted_records} transactions from ${startDate} through ${endDate}.`);
            await refreshAllData();
        } catch (error) {
            console.error(error);
            alert(error.response?.data?.detail || "Failed to clear transactions.");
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
            const updatedTransactions = await refreshAllData();
            resetFilters(updatedTransactions);
            alert(
                `Import Complete\n\n` +
                `Inserted: ${response.data.inserted}\n` +
                `Duplicates: ${response.data.duplicates}`
            );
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
                "/budget-report/",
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
            notes: "Manually added"
        });
        setEditOpen(true);
    }
    function resetFilters(updatedTransactions = null) {
        setAccountFilter("");
        setCategoryFilter("");
        setSearchText("");

        // When called after an import, use the freshly fetched records
        // rather than the dates captured by the previous React render.
        const dates = !Array.isArray(updatedTransactions)
            ? sortedTransactionDates
            : [...new Set(
                updatedTransactions
                    .map(t => t.transaction_date)
                    .filter(Boolean)
            )].sort();

        setDateRange(dates.length > 0
            ? [0, dates.length - 1]
            : null);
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

    const baseFilteredTransactions =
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

    const activeColumnFilters = columnFilters.filter(filter =>
        filter.operator === "empty" || filter.operator === "notEmpty" || String(filter.value).trim() !== "");
    const filteredTransactions = baseFilteredTransactions.filter(transaction =>
        activeColumnFilters.length === 0 || (columnFilterLogic === "and"
            ? activeColumnFilters.every(filter => matchesColumnFilter(transaction, filter))
            : activeColumnFilters.some(filter => matchesColumnFilter(transaction, filter))));

      // Compare the transactions currently shown by the active filters.
      // Same account, same signed amount in cents, and dates at most 3 days apart.
      const possibleDuplicateIds = (() => {
          if (!duplicateCheckOn) return new Set();
          const groups = new Map();
          for (const row of filteredTransactions) {
              const dateText = String(row.transaction_date ?? "").slice(0, 10);
              if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) continue;
              const date = Date.parse(dateText + "T00:00:00Z");
              const amount = Number(row.amount);
              if (!Number.isFinite(date) || !Number.isFinite(amount)) continue;
              const account = String(row.account_name ?? "");
              if (!account) continue;
              const key = JSON.stringify([account, Math.round(amount * 100)]);
              if (!groups.has(key)) groups.set(key, []);
              groups.get(key).push({ id: row.id, date });
          }
          const ids = new Set();
          for (const group of groups.values()) {
              group.sort((a, b) => a.date - b.date);
              for (let i = 0; i < group.length; i++) {
                  for (let j = i + 1; j < group.length && group[j].date - group[i].date <= 3 * 86400000; j++) {
                      if (group[i].id !== group[j].id) {
                          ids.add(group[i].id);
                          ids.add(group[j].id);
                      }
                  }
              }
          }
          return ids;
      })();
            // Highlight groups sharing date, account and description.
        const possibleSplitIds = (() => {
            if (!splitCheckOn) return new Set();
            const groups = new Map();
            for (const row of filteredTransactions) {
                const date = String(row.transaction_date ?? "").slice(0, 10);
                const account = String(row.account_name ?? "");
                const description = String(row.description ?? "");
                if (!date || !account || !description) continue;
                const key = JSON.stringify([date, account, description]);
                if (!groups.has(key)) groups.set(key, []);
                groups.get(key).push(row.id);
            }
            const ids = new Set();
            for (const group of groups.values()) {
                if (group.length > 1) group.forEach(id => ids.add(id));
            }
            return ids;
        })();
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
        <Box sx={{
            p: 2,
            // Explicit contrast for controls even when the parent MUI theme is out of sync.
            "& .ft-control .MuiInputBase-root, & .ft-control .MuiInputBase-input, & .ft-control .MuiSelect-icon, & .ft-slider .MuiSlider-markLabel": {
                color: "#202633 !important"
            },
            "& .ft-control .MuiInputLabel-root, & .ft-inactive-tab": {
                color: "#465365 !important"
            },
            "& .ft-control .MuiOutlinedInput-notchedOutline": {
                borderColor: "#68778a !important"
            },
            "& .MuiTab-root:not(.Mui-selected)": { color: "#465365 !important" },
            "@media (prefers-color-scheme: dark)": {
                "& .ft-control .MuiInputBase-root, & .ft-control .MuiInputBase-input, & .ft-control .MuiSelect-icon, & .ft-slider .MuiSlider-markLabel": {
                    color: "#f1f5fa !important"
                },
                "& .ft-control .MuiInputLabel-root": { color: "#c0cad7 !important" },
                "& .ft-control .MuiOutlinedInput-notchedOutline": {
                    borderColor: "#8998ab !important"
                },
                "& .MuiTab-root:not(.Mui-selected)": { color: "#c0cad7 !important" }
            }
        }}>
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
                Version 1.5
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 2, md: 3 },
                flexWrap: "wrap", width: "100%", mb: 3 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 2, md: 3 },
                    flexWrap: "wrap", flexShrink: 0 }}>
    {/* MONTH SLIDER */}
    <Box
        sx={{
            width: 190,
            px: 2
        }}
    >
        <Typography
            variant="subtitle2"
            sx={{
                fontWeight: "bold",
                mb: 1,
                color: "var(--ft-muted)"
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
            className="ft-slider"
            aria-label="Select month"
        />
    </Box>
    {/* YEAR SLIDER */}
    <Box
        sx={{
            width: 190,
            px: 2
        }}
    >
        <Typography
            variant="subtitle2"
            sx={{
                fontWeight: "bold",
                mb: 1,
                color: "var(--ft-muted)"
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
            className="ft-slider"
            aria-label="Select year"
        />
      </Box>
                </Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1,
                    flexWrap: "wrap", ml: { xs: 0, lg: "auto" } }}>
            <Tooltip title="Imports transactions from the excel sheet based on those transactions having been previously downloaded from the web. Transactions shown as preliminary are not imported. Duplicates may be created if there have been some manual manipulations of the current list such as manually adding transactions or performing splits.">
            <Button
                variant="contained"
                color="primary"
                onClick={openImportDialog}
                >
                Import
            </Button>
            </Tooltip>
            <Tooltip title="Allows the management of the categories and budget list">
            <Button
                variant="contained"
                color="secondary"
                onClick={() => {
                    setCategoryManagerOpen(true);
                }}
            >
                Categories
            </Button>
            </Tooltip>


              {userRole === "admin" && (
            <Tooltip title="Deletes transactions as specified in the Date Range filter below">
            <Button
                variant="contained"
                color="error"
                onClick={clearTransactions}
            >
                Clear
            </Button>
            </Tooltip>
              )}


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

                </Box>
            </Box>
            <input
                type="file"
                accept=".csv"
                id="transaction-import"
                style={{ display: "none" }}
                onChange={handleCsvImport}
            />


            {
                dashboard && (
                    <Box
                        sx={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "stretch",
                            gap: 2,
                            mb: 3
                        }}
                    >
            <Card
                sx={{
                    minWidth: 0,
                    flex: "1 1 190px",
                    textAlign: "center",
                    display: "flex",
                    justifyContent: "center",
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
                        <Card sx={{ minWidth: 0, flex: "1 1 170px", textAlign: "center" }}>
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
                        <Card sx={{ minWidth: 0, flex: "1 1 170px", textAlign: "center" }}>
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
                        <Card sx={{ minWidth: 0, flex: "1 1 170px", textAlign: "center" }}>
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
                        <Card sx={{ minWidth: 0, flex: "1 1 170px", textAlign: "center" }}>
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









                          <Tabs value={reportTab} onChange={(_, tab) => setReportTab(tab)}
                  aria-label="Finance Tracker reports" variant="scrollable" scrollButtons="auto"
                  sx={{
                      mt: 2,
                      mb: 2,
                      borderBottom: "1px solid #64748b",
                      "& .MuiTab-root": {
                          color: "#475569",
                          fontWeight: 700,
                          textTransform: "none",
                          fontSize: "1rem"
                      },
                      "& .MuiTab-root.Mui-selected": {
                          color: "#1565c0 !important",
                          borderBottom: "4px solid #2196f3"
                      },
                      "& .MuiTabs-indicator": {
                          backgroundColor: "#2196f3 !important",
                          height: 4,
                          display: "block !important",
                          visibility: "visible !important"
                      },
                      "@media (prefers-color-scheme: dark)": {
                          "& .MuiTab-root:not(.Mui-selected)": { color: "#c0cad7 !important" },
                          "& .MuiTab-root.Mui-selected": { color: "#64b5f6 !important" }
                      },
                      "[data-mui-color-scheme='dark'] &": {
                          "& .MuiTab-root:not(.Mui-selected)": { color: "#c0cad7 !important" },
                          "& .MuiTab-root.Mui-selected": { color: "#64b5f6 !important" }
                      }
                  }}>
<Tab label="Transactions" />
                <Tab label="Budget Details" />
                <Tab label="Annual Budget Progress" />
            </Tabs>
            <Box
                sx={{
                    display: reportTab === 1 ? "flex" : "none",
                    alignItems: "center",
                    gap: 2,
                    flexWrap: "wrap",
                    mb: 2
                }}
            >
                {/* BUDGET VIEW SELECTOR */}
                <FormControl className="ft-control" variant="outlined" sx={{ ...filterStyle, width: 200, m: 0 }}>
                    <InputLabel id="budget-view-label">Budget View</InputLabel>
                    <Select
                        labelId="budget-view-label"
                        value={budgetView}
                        label="Budget View"
                        onChange={(e) => setBudgetView(e.target.value)}
                        sx={{ height: 56 }}
                    >
                        <MenuItem value="monthly">Monthly</MenuItem>
                        <MenuItem value="yearly">Yearly</MenuItem>
                    </Select>
                </FormControl>
            </Box>


            {
                reportTab === 1 &&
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
                    <Box sx={{ mt: 4, p: 2, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
                        <Typography variant="h5" sx={{ mb: 1 }}>
                            Category Spending Breakdown ({budgetView === "monthly" ? "Monthly" : "Yearly"})
                        </Typography>
                        <Typography variant="body2" sx={{
                            mb: 2, color: "#45556b",
                            "@media (prefers-color-scheme: dark)": { color: "#d6deea" }
                        }}>
                            Each slice shows its share of total categorized spending. Click a slice or its label for details.
                        </Typography>
                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "flex-start" }}>
                            <Box sx={{ flex: "1 1 660px", minWidth: 0 }}>
                                <CategorySpendingPie rows={pieRows} selected={selectedPieRow?.category}
                                    onSelect={setSelectedPieCategory} />
                            </Box>
                            <Box sx={{ flex: "1 1 240px", maxWidth: 340, p: 2,
                                borderRadius: 2, bgcolor: "#ffffff", color: "#263445",
                                border: "1px solid #cbd5e1" }}>
                                <Typography variant="h6" sx={{ mb: 2, color: "#263445" }}>Selected Category</Typography>
                                {selectedPieRow ? <>
                                    <Typography sx={{ fontWeight: "bold", mb: 2 }}>{selectedPieRow.category}</Typography>
                                    {[
                                        ["Budget", moneyLabel(selectedPieRow.budget)],
                                        ["Added", moneyLabel(selectedPieRow.added)],
                                        ["Spent", moneyLabel(selectedPieRow.spent)],
                                        ["Left", moneyLabel(selectedPieRow.remaining)],
                                        ["% Used", `${selectedPieRow.percent.toFixed(1)}%`]
                                    ].map(([label, value]) => (
                                        <Box key={label} sx={{ display: "flex", justifyContent: "space-between", gap: 2,
                                            py: 1, borderBottom: "1px solid", borderColor: "divider" }}>
                                            <Typography>{label}</Typography>
                                            <Typography sx={{ fontWeight: 700 }}>{value}</Typography>
                                        </Box>
                                    ))}
                                </> : <Typography>No spending in this period.</Typography>}
                            </Box>
                        </Box>
                    </Box>
                </Box>
                )
            }



            <Box
                sx={{
                    display: reportTab === 0 ? "flex" : "none",
                    gap: 2,
                    mb: 2
                }}
            >
                <FormControl className="ft-control"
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
                <FormControl className="ft-control" sx={filterStyle}>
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
                    className="ft-control"
                    label="Search Description"
                    value={searchText}
                    onChange={(e) =>
                        setSearchText(e.target.value)
                    }
                    sx={{ ...controlStyle, width: 200, mb: 2 }}
                />
                <Box
                    sx={{
                        width: 220,
                        ml: 2,
                        color: "var(--ft-text)"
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

        <Tooltip title="Transactions before this date will not be imported.">
        <TextField
            label="Import Start Date"
            type="date"
            value={importStartDate}
            onChange={(e) =>
                setImportStartDate(e.target.value)
            }
            onClick={(e) => {
                const input = e.currentTarget.querySelector('input[type="date"]');
                if (input && typeof input.showPicker === 'function') {
                    try { input.showPicker(); } catch (error) {
                        // Browser may restrict the native picker; keyboard entry remains available.
                    }
                }
            }}
            fullWidth
            className="ft-control"
            sx={controlStyle}
            slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { "aria-label": "Import Start Date calendar selection" }
            }}
            helperText="Transactions before this date will not be imported."
        />
        </Tooltip>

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
                    <DialogTitle sx={{ color: "#172b4d", backgroundColor: "#e3f2fd", fontWeight: 800, fontSize: "1.4rem", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                        Edit Transaction
                          <Button size="small" aria-pressed={transactionCalculatorOpen} variant={transactionCalculatorOpen ? "contained" : "outlined"}
                              sx={{ boxShadow: transactionCalculatorOpen ? "inset 0 3px 7px rgba(0,0,0,.35)" : "none", transform: transactionCalculatorOpen ? "translateY(2px)" : "none" }}
                              onClick={() => setTransactionCalculatorOpen(value => !value)}>Calculator</Button>
                    </DialogTitle>
                      <DialogContent sx={{ position: "relative", minHeight: transactionCalculatorOpen ? 480 : undefined }}>
                          {transactionCalculatorOpen && <BudgetCalculator onClose={() => setTransactionCalculatorOpen(false)} onUse={requestTransactionAmount} applyLabel="Use for Transaction Amount" />}
                        {selectedRow && (
                            <>
                                <p>
                                    {selectedRow.description}
                                </p>

                                <TextField
                                    label="Date"
                                    type="date"
                                    fullWidth
                                    margin="normal"
                                    InputLabelProps={{
                                        shrink: true
                                    }}
                                    value={selectedRow.transaction_date}
                                    onClick={(e) => {
                                        const input = e.currentTarget.querySelector('input[type="date"]');
                                        if (input && typeof input.showPicker === "function") {
                                            try { input.showPicker(); } catch (_) { /* Native date entry remains available. */ }
                                        }
                                    }}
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
                    <DialogActions sx={{ flexWrap: "wrap", gap: 1, justifyContent: "flex-end", px: 2, py: 2 }}>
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
                            color="success"
                            onClick={saveTransaction}
                        >
                            Save
                        </Button>


                    </DialogActions>

                </Dialog>
                  <Dialog open={pendingTransactionAmount !== null} onClose={() => setPendingTransactionAmount(null)} maxWidth="xs" fullWidth>
                      <DialogTitle>Confirm Transaction Amount</DialogTitle>
                      <DialogContent dividers>
                          <Typography>Apply <strong>{moneyLabel(pendingTransactionAmount?.value)}</strong> to transaction <strong>{pendingTransactionAmount?.description || "New Transaction"}</strong>?</Typography>
                          <Typography variant="body2" sx={{ mt: 2, color: "text.secondary" }}>This updates the Amount field only. Click Save to save the transaction.</Typography>
                      </DialogContent>
                      <DialogActions>
                          <Button onClick={() => setPendingTransactionAmount(null)}>Cancel</Button>
                          <Button variant="contained" color="success" onClick={confirmTransactionAmount}>OK</Button>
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
                    <DialogContent sx={{position:"relative"}}>
                        {calculatorOpen && <BudgetCalculator onClose={()=>setCalculatorOpen(false)} onUse={requestCalculatorBudget} />} 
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
                                <Tooltip title={calculatorOpen ? "Hide calculator" : "Show calculator"}>
                                    <Button variant={calculatorOpen ? "contained" : "outlined"}
                                        color={calculatorOpen ? "primary" : "inherit"}
                                        aria-pressed={calculatorOpen}
                                        sx={{ ml: 1, mb: 2, fontWeight: calculatorOpen ? 800 : 500,
                                            boxShadow: calculatorOpen ? "inset 0 3px 7px rgba(0,0,0,0.35)" : "none",
                                            transform: calculatorOpen ? "translateY(2px)" : "none" }}
                                        onClick={() => setCalculatorOpen(v => !v)}>Calculator</Button>
                                </Tooltip>
                                  {userRole === "admin" && (
                                      <Button variant="contained" color="error" sx={{ ml: 1, mb: 2 }}
                                          onClick={() => { setDeleteAllText(""); setDeleteAllOpen(true); }}>
                                          Delete All Categories
                                      </Button>
                                  )}
                                {userRole === "admin" && (
                                    <Button variant="contained" color="warning" sx={{ ml: 1, mb: 2 }}
                                        onClick={() => { setReassignAllText(""); setReassignAllOpen(true); }}>
                                        Reassign All Categories
                                    </Button>
                                )}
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
                                  <Tooltip title="Import new categories from CSV (existing categories are skipped)">
                                      <span>
                                          <IconButton color="primary" component="label" disabled={categoryImporting}>
                                              <UploadIcon />
                                              <input type="file" accept=".csv,text/csv" hidden
                                                  onChange={importCategoriesCsv} />
                                          </IconButton>
                                      </span>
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
                                                pageSize: 50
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
                                                onClick={requestCategoryDelete}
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

                <Dialog open={Boolean(pendingCalculatorBudget)} onClose={() => setPendingCalculatorBudget(null)} maxWidth="xs" fullWidth>
                    <DialogTitle>Confirm Monthly Budget</DialogTitle>
                    <DialogContent dividers>
                        <Typography>Apply <strong>{Number(pendingCalculatorBudget?.value ?? 0).toLocaleString("en-US", {style:"currency",currency:"USD"})}</strong> as the monthly budget for category <strong>{pendingCalculatorBudget?.categoryName}</strong>?</Typography>
                        <Typography variant="body2" sx={{mt:2,color:"text.secondary"}}>This updates the budget field only. Click Save in Manage Categories to save it to the database.</Typography>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setPendingCalculatorBudget(null)}>Cancel</Button>
                        <Button variant="contained" color="success" onClick={confirmCalculatorBudget}>OK</Button>
                    </DialogActions>
                </Dialog>
              <Dialog
                  open={Boolean(categoryDeleteTarget)}
                  onClose={closeCategoryDeleteDialog}
                  maxWidth="sm"
                  fullWidth
              >
                  <DialogTitle>Delete Category</DialogTitle>
                  <DialogContent dividers>
                      <Typography sx={{ mb: 2 }}>
                          You are about to delete the category <strong>{categoryDeleteTarget?.name}</strong>.
                          All keywords belonging to this category will also be deleted.
                      </Typography>
                      <Typography sx={{ mb: 2 }}>
                          Type <strong>DELETE</strong> exactly to confirm.
                      </Typography>
                      <TextField
                          autoFocus
                          fullWidth
                          label="Type DELETE to confirm"
                          value={categoryDeleteText}
                          onChange={(event) => setCategoryDeleteText(event.target.value)}
                          disabled={categoryDeleting}
                          inputProps={{ autoComplete: "off" }}
                      />
                  </DialogContent>
                  <DialogActions>
                      <Button onClick={closeCategoryDeleteDialog} disabled={categoryDeleting}>Cancel</Button>
                      <Button
                          variant="contained"
                          color="error"
                          disabled={categoryDeleteText !== "DELETE" || categoryDeleting}
                          onClick={deleteCategory}
                      >
                          {categoryDeleting ? "Deleting..." : "Delete Category"}
                      </Button>
                  </DialogActions>
              </Dialog>
              <Dialog open={userRole === "admin" && reassignAllOpen}
                  onClose={() => { if (!reassignAllBusy) setReassignAllOpen(false); }} maxWidth="sm" fullWidth>
                  <DialogTitle sx={{ fontWeight: 800 }}>Reassign All Transaction Categories?</DialogTitle>
                  <DialogContent dividers>
                      <Typography sx={{ mb: 2 }}>
                          All transactions will be checked against category keywords in their descriptions.
                          Matching transactions may have their existing categories replaced. Transactions without
                          a keyword match keep their current category. Back up your database first.
                      </Typography>
                      <Typography sx={{ mb: 2 }}>Type <strong>REASSIGN</strong> exactly to continue.</Typography>
                      <TextField fullWidth autoFocus label="Type REASSIGN" value={reassignAllText}
                          onChange={e => setReassignAllText(e.target.value)} disabled={reassignAllBusy} />
                  </DialogContent>
                  <DialogActions>
                      <Button disabled={reassignAllBusy} onClick={() => setReassignAllOpen(false)}>Cancel</Button>
                      <Button variant="contained" color="warning"
                          disabled={reassignAllBusy || reassignAllText !== "REASSIGN"}
                          onClick={reassignAllCategories}>Reassign All Categories</Button>
                  </DialogActions>
              </Dialog>
              <Dialog open={userRole === "admin" && deleteAllOpen}
                  onClose={() => { if (!deleteAllBusy) setDeleteAllOpen(false); }} maxWidth="sm" fullWidth>
                  <DialogTitle sx={{ color: "#b71c1c", fontWeight: 800 }}>Delete ALL Categories and Keywords?</DialogTitle>
                  <DialogContent dividers>
                      <Typography sx={{ mb: 2 }}>
                          This permanently deletes all {categoryList.length} categories and their keywords.
                          Transactions will remain, but their deleted category assignments will be cleared.
                      </Typography>
                      <Typography sx={{ mb: 2 }}>Type <strong>DELETE ALL</strong> exactly to continue.</Typography>
                      <TextField fullWidth autoFocus label="Type DELETE ALL" value={deleteAllText}
                          onChange={e => setDeleteAllText(e.target.value)} disabled={deleteAllBusy} />
                  </DialogContent>
                  <DialogActions>
                      <Button disabled={deleteAllBusy} onClick={() => setDeleteAllOpen(false)}>Cancel</Button>
                      <Button variant="contained" color="error" disabled={deleteAllBusy || deleteAllText !== "DELETE ALL"}
                          onClick={deleteAllCategories}>Delete All Categories</Button>
                  </DialogActions>
              </Dialog>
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

            {reportTab === 2 && (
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
                    <AnnualBudgetLineChart rows={annualProgressRows} year={selectedYear} />
                </Box>
            )}



            <Box role="tabpanel" aria-label="Transactions" sx={{ display: reportTab === 0 ? "block" : "none" }}>
                <Box sx={{
                    mb: 2, p: 2, border: "1px solid #94a3b8", borderRadius: 2,
                    color: "#243247",
                    "& .MuiInputLabel-root": { color: "#475569 !important" },
                    "& .MuiInputBase-root, & .MuiInputBase-input, & .MuiSelect-icon": {
                        color: "#243247 !important"
                    },
                    "& .MuiOutlinedInput-notchedOutline": { borderColor: "#64748b !important" },
                    "& .MuiTypography-root": { color: "inherit" },
                    "@media (prefers-color-scheme: dark)": {
                        color: "#f2f5fa",
                        "& .MuiInputLabel-root": { color: "#cbd5e1 !important" },
                        "& .MuiInputBase-root, & .MuiInputBase-input, & .MuiSelect-icon": {
                            color: "#f2f5fa !important"
                        },
                        "& .MuiOutlinedInput-notchedOutline": { borderColor: "#94a3b8 !important" }
                    },
                    "[data-mui-color-scheme='dark'] &": {
                        color: "#f2f5fa",
                        "& .MuiInputLabel-root": { color: "#cbd5e1 !important" },
                        "& .MuiInputBase-root, & .MuiInputBase-input, & .MuiSelect-icon": {
                            color: "#f2f5fa !important"
                        },
                        "& .MuiOutlinedInput-notchedOutline": { borderColor: "#94a3b8 !important" }
                    },
                    "[data-mui-color-scheme='light'] &": {
                        color: "#243247",
                        "& .MuiInputLabel-root": { color: "#475569 !important" },
                        "& .MuiInputBase-root, & .MuiInputBase-input, & .MuiSelect-icon": {
                            color: "#243247 !important"
                        }
                    }
                }}>
                    <Box sx={{ display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap", mb: columnFilters.length ? 2 : 0 }}>
                        <Button variant="contained" color="success" size="small" onClick={newTransaction} sx={{ px: 1.5, whiteSpace: "nowrap" }}>Add Transaction</Button>
                          <Tooltip title="Highlight possible duplicates: same account and signed amount, transaction dates within 3 days. Click again to turn off.">
                              <Button variant={duplicateCheckOn ? "contained" : "outlined"} size="small"
                                  aria-pressed={duplicateCheckOn} onClick={() => setDuplicateCheckOn(v => !v)}
                                  sx={{ px: 1.5, whiteSpace: "nowrap", color: duplicateCheckOn ? "#fff" : "#7e22ce",
                                      bgcolor: duplicateCheckOn ? "#7e22ce" : "transparent", borderColor: "#7e22ce",
                                      boxShadow: duplicateCheckOn ? "inset 0 3px 7px rgba(0,0,0,.35)" : "none",
                                      "&:hover": { bgcolor: duplicateCheckOn ? "#6b21a8" : "#f3e8ff" } }}>
                                  Duplicate Check
                              </Button>
                          </Tooltip>
                                                  <Tooltip title="Highlight possible splits with the same date, account, and description. Click again to turn off.">
                              <Button variant={splitCheckOn ? "contained" : "outlined"} size="small"
                                  aria-pressed={splitCheckOn} onClick={() => setSplitCheckOn(v => !v)}
                                  sx={{ px: 1.5, whiteSpace: "nowrap", color: splitCheckOn ? "#fff" : "#795548",
                                      bgcolor: splitCheckOn ? "#795548" : "transparent", borderColor: "#795548",
                                      boxShadow: splitCheckOn ? "inset 0 3px 7px rgba(0,0,0,.35)" : "none",
                                      "&:hover": { bgcolor: splitCheckOn ? "#5d4037" : "#efebe9" } }}>
                                  Split Check
                              </Button>
                          </Tooltip>
                          <Button variant="contained" size="small" onClick={addColumnFilter} sx={{ px: 1.5, whiteSpace: "nowrap" }}>Add Column Filter</Button>
                        <FormControl size="small" sx={{ minWidth: 120 }}>
                            <InputLabel>Match</InputLabel>
                            <Select value={columnFilterLogic} label="Match"
                                onChange={e => setColumnFilterLogic(e.target.value)}>
                                <MenuItem value="and">All (AND)</MenuItem>
                                <MenuItem value="or">Any (OR)</MenuItem>
                            </Select>
                        </FormControl>
                        <Button variant="outlined" disabled={!columnFilters.length}
                            onClick={() => setColumnFilters([])}>Clear Column Filters</Button>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            {activeColumnFilters.length} active column filter(s)
                        </Typography>
                    </Box>
                    {columnFilters.map(filter => {
                        const field = filterFields.find(item => item.field === filter.field) || filterFields[4];
                        const noValue = filter.operator === "empty" || filter.operator === "notEmpty";
                        return <Box key={filter.id} sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1, alignItems: "center" }}>
                            <FormControl size="small" sx={{ minWidth: 160 }}>
                                <InputLabel>Column</InputLabel>
                                <Select label="Column" value={filter.field} onChange={e => {
                                    const selected = filterFields.find(item => item.field === e.target.value);
                                    updateColumnFilter(filter.id, { field: e.target.value,
                                        operator: selected.kind === "text" ? "contains" : "equals", value: "" });
                                }}>
                                    {filterFields.map(item => <MenuItem key={item.field} value={item.field}>{item.label}</MenuItem>)}
                                </Select>
                            </FormControl>
                            <FormControl size="small" sx={{ minWidth: 165 }}>
                                <InputLabel>Condition</InputLabel>
                                <Select label="Condition" value={filter.operator}
                                    onChange={e => updateColumnFilter(filter.id, { operator: e.target.value })}>
                                    {filterOperators(field.kind).map(item => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
                                </Select>
                            </FormControl>
                            {!noValue && <TextField size="small" label="Value"
                                type={field.kind === "number" ? "number" : field.kind === "date" ? "date" : "text"}
                                InputLabelProps={field.kind === "date" ? { shrink: true } : undefined}
                                value={filter.value} onChange={e => updateColumnFilter(filter.id, { value: e.target.value })}
                                sx={{ minWidth: 180 }} />}
                            <Button color="error" variant="outlined" onClick={() =>
                                setColumnFilters(previous => previous.filter(item => item.id !== filter.id))}>Remove</Button>
                        </Box>;
                    })}
                </Box>
            <Box sx={{display:"flex",justifyContent:"flex-end",gap:2,flexWrap:"wrap",mb:1,color:"var(--ft-text)"}}>
                {[["#fff9c4","Yellow: No category assigned"],["#f59e0b","Orange: Imported today"],["#c084fc","Purple: Possible duplicates"],["#a1887f","Brown: Possible splits"]].map(([color,label]) => (
                    <Box key={label} sx={{display:"flex",alignItems:"center",gap:0.75}}>
                        <Box sx={{width:16,height:16,bgcolor:color,border:"1px solid #888",borderRadius:0.5}} />
                        <Typography variant="caption" sx={{color:"inherit"}}>{label}</Typography>
                    </Box>
                ))}
            </Box>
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
                          if (splitCheckOn && possibleSplitIds.has(params.row.id)) return "possible-split";
                            if (duplicateCheckOn && possibleDuplicateIds.has(params.row.id)) return "possible-duplicate";
                          // Imported today takes priority over a missing category.
                          if (String(params.row.imported_date ?? "").slice(0, 10) === new Intl.DateTimeFormat("en-CA", {timeZone:"America/Detroit",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())) return "imported-today";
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
                        "& .imported-today": { backgroundColor: "#f59e0b" },
                          "& .possible-duplicate": { backgroundColor: "#c084fc" },
                            "& .possible-split": { backgroundColor: "#a1887f" },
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
        </Box>
    );
}
export default FinanceTracker;
