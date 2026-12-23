import { useEffect, useState } from "react";
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControlLabel, MenuItem, Paper, Stack, Switch, Tab, Tabs,
  TextField, Typography,
} from "@mui/material";
import api, { setCsrfToken } from "./api";
import FinanceTracker from "./components/FinanceTracker";
import NetWorthTracker from "./components/NetWorthTracker";

function ManageUsers({ currentUser, onClose }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("user");
  const [resetFor, setResetFor] = useState(null);
  const [newPassword, setNewPassword] = useState("");

  const failure = (err) => err.response?.data?.detail || err.message || "Request failed";
  async function reload() {
    const { data } = await api.get("/auth/users");
    setUsers(data);
  }
  useEffect(() => {
    let active = true;
    api.get("/auth/users")
      .then(({ data }) => { if (active) setUsers(data); })
      .catch(err => { if (active) setError(failure(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function run(action, success) {
    setBusy(true); setError(""); setMessage("");
    try {
      await action();
      await reload();
      setMessage(success);
    } catch (err) { setError(failure(err)); }
    finally { setBusy(false); }
  }
  async function createUser(event) {
    event.preventDefault();
    await run(async () => {
      await api.post("/auth/users", { username: username.trim(), password, role });
      setUsername(""); setPassword(""); setRole("user");
    }, "User created.");
  }
  function updateUser(u, patch) {
    if (u.id === currentUser.id && (patch.is_active === false || patch.role === "user")) {
      setError("You cannot disable or demote your own account."); return;
    }
    run(() => api.patch(`/auth/users/${u.id}`, patch), "User updated. Their existing sessions were revoked if access changed.");
  }
  function resetPassword(event) {
    event.preventDefault();
    if (!resetFor) return;
    run(async () => {
      await api.post(`/auth/users/${resetFor.id}/reset-password`, { password: newPassword });
      setResetFor(null); setNewPassword("");
    }, "Password reset. Existing sessions were revoked.");
  }
  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle>Manage Users</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {error && <Alert severity="error">{String(error)}</Alert>}
          {message && <Alert severity="success">{message}</Alert>}
          <Typography variant="h6">Create User</Typography>
          <Box component="form" onSubmit={createUser}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems="center">
              <TextField label="Username" required size="small" value={username}
                onChange={e => setUsername(e.target.value)} inputProps={{ maxLength: 100 }} />
              <TextField label="Password (12+ characters)" type="password" required size="small"
                value={password} onChange={e => setPassword(e.target.value)}
                inputProps={{ minLength: 12, maxLength: 256 }} autoComplete="new-password" />
              <TextField select label="Role" size="small" value={role}
                onChange={e => setRole(e.target.value)} sx={{ minWidth: 125 }}>
                <MenuItem value="user">Standard</MenuItem>
                <MenuItem value="admin">Admin</MenuItem>
              </TextField>
              <Button type="submit" variant="contained" disabled={busy}>Create</Button>
            </Stack>
          </Box>
          <Typography variant="h6">Existing Users</Typography>
          {loading ? <CircularProgress size={24} /> : users.map(u => (
            <Paper key={u.id} variant="outlined" sx={{ p: 1.5 }}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems="center" justifyContent="space-between">
                <Box sx={{ minWidth: 140 }}>
                  <Typography fontWeight="bold">{u.username}{u.id === currentUser.id ? " (you)" : ""}</Typography>
                  <Typography variant="caption">ID: {u.id}</Typography>
                </Box>
                <TextField select label="Role" size="small" value={u.role} disabled={busy || u.id === currentUser.id}
                  onChange={e => updateUser(u, { role: e.target.value })} sx={{ minWidth: 130 }}>
                  <MenuItem value="user">Standard</MenuItem>
                  <MenuItem value="admin">Admin</MenuItem>
                </TextField>
                <FormControlLabel control={<Switch checked={Boolean(u.is_active)} disabled={busy || u.id === currentUser.id}
                  onChange={e => updateUser(u, { is_active: e.target.checked })} />} label="Active" />
                <Button size="small" disabled={busy} onClick={() => { setResetFor(u); setNewPassword(""); }}>Reset Password</Button>
              </Stack>
            </Paper>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose} disabled={busy}>Close</Button></DialogActions>
      <Dialog open={Boolean(resetFor)} onClose={() => !busy && setResetFor(null)} fullWidth maxWidth="xs">
        <Box component="form" onSubmit={resetPassword}>
          <DialogTitle>Reset password: {resetFor?.username}</DialogTitle>
          <DialogContent>
            <TextField fullWidth autoFocus margin="dense" label="New password (12+ characters)" type="password"
              value={newPassword} onChange={e => setNewPassword(e.target.value)} required
              inputProps={{ minLength: 12, maxLength: 256 }} autoComplete="new-password" />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setResetFor(null)} disabled={busy}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={busy}>Reset</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Dialog>
  );
}

function App() {
  const [activeTab, setActiveTab] = useState(0);
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  useEffect(() => {
    let cancelled = false;
    api.get("/auth/me")
      .then(({ data }) => {
        if (!cancelled) {
          setCsrfToken(data.csrf_token);
          setUser({ id: data.id, username: data.username, role: data.role });
        }
      })
      .catch(() => {
        if (!cancelled) { setCsrfToken(null); setUser(null); }
      })
      .finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, []);
  async function handleLogin(event) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const { data } = await api.post("/auth/login", { username, password });
      setCsrfToken(data.csrf_token); setUser(data.user); setPassword("");
    } catch (err) {
      setError(err.response?.status === 429
        ? "Too many attempts. Please wait before trying again."
        : "Login failed. Check your credentials and try again.");
    } finally { setBusy(false); }
  }
  async function handleLogout() {
    setError(""); setBusy(true);
    try {
      await api.post("/auth/logout");
      setCsrfToken(null); setUser(null); setActiveTab(0); setManageOpen(false);
    } catch { setError("Logout could not be confirmed. Please try again."); }
    finally { setBusy(false); }
  }
  if (checking) return <Box sx={{ display: "flex", justifyContent: "center", mt: 10 }}><CircularProgress /></Box>;
  if (!user) return (
    <Paper component="form" onSubmit={handleLogin} sx={{ maxWidth: 380, mx: "auto", mt: 8, p: 4 }}>
      <Stack spacing={2}>
        <Typography variant="h5">Finance Tracker Sign In</Typography>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField label="Username" value={username} required autoComplete="username" onChange={e => setUsername(e.target.value)} />
        <TextField label="Password" type="password" value={password} required autoComplete="current-password" onChange={e => setPassword(e.target.value)} />
        <Button variant="contained" type="submit" disabled={busy}>Sign In</Button>
      </Stack>
    </Paper>
  );
  return (
    <Box>
      <Box sx={{ borderBottom: 1, borderColor: "divider", px: 2, pt: 1,
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
        <Tabs value={activeTab} onChange={(_, value) => setActiveTab(value)} aria-label="Tracker navigation"
          sx={{ "& .MuiTab-root": { color: "#b0bec5", fontWeight: "bold", fontSize: "1rem" },
            "& .MuiTab-root.Mui-selected": { color: "#2196f3" },
            "& .MuiTabs-indicator": { backgroundColor: "#2196f3", height: 3 } }}>
          <Tab label="Finance Tracker" id="tracker-tab-0" aria-controls="tracker-panel-0" />
          <Tab label="NetWorth Tracker" id="tracker-tab-1" aria-controls="tracker-panel-1" />
        </Tabs>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="body2">{user.username} ({user.role})</Typography>
          {user.role === "admin" && <Button onClick={() => setManageOpen(true)}>Manage Users</Button>}
          <Button onClick={handleLogout} disabled={busy}>Log Out</Button>
        </Stack>
      </Box>
      {error && <Alert severity="error">{error}</Alert>}
      <Box role="tabpanel" id="tracker-panel-0" aria-labelledby="tracker-tab-0" hidden={activeTab !== 0}>
        <FinanceTracker userRole={user.role} />
      </Box>
      <Box role="tabpanel" id="tracker-panel-1" aria-labelledby="tracker-tab-1" hidden={activeTab !== 1}>
        <NetWorthTracker userRole={user.role} />
      </Box>
      {manageOpen && user.role === "admin" && <ManageUsers currentUser={user} onClose={() => setManageOpen(false)} />}
    </Box>
  );
}
export default App;
