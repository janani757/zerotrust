import { useState } from "react";

const initialRecords = [
  { id: "D-101", patient: "Patient Sample A", type: "Consultation", diagnosis: "Seasonal respiratory infection", date: "20 Dec 2026", status: "Reviewed" },
  { id: "D-102", patient: "Patient Sample B", type: "Lab Report", diagnosis: "Routine blood panel — within demo range", date: "19 Dec 2026", status: "Reviewed" },
  { id: "D-103", patient: "Patient Sample A", type: "Prescription", diagnosis: "Supportive care plan", date: "18 Dec 2026", status: "Active" },
];
const initialAlerts = [
  { id: "TH-01", user: "Demo Nurse", score: 82, severity: "HIGH", reason: "Unusual access frequency (simulated)" },
  { id: "TH-02", user: "Demo Doctor", score: 34, severity: "LOW", reason: "New device context (simulated)" },
];
const assignments = [
  { id: "AS-01", staff: "Dr. Maya Raman", patient: "Patient Sample A" },
  { id: "AS-02", staff: "Nurse Arun", patient: "Patient Sample B" },
];
const auditRows = [
  { id: "AU-104", event: "LOGIN_SUCCESS", actor: "Recruiter Demo", result: "ALLOW", hash: "a91c…72fd" },
  { id: "AU-103", event: "RECORD_VIEW", actor: "Dr. Maya Raman", result: "ALLOW", hash: "b208…19ac" },
  { id: "AU-102", event: "DEVICE_CHECK", actor: "Nurse Arun", result: "ALLOW", hash: "c7e1…4b10" },
];
export default function DemoFeatures({ page }) {
  const [records] = useState(initialRecords);
  const [alerts, setAlerts] = useState(initialAlerts);
  const [events, setEvents] = useState(auditRows);
  const [message, setMessage] = useState("Demo environment: actions are simulated and do not contact the production database.");
  const [decision, setDecision] = useState(null);
  const [grant, setGrant] = useState(false);
  const [device, setDevice] = useState(false);
  const [scanCount, setScanCount] = useState(0);
  const panel = (title, description, children) => <section className="panel large-panel"><h2>{title}</h2><p>{description}</p>{children}</section>;
  const table = (heads, rows) => <div className="table-wrap"><table><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
  const note = () => <div className="notice">{message}</div>;
  if (page === "security") return panel("Device Trust & Zero Trust Access","Explore device trust and policy decisions using synthetic demo identities.",<>
    <h3>Trusted device</h3><p>Browser device: Recruiter Demo Workstation</p><span className="status-tag">{device ? "TRUSTED (SIMULATED)" : "NOT REGISTERED"}</span><p><button className="outline-button" onClick={()=>{setDevice(true);setMessage("Demo device registered in local UI state only.");}}>Register demo device</button></p>
    <hr/><h3>Zero Trust policy evaluation</h3><button className="primary-button feature-button" onClick={()=>{setDecision({action:"READ medical-record:D-101",identity:"Verified demo identity",device:device?"Trusted":"Unregistered",decision:"ALLOW",trust_score:91,reason:"Synthetic policy preview"});setMessage("Policy evaluated locally; no backend request was made.");}}>Evaluate sample access request</button>
    {decision && <pre className="result-json">{JSON.stringify(decision,null,2)}</pre>}{note()}
  </>);
  if (page === "records") return panel("Synthetic Medical Records","All records below are fictional and created only for recruiter demonstration.",<>
    {table(["ID","PATIENT","TYPE","DIAGNOSIS","DATE","STATUS"],records.map(r=>[r.id,r.patient,r.type,r.diagnosis,r.date,r.status]))}
    <div className="notice">Read-only demo: viewing sample records is enabled; create, edit and delete are disabled.</div>
  </>);
  if (page === "assignments") return panel("Clinical Assignments","Sample staff-to-patient assignments. Changes are disabled in demo mode.",<>
    {table(["ASSIGNMENT","CLINICIAN","SAMPLE PATIENT"],assignments.map(a=>[a.id,a.staff,a.patient]))}
    <div className="notice">Two synthetic assignments loaded. No real user or patient accounts are accessed.</div>
  </>);
  if (page === "threats") return panel("AI Threat Detection — Demo Simulation","Illustrative threat events; the production AI scan is not triggered from this demo.",<>
    <div className="stat-grid"><div className="stat-card"><span>TOTAL ALERTS</span><strong className="stat-value">{alerts.length}</strong></div><div className="stat-card"><span>HIGH</span><strong className="stat-value">{alerts.filter(a=>a.severity==="HIGH").length}</strong></div><div className="stat-card"><span>SCANS RUN</span><strong className="stat-value">{scanCount}</strong></div></div>
    <button className="primary-button feature-button" onClick={()=>{setScanCount(n=>n+1);setAlerts(a=>[...a,{id:"TH-"+String(a.length+1).padStart(2,"0"),user:"Demo Service",score:57,severity:"MEDIUM",reason:"Unusual request pattern (simulated)"}]);setMessage("Simulated scan completed. A synthetic alert was added locally.");}}>Run simulated threat scan</button>
    {table(["ALERT","USER","RISK SCORE","SEVERITY","REASON"],alerts.map(a=>[a.id,a.user,a.score,a.severity,a.reason]))}{note()}
  </>);
  if (page === "emergency") return panel("Emergency Break-Glass — Simulation","Demonstrate the emergency access lifecycle without granting access to real medical records.",<>
    <p>Scenario: urgent access request for Patient Sample A.</p><button className="primary-button feature-button" onClick={()=>{setGrant(true);setEvents(e=>[{id:"AU-"+(105+e.length),event:"DEMO_BREAK_GLASS_REQUEST",actor:"Recruiter Demo",result:"SIMULATED",hash:"demo-only"},...e]);setMessage("Simulated 15-minute emergency grant created. No backend grant or patient data access occurred.");}}>Simulate emergency access request</button>
    <div className="stat-card"><span>DEMO GRANT STATUS</span><strong className="stat-value">{grant?"ACTIVE — SIMULATED":"NOT REQUESTED"}</strong><small>Demo only; no actual access token issued</small></div>
    {grant && <button className="outline-button" onClick={()=>{setGrant(false);setMessage("Simulated emergency grant revoked.");}}>Revoke simulated grant</button>}{note()}
  </>);
  if (page === "audit") return panel("Tamper-Evident Audit Chain — Demo View","Illustrative audit entries with shortened sample hashes. No production audit records are exposed.",<>
    {table(["EVENT ID","EVENT","ACTOR","DECISION","HASH"],events.map(a=>[a.id,a.event,a.actor,a.result,a.hash]))}
    <button className="outline-button" onClick={()=>{setMessage("Demo chain verification passed for the static sample entries (illustrative only).");setDecision({valid:true,entries:events.length,mode:"simulation"});}}>Verify sample hash chain</button>
    {decision && <pre className="result-json">{JSON.stringify(decision,null,2)}</pre>}{note()}
  </>);
  return panel("Demo module","This module is available in the recruiter demo.",<p>Sample-only workspace.</p>);
}
