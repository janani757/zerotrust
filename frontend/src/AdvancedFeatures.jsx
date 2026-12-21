import { useEffect, useState } from "react";
import {
  getMfaStatus, setupMfa, verifyMfa, registerTrustedDevice,
  evaluateAccess, getMedicalRecords, createMedicalRecord, updateMedicalRecord,
  getAssignments, createAssignment, deleteAssignment,
  scanThreats, getThreatSummary, getThreatAlerts, getUserThreatProfile,
  requestBreakGlass, getBreakGlassRecords, revokeBreakGlass,
  getBreakGlassGrants, syncAuditChain, verifyAuditChain,
  getAuditChain, getSecurityAudit, getUsers
} from "./api";

export default function AdvancedFeatures({ page, user }) {
  const [data, setData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [result, setResult] = useState(null);
  const [mfa, setMfa] = useState(false);
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [riskUserId, setRiskUserId] = useState("");
  const [riskProfile, setRiskProfile] = useState(null);


  function showError(err) {
    setMessage(err.response?.data?.detail || err.message || "Request failed");
  }

  async function run(fn) {
    setBusy(true);
    setMessage("");
    try {
      const value = await fn();
      setResult(value);
      return value;
    } catch (err) {
      showError(err);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function load() {
    setMessage("");
    try {
      if (page === "security") {
        const status = await getMfaStatus();
        setMfa(status.enabled);
      } else if (page === "records") {
        setData(await getMedicalRecords());
      } else if (page === "assignments") {
        const [a, u] = await Promise.all([getAssignments(), getUsers()]);
        setData(a);
        setSummary(u);
      } else if (page === "threats") {
        const [s, a] = await Promise.all([getThreatSummary(), getThreatAlerts()]);
        setSummary(s);
        setData(a);
      } else if (page === "emergency") {
        if (user.role === "admin") setData(await getBreakGlassGrants());
      } else if (page === "audit") {
        const [chain, logs] = await Promise.all([getAuditChain(), getSecurityAudit()]);
        setData(chain);
        setSummary(logs);
      }
    } catch (err) {
      showError(err);
    }
  }

  useEffect(() => {
    setData([]);
    setSummary(null);
    setResult(null);
    setSecret("");
    load();
  }, [page]);

  function formSubmit(fn) {
    return async (e) => {
      e.preventDefault();
      const formElement = e.currentTarget;
      const form = new FormData(formElement);
      await run(() => fn(form));
      formElement.reset();
      await load();
    };
  }

  const panel = (title, description, children) => (
    <section className="panel large-panel">
      <h2>{title}</h2>
      <p>{description}</p>
      {children}
    </section>
  );

  const input = (name, label, type = "text", required = true) => (
    <label className="feature-label">{label}
      <input name={name} type={type} required={required} />
    </label>
  );

  const button = (text, onClick, disabled = busy) => (
    <button className="primary-button feature-button" type="button"
      disabled={disabled} onClick={onClick}>
      {busy ? "Please wait..." : text}
    </button>
  );

  const table = (headers, rows) => (
    <div className="table-wrap">
      <table>
        <thead><tr>{headers.map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.length ? rows : <tr><td colSpan={headers.length}>No data available.</td></tr>}</tbody>
      </table>
    </div>
  );

  return (
    <div className="advanced-feature">
      {message && <div className="notice">{message}</div>}

      {page === "security" && panel(
        "Device Trust & Zero Trust Access",
        "Register trusted devices and preview Zero Trust access decisions.",
        <>
          <h3>Trusted Device Registration</h3>
          <p className="muted">
            Register this browser as a trusted device for your account.
          </p>
          <form onSubmit={async e => {
            e.preventDefault();
            const formElement = e.currentTarget;
            const form = new FormData(formElement);
            const response = await run(() =>
              registerTrustedDevice(
                String(form.get("deviceLabel") || "My device")
              )
            );
            if (response) {
              setMessage("Trusted device registered successfully.");
              formElement.reset();
            }
          }}>
            {input("deviceLabel", "Device name")}
            <button className="outline-button" type="submit" disabled={busy}>
              {busy ? "Registering..." : "Register Trusted Device"}
            </button>
          </form>

          <hr/>
          <h3>Zero Trust policy preview</h3>
          <form onSubmit={async e => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            await run(() => evaluateAccess({
              action: f.get("action"),
              resource: f.get("resource"),
              resource_owner_id: Number(f.get("owner")) || null
            }));
          }}>
            <label className="feature-label">Action
              <select name="action"><option value="read">Read</option><option value="write">Write</option><option value="delete">Delete</option></select>
            </label>
            {input("resource", "Resource name")}
            {input("owner", "Resource owner user ID", "number", false)}
            <button className="outline-button">Evaluate access</button>
          </form>
          {result && <pre className="result-json">{JSON.stringify(result, null, 2)}</pre>}
          <p className="muted">Policy preview only: medical endpoints still perform their own ownership and assignment checks.</p>
        </>
      )}

      {page === "records" && panel(
        "Medical Records",
        "Records returned by the backend for your authenticated role and permissions.",
        <>
          {table(["ID", "PATIENT", "TITLE", "TYPE", "DIAGNOSIS", "CREATED", "ACTION"], data.map(r =>
            <tr key={r.id}>
              <td>{r.id}</td><td>{r.patient_id}</td><td>{r.title}</td>
              <td>{r.record_type}</td><td>{r.diagnosis || "â€”"}</td>
              <td>{r.created_at ? new Date(r.created_at).toLocaleString() : "â€”"}</td>
              <td><button type="button" className="outline-button" onClick={() => setSelectedRecord(r)}>View</button>
              {["admin", "doctor", "nurse"].includes(user.role) &&
                <button type="button" className="outline-button" onClick={() => setSelectedRecord(r)}>Edit</button>}
              </td>
            </tr>
          ))}

          {selectedRecord && <section className="panel">
            <h3>Medical record #{selectedRecord.id}</h3>
            <p><strong>Patient ID:</strong> {selectedRecord.patient_id}</p>
            <p><strong>Title:</strong> {selectedRecord.title}</p>
            <p><strong>Type:</strong> {selectedRecord.record_type}</p>
            <p><strong>Diagnosis:</strong> {selectedRecord.diagnosis || "â€”"}</p>
            <p><strong>Clinical notes:</strong> {selectedRecord.notes || "â€”"}</p>
            <p><strong>Treatment:</strong> {selectedRecord.treatment || "â€”"}</p>
            <button type="button" className="outline-button" onClick={() => setSelectedRecord(null)}>Close details</button>

            {["admin", "doctor", "nurse"].includes(user.role) && <>
              <hr/><h3>Update medical record</h3>
              <form onSubmit={async e => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const updated = await run(() => updateMedicalRecord(selectedRecord.id, {
                  title: f.get("edit_title"),
                  record_type: f.get("edit_record_type"),
                  diagnosis: f.get("edit_diagnosis") || null,
                  notes: f.get("edit_notes") || null,
                  treatment: f.get("edit_treatment") || null
                }));
                if (updated) {
                  setSelectedRecord(updated);
                  await load();
                  setMessage("Medical record updated successfully.");
                }
              }}>
                <label className="feature-label">Title
                  <input name="edit_title" defaultValue={selectedRecord.title} required minLength={2} maxLength={200}/>
                </label>
                <label className="feature-label">Record type
                  <input name="edit_record_type" defaultValue={selectedRecord.record_type} required minLength={2} maxLength={80}/>
                </label>
                <label className="feature-label">Diagnosis
                  <textarea name="edit_diagnosis" defaultValue={selectedRecord.diagnosis || ""}/>
                </label>
                <label className="feature-label">Clinical notes
                  <textarea name="edit_notes" defaultValue={selectedRecord.notes || ""}/>
                </label>
                <label className="feature-label">Treatment
                  <textarea name="edit_treatment" defaultValue={selectedRecord.treatment || ""}/>
                </label>
                <button className="primary-button feature-button" disabled={busy}>Save changes</button>
              </form>
            </>}
          </section>}
          {["admin", "doctor", "nurse"].includes(user.role) && <>
            <hr/><h3>Create medical record</h3>
            <form onSubmit={formSubmit(f => createMedicalRecord({
              patient_id: Number(f.get("patient_id")),
              title: f.get("title"),
              record_type: f.get("record_type"),
              diagnosis: f.get("diagnosis") || null,
              notes: f.get("notes") || null,
              treatment: f.get("treatment") || null
            }))}>
              {input("patient_id", "Patient user ID", "number")}
              {input("title", "Record title")}
              {input("record_type", "Record type")}
              {input("diagnosis", "Diagnosis", "text", false)}
              {input("notes", "Clinical notes", "text", false)}
              {input("treatment", "Treatment", "text", false)}
              <button className="primary-button feature-button" disabled={busy}>Create record</button>
            </form>
          </>}
          <button className="outline-button" onClick={load}>Refresh records</button>
        </>
      )}

      {page === "assignments" && user.role === "admin" && panel(
        "Doctorâ€“Patient Assignments",
        "Only administrators can create or remove clinical assignments.",
        <>
          <form onSubmit={formSubmit(f => createAssignment({
            doctor_user_id: Number(f.get("staff_id")),
            patient_id: Number(f.get("patient_id"))
          }))}>
            {input("staff_id", "Doctor or nurse user ID", "number")}
            {input("patient_id", "Patient user ID", "number")}
            <button className="primary-button feature-button" disabled={busy}>Create assignment</button>
          </form>
          {table(["ID", "STAFF USER", "PATIENT", "ASSIGNED BY", "ACTION"], data.map(a =>
            <tr key={a.id}><td>{a.id}</td><td>{a.doctor_user_id}</td><td>{a.patient_id}</td><td>{a.assigned_by_id}</td><td><button className="outline-button" onClick={async () => { await run(() => deleteAssignment(a.id)); await load(); }}>Remove</button></td></tr>
          ))}
          <p className="muted">Valid user IDs can be checked in User Management. Backend validates staff and patient roles.</p>
        </>
      )}

      {page === "threats" && user.role === "admin" && panel(
        "AI Insider Threat Detection",
        "Isolation Forest analysis of recorded security audit activity. At least 20 events are required.",
        <>
          {summary && <div className="stat-grid">
            <div className="stat-card"><span>TOTAL ALERTS</span><strong className="stat-value">{summary.total_alerts}</strong></div>
            <div className="stat-card"><span>CRITICAL</span><strong className="stat-value">{summary.critical}</strong></div>
            <div className="stat-card"><span>HIGH</span><strong className="stat-value">{summary.high}</strong></div>
            <div className="stat-card"><span>AUDIT EVENTS</span><strong className="stat-value">{summary.audit_events_available}</strong></div>
          </div>}
          {button("Run AI threat scan", async () => { await run(scanThreats); await load(); })}
    <div className="feature-card" style={{ marginTop: "18px", padding: "16px" }}>
      <h3>Individual User Risk Profile</h3>
      <p>View actual audit activity and AI threat alerts for a user.</p>
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
        <input
          type="number"
          min="1"
          placeholder="Enter user ID"
          value={riskUserId}
          onChange={(e) => {
            setRiskUserId(e.target.value);
            setRiskProfile(null);
          }}
        />
        <button
          className="outline-button"
          disabled={!riskUserId || Number(riskUserId) <= 0 || busy}
          onClick={async () => {
            setMessage("");
            setRiskProfile(null);
            setBusy(true);
            try {
              const profile = await getUserThreatProfile(Number(riskUserId));
              setRiskProfile(profile);
            } catch (err) {
              showError(err);
            } finally {
              setBusy(false);
            }
          }}
        >
          View Risk Profile
        </button>
      </div>

      {riskProfile && (
        <div className="stat-grid" style={{ marginTop: "16px" }}>
          <div className="stat-card">
            <span>USER ID / ROLE</span>
            <strong className="stat-value">
              {riskProfile.user_id} / {riskProfile.role}
            </strong>
          </div>
          <div className="stat-card">
            <span>AUDIT EVENTS</span>
            <strong className="stat-value">{riskProfile.audit_events}</strong>
          </div>
          <div className="stat-card">
            <span>DENIED EVENTS</span>
            <strong className="stat-value">{riskProfile.denied_events}</strong>
          </div>
          <div className="stat-card">
            <span>DENIED RATIO</span>
            <strong className="stat-value">
              {Number(riskProfile.denied_ratio || 0).toFixed(2)}
            </strong>
          </div>
          <div className="stat-card">
            <span>THREAT ALERTS</span>
            <strong className="stat-value">{riskProfile.threat_alerts}</strong>
          </div>
          <div className="stat-card">
            <span>LATEST RISK SCORE</span>
            <strong className="stat-value">
              {riskProfile.latest_risk_score ?? "No score"}
            </strong>
          </div>
          <div className="stat-card">
            <span>LATEST SEVERITY</span>
            <strong className="stat-value">
              {riskProfile.latest_severity ?? "No alert"}
            </strong>
          </div>
        </div>
      )}
    </div>

          {table(["ALERT", "USER", "RISK", "SEVERITY", "EXPLANATION", "DETECTED"], data.map(a =>
            <tr key={a.id}><td>{a.id}</td><td>{a.user_id}</td><td>{a.risk_score}</td><td>{a.severity}</td><td>{a.explanation}</td><td>{a.detected_at ? new Date(a.detected_at).toLocaleString() : "â€”"}</td></tr>
          ))}
          <button className="outline-button" onClick={load}>Refresh alerts</button>
        </>
      )}

      {page === "emergency" && panel(
        "Emergency Break-Glass Access",
        user.role === "admin" ? "Administrator review of emergency grants." : "Emergency clinical access is time-limited to 15 minutes and requires a justification.",
        <>
          {["doctor", "nurse"].includes(user.role) && <form onSubmit={formSubmit(f => requestBreakGlass({
            patient_id: Number(f.get("patient_id")),
            reason: f.get("reason"),
            justification: f.get("justification")
          }))}>
            {input("patient_id", "Patient user ID", "number")}
            {input("reason", "Emergency reason")}
            {input("justification", "Clinical justification (minimum 15 characters)")}
            <button className="primary-button feature-button" disabled={busy}>Request emergency access</button>
          </form>}
          {result?.grant_id && <div className="notice">
            Emergency grant #{result.grant_id} created. Expires: {new Date(result.expires_at).toLocaleString()}
            <button className="outline-button" onClick={async () => await run(() => getBreakGlassRecords(result.grant_id))}>Access emergency records</button>
            {result.records && <pre className="result-json">{JSON.stringify(result.records, null, 2)}</pre>}
            <button className="outline-button" onClick={async () => { await run(() => revokeBreakGlass(result.grant_id, "Emergency access no longer required")); await load(); }}>Revoke grant</button>
          </div>}
          {user.role === "admin" && table(
            ["GRANT", "REQUESTER", "PATIENT", "REASON", "CLINICAL JUSTIFICATION", "STATUS", "CREATED", "EXPIRES", "ACTION"],
            data.map(g =>
              <tr key={g.id}>
                <td>{g.id}</td>
                <td>{g.requester_id}</td>
                <td>{g.patient_id}</td>
                <td>{g.reason}</td>
                <td>{g.justification}</td>
                <td>
                  <span className={`status-badge ${g.status === "active" ? "status-active" : "status-inactive"}`}>
                    {g.status}
                  </span>
                </td>
                <td>{g.created_at ? new Date(g.created_at).toLocaleString() : "?"}</td>
                <td>{g.expires_at ? new Date(g.expires_at).toLocaleString() : "?"}</td>
                <td>
                  {g.status === "active" ? (
                    <button
                      className="outline-button"
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        const confirmed = window.confirm(
                          `Revoke emergency grant #${g.id}?`
                        );
                        if (!confirmed) return;
                        await run(() =>
                          revokeBreakGlass(g.id, "Administrator revoked after review")
                        );
                        await load();
                      }}
                    >
                      Revoke
                    </button>
                  ) : "?"}
                </td>
              </tr>
            )
          )}
          {user.role === "admin" && <button className="outline-button" onClick={load}>Refresh grants</button>}
          <p className="muted">Emergency grants are immediately activated by the current backend; retrospective review is required. This is not an approval workflow.</p>
        </>
      )}

      {page === "audit" && user.role === "admin" && panel(
        "Tamper-Evident Audit Chain",
        "Synchronize existing audit events and verify the SHA-256 hash chain.",
        <>
          <div className="feature-actions">
            {button("Sync existing audit events", async () => {
              await run(syncAuditChain);
              await load();
            })}
            {button("Verify hash chain", async () => await run(verifyAuditChain))}
          </div>

          {result && (
            <div className="notice">
              <h3>Latest audit operation result</h3>
              {typeof result.valid === "boolean" && (
                <div className="stat-card">
                  <span>CHAIN INTEGRITY</span>
                  <strong className="stat-value">
                    {result.valid ? "VALID" : "FAILED"}
                  </strong>
                </div>
              )}
              {result.checked_entries !== undefined && <p>Verified entries: {result.checked_entries}</p>}
              {result.failed_entry_id != null && <p>Failed entry ID: {result.failed_entry_id}</p>}
              {result.reason && <p>Details: {result.reason}</p>}
              {result.chain_entries_added !== undefined && <p>New entries added: {result.chain_entries_added}</p>}
              {result.source_events_checked !== undefined && <p>Source events checked: {result.source_events_checked}</p>}
              {result.last_hash && <p>Last verified hash: <code>{result.last_hash}</code></p>}
              <pre className="result-json">{JSON.stringify(result, null, 2)}</pre>
            </div>
          )}

          <h3>Audit chain entries</h3>
          {data?.length ? table(
            ["ID", "SOURCE EVENT", "EVENT", "RESOURCE", "ACTOR", "CREATED", "PREVIOUS HASH", "ENTRY HASH"],
            data.map(a =>
              <tr key={a.id}>
                <td>{a.id}</td>
                <td>{a.source_event_id ?? "—"}</td>
                <td>{a.event_type}</td>
                <td>{a.resource}</td>
                <td>{a.actor_user_id}</td>
                <td>{a.created_at ? new Date(a.created_at).toLocaleString() : "—"}</td>
                <td title={a.previous_hash}>{a.previous_hash?.slice(0, 16) || "—"}...</td>
                <td title={a.entry_hash}>{a.entry_hash?.slice(0, 16) || "—"}...</td>
              </tr>
            )
          ) : <p className="muted">No audit chain entries found. Use Sync to import existing security audit events.</p>}

          <h3>Security audit events</h3>
          {summary?.length ? table(
            ["ID", "USER", "ACTION", "RESOURCE", "DECISION", "SCORE", "REASON"],
            summary.map(a =>
              <tr key={a.id}>
                <td>{a.id}</td>
                <td>{a.user_id}</td>
                <td>{a.action}</td>
                <td>{a.resource}</td>
                <td>{a.decision}</td>
                <td>{a.trust_score}</td>
                <td>{a.reason}</td>
              </tr>
            )
          ) : <p className="muted">No security audit events available.</p>}

          <button className="outline-button" onClick={load}>Refresh audit data</button>
        </>
      )}
    </div>
  );
}

