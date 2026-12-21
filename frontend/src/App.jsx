import { useEffect, useState } from "react";
import {
  Activity, ShieldCheck, Users, HeartPulse, LockKeyhole,
  LayoutDashboard, FileText, Settings, LogOut, Bell,
  Search, Menu, X, ArrowUpRight, UserRound, Clock,
  ShieldAlert, Stethoscope, RefreshCw, ChevronRight
} from "lucide-react";

import {
  loginUser, registerPatient, getCurrentUser,
  getSystemHealth, getUsers, logoutUser,
  getMedicalRecords, getAssignments, getThreatSummary,
  getAdminSetupStatus, setupInitialAdmin, recoverAdminAccount, createManagedUser,
  registerStaff, getStaffRequests, approveStaffRequest, rejectStaffRequest
} from "./api";

import "./index.css";
import AdvancedFeatures from "./AdvancedFeatures";
import DemoFeatures from "./DemoFeatures";

const roleLabels = {
  admin: "System Administrator",
  doctor: "Medical Doctor",
  nurse: "Nursing Staff",
  patient: "Patient",
};

function App() {
  const [user, setUser] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [page, setPage] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState("checking");
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [users, setUsers] = useState([]);
  const [staffRequests, setStaffRequests] = useState([]);
  const [authMode, setAuthMode] = useState("login");
  const [selectedRole, setSelectedRole] = useState("patient");
  const [authBusy, setAuthBusy] = useState(false);
  const [adminSetupAvailable, setAdminSetupAvailable] = useState(false);
  const [createUserBusy, setCreateUserBusy] = useState(false);
  const [createUserMessage, setCreateUserMessage] = useState("");
  const [dashboardData, setDashboardData] = useState({
    records: 0, users: 0, assignments: 0, alerts: 0
  });
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardUpdated, setDashboardUpdated] = useState(null);

  function enterRecruiterDemo() {
    localStorage.setItem("zt_demo_session", "true");
    localStorage.removeItem("zt_access_token");

    setDemoMode(true);
    setUser({
      id: "recruiter-demo",
      full_name: "Recruiter Demo",
      email: "demo@trustcare.local",
      role: "demo",
      is_active: true
    });
    setPage("overview");
    setError("");
  }
  async function refreshHealth() {
    if (demoMode || localStorage.getItem("zt_demo_session") === "true") {
      setHealth("online");
      return;
    }
    try {
      await getSystemHealth();
      setHealth("online");
    } catch {
      setHealth("offline");
    }
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      if (localStorage.getItem("zt_demo_session") === "true") {
        if (active) {
          setDemoMode(true);
          setUser({
            id: "recruiter-demo",
            full_name: "Recruiter Demo",
            email: "demo@trustcare.local",
            role: "demo",
            is_active: true
          });
          setPage("overview");
          setHealth("online");
          setLoading(false);
        }
        return;
      }
      await refreshHealth();
      try {
        const setup = await getAdminSetupStatus();
        if (active) setAdminSetupAvailable(setup.setup_available);
      } catch { if (active) setAdminSetupAvailable(false); }

      if (localStorage.getItem("zt_access_token")) {
        try {
          const current = await getCurrentUser();
          if (active) setUser(current);
        } catch {
          localStorage.removeItem("zt_access_token");
        }
      }

      if (active) setLoading(false);
    }

    initialize();
    const timer = setInterval(refreshHealth, 30000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setAuthBusy(true);

    const form = new FormData(e.currentTarget);

    try {
      await loginUser(form.get("email"), form.get("password"));
      const current = await getCurrentUser();

      if (current.role !== selectedRole) {
        localStorage.removeItem("zt_access_token");
        setError(`This account belongs to the ${roleLabels[current.role] || current.role} role. Please select the correct role.`);
        return;
      }

      setUser(current);
      setPage("overview");
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to connect to the server.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleAdminSetup(e) {
    e.preventDefault();
    setError("");
    setAuthBusy(true);
    const form = new FormData(e.currentTarget);

    try {
      const response = await setupInitialAdmin({
        setup_key: form.get("setup_key"),
        full_name: form.get("full_name"),
        email: form.get("email"),
        password: form.get("password"),
      });
      localStorage.setItem("zt_access_token", response.access_token);
      const current = await getCurrentUser();
      setUser(current);
      setAdminSetupAvailable(false);
      setPage("overview");
    } catch (err) {
      setError(err.response?.data?.detail || "Administrator setup failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleAdminRecovery(e) {
    e.preventDefault();
    setError("");
    setAuthBusy(true);
    const form = new FormData(e.currentTarget);

    try {
      const response = await recoverAdminAccount({
        recovery_key: form.get("recovery_key"),
        full_name: form.get("full_name"),
        email: form.get("email"),
        password: form.get("password"),
      });
      localStorage.setItem("zt_access_token", response.access_token);
      const current = await getCurrentUser();
      setUser(current);
      setAuthMode("login");
      setPage("overview");
    } catch (err) {
      setError(err.response?.data?.detail || "Administrator recovery failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setCreateUserBusy(true);
    setCreateUserMessage("");
    const form = new FormData(e.currentTarget);

    try {
      await createManagedUser({
        full_name: form.get("full_name"),
        email: form.get("email"),
        password: form.get("password"),
        role: form.get("role"),
      });
      setCreateUserMessage("Account created successfully.");
      e.currentTarget.reset();
      await loadUsers();
    } catch (err) {
      setCreateUserMessage(err.response?.data?.detail || "Could not create account.");
    } finally {
      setCreateUserBusy(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError("");
    setAuthBusy(true);

    const form = new FormData(e.currentTarget);

    try {
      await registerPatient({
        full_name: form.get("full_name"),
        email: form.get("email"),
        password: form.get("password"),
      });

      setAuthMode("login");
      setError("Account created. Please sign in.");
    } catch (err) {
      setError(err.response?.data?.detail || "Registration failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleStaffRegister(e) {
    e.preventDefault();
    setError("");
    setAuthBusy(true);

    const form = new FormData(e.currentTarget);

    try {
      await registerStaff({
        full_name: form.get("full_name"),
        email: form.get("email"),
        password: form.get("password"),
        role: selectedRole,
      });

      setAuthMode("login");
      setError("Registration request submitted. Please wait for Admin approval before signing in.");
    } catch (err) {
      setError(err.response?.data?.detail || "Staff registration request failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleStaffReview(id, action) {
    setCreateUserMessage("");

    try {
      const result = action === "approve"
        ? await approveStaffRequest(id)
        : await rejectStaffRequest(id);

      setCreateUserMessage(result.message || "Request updated.");
      await Promise.all([loadUsers(), loadStaffRequests()]);
    } catch (err) {
      setCreateUserMessage(err.response?.data?.detail || "Could not update staff request.");
    }
  }

  async function handleLogout() {
    if (demoMode || localStorage.getItem("zt_demo_session") === "true") {
      localStorage.removeItem("zt_demo_session");
      setDemoMode(false);
      setUser(null);
      setPage("overview");
      setError("");
      return;
    }

    await logoutUser();
    setUser(null);
    setPage("overview");
    setError("");
  }

  async function loadUsers() {
    setError("");
    try {
      const data = await getUsers();
      setUsers(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not load users.");
    }
  }

  async function loadStaffRequests() {
    try {
      const data = await getStaffRequests();
      setStaffRequests(data);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not load staff registration requests.");
    }
  }

  useEffect(() => {
    if (user?.role === "admin" && page === "users") {
      loadUsers();
      loadStaffRequests();
    }
  }, [user, page]);

  async function loadDashboard() {
    if (demoMode || localStorage.getItem("zt_demo_session") === "true") return;
    if (!user) return;

    setDashboardLoading(true);
    const role = user.role;

    try {
      // Every role receives only records allowed by the backend.
      const recordsPromise = getMedicalRecords();
      const results = await Promise.allSettled([recordsPromise]);

      const next = {
        records: results[0].status === "fulfilled" && Array.isArray(results[0].value)
          ? results[0].value.length : null,
        users: null,
        assignments: null,
        alerts: null
      };

      if (role === "admin") {
        const adminResults = await Promise.allSettled([
          getUsers(),
          getAssignments(),
          getThreatSummary()
        ]);

        if (adminResults[0].status === "fulfilled" && Array.isArray(adminResults[0].value)) {
          next.users = adminResults[0].value.length;
        }
        if (adminResults[1].status === "fulfilled" && Array.isArray(adminResults[1].value)) {
          next.assignments = adminResults[1].value.length;
        }
        if (adminResults[2].status === "fulfilled") {
          next.alerts = Number(adminResults[2].value?.total_alerts ?? 0);
        }
      }

      setDashboardData(next);
      setDashboardUpdated(new Date());
    } finally {
      setDashboardLoading(false);
    }
  }

  useEffect(() => {
    if (user && !demoMode && page === "overview") {
      loadDashboard();
    }
  }, [user, page, demoMode]);

  if (loading) {
    return <div className="loading-screen"><div className="loader" /> Securing your session...</div>;
  }

  if (!user) {
    return (
      <div className="auth-page">
        <div className="auth-decoration">
          <div className="auth-brand"><ShieldCheck size={27}/> TRUSTCARE <span>SECURITY</span></div>
          <div className="auth-message">
            <div className="eyebrow"><span className="pulse"/> ZERO TRUST HEALTHCARE</div>
            <h1>Healthcare deserves<br/>a higher level of <em>trust.</em></h1>
            <p>Intelligent access control and security monitoring for modern healthcare information systems.</p>
            <div className="auth-features">
              <span><ShieldCheck size={16}/> Identity verification</span>
              <span><LockKeyhole size={16}/> Protected medical access</span>
              <span><Activity size={16}/> Security monitoring</span>
            </div>
          </div>
          <div className="auth-foot">SECURE ACCESS | CONTROLLED IDENTITY | PATIENT PRIVACY</div>
        </div>

        <div className="auth-form-side">
          <form className="auth-card" onSubmit={
            authMode === "login" ? handleLogin :
            authMode === "setup" ? handleAdminSetup :
            authMode === "admin-recovery" ? handleAdminRecovery :
            authMode === "staff-register" ? handleStaffRegister : handleRegister
          }>
            <div className="mobile-brand"><ShieldCheck/> TRUSTCARE</div>
            <div className="eyebrow">SECURE PORTAL</div>
            <h2>{
              authMode === "setup" || authMode === "admin-recovery" ? "Create administrator account" :
              authMode === "register" ? "Create patient account" :
              authMode === "staff-register" ? `Request ${selectedRole} account` :
              `${selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)} Sign in`
            }</h2>
            <p className="muted">{
              authMode === "setup" ? "Create the first administrator account for this installation." :
              authMode === "admin-recovery" ? "Create a replacement administrator using the private server recovery key." :
              authMode === "register" ? "Register for a patient account." :
              authMode === "staff-register" ? "Submit your details for administrator review. Access starts after approval." :
              `Sign in to your ${selectedRole} workspace.`
            }</p>

            {authMode === "login" && (
              <div className="role-picker">
                <div className="role-picker-heading">SELECT YOUR ACCESS ROLE</div>
                <div className="role-grid">
                  {[
                    { id: "patient", label: "Patient", description: "Personal health access", icon: UserRound },
                    { id: "doctor", label: "Doctor", description: "Clinical workspace", icon: Stethoscope },
                    { id: "nurse", label: "Nurse", description: "Patient care access", icon: HeartPulse },
                    { id: "admin", label: "Admin", description: "System administration", icon: ShieldCheck },
                  ].map(({ id, label, description, icon: Icon }) => (
                    <button
                      type="button"
                      key={id}
                      className={`role-option ${selectedRole === id ? "selected" : ""}`}
                      aria-pressed={selectedRole === id}
                      onClick={() => { setSelectedRole(id); setError(""); setAuthMode(id === "admin" && adminSetupAvailable ? "setup" : "login"); }}
                    >
                      <Icon size={19} />
                      <span className="role-option-text">
                        <strong>{label}</strong>
                        <small>{description}</small>
                      </span>
                      <span className="role-check"></span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(authMode === "register" || authMode === "setup" || authMode === "admin-recovery" || authMode === "staff-register") && (
              <label>Full name<input name="full_name" placeholder="Your full name" required minLength="2"/></label>
            )}

            {authMode === "setup" && <label>One-time setup key<input name="setup_key" type="password" placeholder="Enter private setup key" minLength="16" required autoComplete="off"/></label>}
            {authMode === "admin-recovery" && <label>Administrator recovery key<input name="recovery_key" type="password" placeholder="Enter private recovery key" minLength="32" required autoComplete="off"/></label>}
            <label>Email address<input name="email" type="email" placeholder="name@example.com" required/></label>
            <label>Password<input name="password" type="password" placeholder="Enter your password" minLength={authMode === "admin-recovery" || authMode === "setup" ? "12" : "8"} required/></label>

          {error && <div className="notice">{error}</div>}

            <button className="primary-button" disabled={authBusy}>
              {authBusy ? "Please wait..." :
                authMode === "login" ? "Sign in securely" :
                authMode === "setup" || authMode === "admin-recovery" ? "Create administrator account" :
                authMode === "staff-register" ? "Submit registration request" :
                "Create patient account"}
              <ArrowUpRight size={17}/>
            </button>

            {authMode === "login" && (
              <button type="button" className="outline-button"
                style={{width:"100%",marginTop:"14px"}}
                onClick={enterRecruiterDemo}>
                Explore Recruiter Demo <ArrowUpRight size={17}/>
              </button>
            )}

            {selectedRole === "patient" && (<div className="auth-switch">
              {authMode === "register" ? "Already registered?" : "Want patient registration?"}
              <button type="button" onClick={() => {setAuthMode(authMode === "register" ? "login" : "register");setError("");}}>
                {authMode === "register" ? "Sign in" : "Create patient account"}
              </button>
            </div>)}
            {(selectedRole === "doctor" || selectedRole === "nurse") && authMode === "login" && (
              <div className="auth-switch">
                Need a staff account?
                <button type="button" onClick={() => { setAuthMode("staff-register"); setError(""); }}>
                  Request {selectedRole} access
                </button>
              </div>
            )}

            {authMode === "staff-register" && (
              <div className="auth-switch">
                Already submitted or have an account?
                <button type="button" onClick={() => { setAuthMode("login"); setError(""); }}>
                  Back to sign in
                </button>
              </div>
            )}

            {adminSetupAvailable && selectedRole === "admin" && authMode === "login" && <div className="auth-switch">
              First-time installation? <button type="button" onClick={() => {setAuthMode("setup");setError("");}}>Set up administrator</button>
            </div>}
            {authMode === "admin-recovery" && <div className="auth-switch">
              <button type="button" onClick={() => {setAuthMode("login");setError("");}}>Back to sign in</button>
            </div>}
            {authMode === "setup" && <div className="auth-switch">
              <button type="button" onClick={() => {setAuthMode("login");setError("");}}>Back to sign in</button>
            </div>}
            <div className="secure-note"><LockKeyhole size={14}/> Protected authentication | JWT session</div>
          </form>
        </div>
      </div>
    );
  }

  const isAdmin = user.role === "admin";

  const navigation = demoMode ? [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "security", label: "Security Center", icon: ShieldCheck },
    { id: "records", label: "Medical Records", icon: FileText },
    { id: "assignments", label: "Clinical Assignments", icon: Stethoscope },
    { id: "threats", label: "AI Threat Detection", icon: ShieldAlert },
    { id: "emergency", label: "Emergency Access", icon: ShieldAlert },
    { id: "audit", label: "Audit Chain", icon: FileText },
    { id: "users", label: "User Management", icon: Users },
    { id: "settings", label: "Account Settings", icon: Settings },
  ] : [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "security", label: "Security Center", icon: ShieldCheck },
    { id: "records", label: "Medical Records", icon: FileText },
    ...(isAdmin ? [{ id: "assignments", label: "Clinical Assignments", icon: Stethoscope }, { id: "threats", label: "AI Threat Detection", icon: ShieldAlert }, { id: "audit", label: "Audit Chain", icon: FileText }] : []),
    ...(["doctor", "nurse", "admin"].includes(user.role) ? [{ id: "emergency", label: "Emergency Access", icon: ShieldAlert }] : []),
    ...(isAdmin ? [{ id: "users", label: "User Management", icon: Users }] : []),
    { id: "settings", label: "Account Settings", icon: Settings },
  ];

  const pageTitle = {
    overview: "Overview",
    security: "Security Center",
    records: "Medical Records",
    assignments: "Clinical Assignments",
    threats: "AI Threat Detection",
    emergency: "Emergency Access",
    audit: "Audit Chain",
    users: "User Management",
    settings: "Account Settings",
  };

  return (
    <div className="app-shell">
      {menuOpen && <div className="mobile-overlay" onClick={() => setMenuOpen(false)}/>}
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand"><span className="brand-icon"><ShieldCheck/></span><span>TRUSTCARE<small>HEALTH SECURITY</small></span><button className="mobile-close" onClick={()=>setMenuOpen(false)}><X/></button></div>
        <div className="side-label">WORKSPACE</div>
        <nav>
          {navigation.map(item => (
            <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={()=>{setPage(item.id);setMenuOpen(false);}}>
              <item.icon size={18}/><span>{item.label}</span>{page === item.id && <ChevronRight size={15}/>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="protection-card"><ShieldCheck size={20}/><strong>Zero Trust Active</strong><small>Identity-based access controls</small></div>
          <button className="logout-button" onClick={handleLogout}><LogOut size={17}/> Sign out</button>
          <div className="side-version">TRUSTCARE PLATFORM | V2.0</div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="menu-toggle" onClick={()=>setMenuOpen(true)}><Menu/></button>
          <div className="breadcrumb">Workspace <ChevronRight size={14}/> <strong>{pageTitle[page]}</strong></div>
          <div className="topbar-right">
            <div className={`connection ${health}`}><span/> API {health === "online" ? "Connected" : health === "offline" ? "Offline" : "Checking"}</div>
            {user.role === "admin" && <button className="icon-button" title="Open AI threat alerts" aria-label="Open AI threat alerts" onClick={() => setPage("threats")}><Bell size={18}/></button>}
            <div className="avatar">{user.full_name?.charAt(0)?.toUpperCase()}</div>
          </div>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div><div className="eyebrow">SECURE HEALTHCARE WORKSPACE</div><h1>{pageTitle[page]}</h1><p>Welcome back, {user.full_name}. Your access is governed by your assigned role.</p></div>
            <div className="date-chip"><Clock size={15}/> {new Date().toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"})}</div>
          </div>

          {demoMode && (
            <div className="panel" style={{marginBottom:"18px",border:"1px solid #d6a84b"}}>
              <strong>RECRUITER DEMO MODE - SIMULATED</strong>
              <p>Fictional sample data only. Demo actions do not access or modify production patient records.</p>
            </div>
          )}
          {demoMode && <DemoFeatures page={page} />}

          {error && <div className="notice">{error}<button onClick={()=>setError("")}>Dismiss</button></div>}

          {!demoMode && page === "overview" && <>
            <div className="stat-grid">
              <div className="stat-card"><div className="stat-top"><span>ACCOUNT STATUS</span><ShieldCheck/></div><strong className="stat-value">Active</strong><small>Authenticated account</small></div>
              <div className="stat-card"><div className="stat-top"><span>ACCESS ROLE</span><Users/></div><strong className="stat-value">{user.role.toUpperCase()}</strong><small>{roleLabels[user.role]}</small></div>
              <div className="stat-card"><div className="stat-top"><span>API CONNECTION</span><Activity/></div><strong className="stat-value">{health === "online" ? "Online" : "Offline"}</strong><small>Live backend health check</small></div>
              <div className="stat-card"><div className="stat-top"><span>IDENTITY</span><LockKeyhole/></div><strong className="stat-value">Verified</strong><small>Authenticated session</small></div>
              <div className="stat-card"><div className="stat-top"><span>ACCESSIBLE RECORDS</span><FileText/></div><strong className="stat-value">{dashboardLoading ? "..." : dashboardData.records ?? "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â"}</strong><small>{user.role === "patient" ? "Your medical records" : user.role === "admin" ? "All medical records" : "Assigned patient records"}</small></div>
              {user.role === "admin" && <>
                <div className="stat-card"><div className="stat-top"><span>REGISTERED USERS</span><Users/></div><strong className="stat-value">{dashboardLoading ? "..." : dashboardData.users ?? "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â"}</strong><small>Accounts in the system</small></div>
                <div className="stat-card"><div className="stat-top"><span>CLINICAL ASSIGNMENTS</span><Stethoscope/></div><strong className="stat-value">{dashboardLoading ? "..." : dashboardData.assignments ?? "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â"}</strong><small>Current staff assignments</small></div>
                <div className="stat-card"><div className="stat-top"><span>THREAT ALERTS</span><ShieldAlert/></div><strong className="stat-value">{dashboardLoading ? "..." : dashboardData.alerts ?? "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â"}</strong><small>Detected security alerts</small></div>
              </>}
            </div>
            <div className="section-heading"><div><h2>Security overview</h2><p>{dashboardUpdated ? `Live data refreshed ${dashboardUpdated.toLocaleTimeString("en-IN")}` : "Your account and access information"}</p></div><button className="outline-button" disabled={dashboardLoading} onClick={() => { refreshHealth(); loadDashboard(); }}><RefreshCw size={15}/> {dashboardLoading ? "Refreshing..." : "Refresh dashboard"}</button></div>
            <div className="panel-grid">
              <section className="panel"><div className="panel-icon green"><ShieldCheck/></div><h3>Zero Trust Access</h3><p>Every protected request requires an authenticated identity. Role-based permissions are enforced by the backend.</p><span className="status-tag">AUTHENTICATION ENABLED</span></section>
              <section className="panel"><div className="panel-icon blue"><UserRound/></div><h3>Your account</h3><div className="detail-line"><span>Full name</span><strong>{user.full_name}</strong></div><div className="detail-line"><span>Email</span><strong>{user.email}</strong></div><div className="detail-line"><span>Role</span><strong>{roleLabels[user.role]}</strong></div></section>
            </div>
            <div className="panel security-banner"><ShieldAlert/><div><strong>Security principle: Never trust, always verify.</strong><p>Access to protected healthcare resources must be explicitly authorized.</p></div></div>
          </>}





          {page === "users" && isAdmin && <section className="panel large-panel"><div className="section-heading"><div><h2>Registered users</h2><p>Accounts retrieved from the backend database.</p></div><button className="outline-button" onClick={() => { loadUsers(); loadStaffRequests(); }}><RefreshCw size={15}/> Refresh</button></div>
            <div className="section-heading">
              <div>
                <h2>Staff registration requests</h2>
                <p>Review Doctor and Nurse account applications.</p>
              </div>
              <button className="outline-button" onClick={loadStaffRequests}>
                <RefreshCw size={15}/> Refresh requests
              </button>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>NAME</th>
                    <th>EMAIL</th>
                    <th>ROLE</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {staffRequests.map(request => (
                    <tr key={request.id}>
                      <td>{request.full_name}</td>
                      <td>{request.email}</td>
                      <td><span className="role-pill">{request.role}</span></td>
                      <td>{request.status}</td>
                      <td>
                        {request.status === "pending" ? (
                          <>
                            <button
                              type="button"
                              className="outline-button"
                              onClick={() => handleStaffReview(request.id, "approve")}
                            >Approve</button>
                            {" "}
                            <button
                              type="button"
                              className="outline-button"
                              onClick={() => handleStaffReview(request.id, "reject")}
                            >Reject</button>
                          </>
                        ) : "Reviewed"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {staffRequests.length === 0 && (
                <p className="muted">No staff registration requests yet.</p>
              )}
            </div>

            <h3>Create a new account</h3>
            <form className="user-create-form" onSubmit={handleCreateUser}>
              <label>Full name<input name="full_name" required minLength="2" maxLength="120" placeholder="Full name"/></label>
              <label>Email address<input name="email" type="email" required placeholder="user@example.com"/></label>
              <label>Temporary password<input name="password" type="password" required minLength="8" maxLength="128" placeholder="At least 8 characters"/></label>
              <label>Account role<select name="role" required><option value="patient">Patient</option><option value="doctor">Doctor</option><option value="nurse">Nurse</option><option value="admin">Administrator</option></select></label>
              <button className="primary-button" disabled={createUserBusy}>{createUserBusy ? "Creating..." : "Create account"} <ArrowUpRight size={16}/></button>
            </form>
            {createUserMessage && <div className="notice">{createUserMessage}</div>}
            <div className="table-wrap"><table><thead><tr><th>USER</th><th>EMAIL</th><th>ROLE</th><th>STATUS</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td>{u.full_name}</td><td>{u.email}</td><td><span className="role-pill">{u.role}</span></td><td>{u.is_active ? "Active" : "Inactive"}</td></tr>)}</tbody></table>{users.length===0 && <p className="muted">No users found.</p>}</div></section>}

          {!demoMode && page === "settings" && <section className="panel large-panel"><div className="panel-icon blue"><Settings/></div><h2>Account Settings</h2><div className="detail-line"><span>Name</span><strong>{user.full_name}</strong></div><div className="detail-line"><span>Email</span><strong>{user.email}</strong></div><div className="detail-line"><span>Role</span><strong>{roleLabels[user.role]}</strong></div><button className="outline-button" onClick={handleLogout}><LogOut size={15}/> Sign out</button></section>}

          {!demoMode && ["security", "records", "assignments", "threats", "emergency", "audit"].includes(page) && <AdvancedFeatures page={page} user={user} />}
          <footer className="footer">TRUSTCARE ZERO TRUST HEALTHCARE PLATFORM <span>SECURE ACCESS ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· PATIENT PRIVACY</span></footer>
        </div>
      </main>
    </div>
  );
}

export default App;










