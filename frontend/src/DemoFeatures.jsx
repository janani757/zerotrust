import { useState } from "react";

const records = [
  { id:"D-101", patient:"Patient Sample A", type:"Consultation", diagnosis:"Seasonal respiratory infection", date:"20 Dec 2026", status:"Reviewed" },
  { id:"D-102", patient:"Patient Sample B", type:"Lab Report", diagnosis:"Routine blood panel — demo range", date:"19 Dec 2026", status:"Reviewed" },
  { id:"D-103", patient:"Patient Sample A", type:"Prescription", diagnosis:"Supportive care plan", date:"18 Dec 2026", status:"Active" }
];

const assignments = [
  { id:"AS-01", staff:"Dr. Maya Raman", patient:"Patient Sample A" },
  { id:"AS-02", staff:"Nurse Arun", patient:"Patient Sample B" }
];

const initialAlerts = [
  { id:"TH-01", user:"Demo Nurse", score:82, severity:"HIGH", reason:"Unusual access frequency (simulated)" },
  { id:"TH-02", user:"Demo Doctor", score:34, severity:"LOW", reason:"New device context (simulated)" }
];

const initialAudit = [
  { id:"AU-104", event:"LOGIN_SUCCESS", actor:"Recruiter Demo", result:"ALLOW", hash:"a91c...72fd" },
  { id:"AU-103", event:"RECORD_VIEW", actor:"Dr. Maya Raman", result:"ALLOW", hash:"b208...19ac" },
  { id:"AU-102", event:"DEVICE_CHECK", actor:"Nurse Arun", result:"ALLOW", hash:"c7e1...4b10" }
];

export default function DemoFeatures({ page }) {
  const [alerts,setAlerts] = useState(initialAlerts);
  const [audit,setAudit] = useState(initialAudit);
  const [device,setDevice] = useState(false);
  const [grant,setGrant] = useState(false);
  const [scans,setScans] = useState(0);
  const [result,setResult] = useState(null);
  const [message,setMessage] = useState("Demo mode: all actions are simulated locally.");

  const table = (headers, rows) => (
    <div className="table-wrap">
      <table>
        <thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );

  const panel = (title,description,content) => (
    <section className="panel large-panel">
      <div className="notice">RECRUITER DEMO · SYNTHETIC DATA ONLY</div>
      <h2>{title}</h2><p>{description}</p>{content}
      <p className="notice">{message}</p>
    </section>
  );

  if(page==="overview") return panel("TrustCare Demo Dashboard","Zero Trust Healthcare Security Platform — sample workspace.",<>
    <div className="stat-grid">
      <div className="stat-card"><span>SAMPLE RECORDS</span><strong className="stat-value">3</strong></div>
      <div className="stat-card"><span>ASSIGNMENTS</span><strong className="stat-value">2</strong></div>
      <div className="stat-card"><span>THREAT ALERTS</span><strong className="stat-value">{alerts.length}</strong></div>
      <div className="stat-card"><span>DEMO SCANS</span><strong className="stat-value">{scans}</strong></div>
    </div>
    <h3>Available demo modules</h3>
    <ul>
      <li>Dashboard and overview</li><li>Device trust and access evaluation</li>
      <li>Medical records</li><li>Clinical assignments</li>
      <li>Threat detection simulation</li><li>Emergency break-glass simulation</li>
      <li>Audit chain sample viewer</li><li>Demo user directory</li>
    </ul>
  </>);

  if(page==="security") return panel("Device Trust & Zero Trust Access","Evaluate a synthetic access request.",<>
    <h3>Demo workstation</h3>
    <p>Status: <strong>{device?"TRUSTED — SIMULATED":"NOT REGISTERED"}</strong></p>
    <button className="outline-button" onClick={()=>{setDevice(true);setMessage("Demo device registered in local UI state.");}}>Register demo device</button>
    <hr/>
    <button className="primary-button" onClick={()=>{setResult({identity:"Recruiter Demo",device:device?"Trusted":"Unregistered",decision:"ALLOW",trust_score:91,mode:"SIMULATION"});setMessage("Synthetic policy evaluation completed locally.");}}>Evaluate sample access</button>
    {result && <pre className="result-json">{JSON.stringify(result,null,2)}</pre>}
  </>);

  if(page==="records") return panel("Synthetic Medical Records","Fictional sample records. Read-only demonstration.",<>
    {table(["ID","PATIENT","TYPE","DIAGNOSIS","DATE","STATUS"],records.map(r=>[r.id,r.patient,r.type,r.diagnosis,r.date,r.status]))}
    <p>Record creation, editing and deletion are disabled in demo mode.</p>
  </>);

  if(page==="assignments") return panel("Clinical Assignments","Synthetic clinician-to-patient assignments.",<>
    {table(["ID","CLINICIAN","SAMPLE PATIENT"],assignments.map(a=>[a.id,a.staff,a.patient]))}
    <p>Production assignments are not accessed.</p>
  </>);

  if(page==="threats") return panel("Threat Detection Simulation","Illustrative alerts only. No production AI scan is triggered.",<>
    <div className="stat-grid">
      <div className="stat-card"><span>ALERTS</span><strong className="stat-value">{alerts.length}</strong></div>
      <div className="stat-card"><span>HIGH RISK</span><strong className="stat-value">{alerts.filter(a=>a.severity==="HIGH").length}</strong></div>
      <div className="stat-card"><span>SCANS</span><strong className="stat-value">{scans}</strong></div>
    </div>
    <button className="primary-button" onClick={()=>{setScans(n=>n+1);setAlerts(a=>[...a,{id:"TH-"+String(a.length+1).padStart(2,"0"),user:"Demo Service",score:57,severity:"MEDIUM",reason:"Unusual request pattern (simulated)"}]);setMessage("Simulated scan completed; synthetic alert added.");}}>Run simulated threat scan</button>
    {table(["ALERT","USER","SCORE","SEVERITY","REASON"],alerts.map(a=>[a.id,a.user,a.score,a.severity,a.reason]))}
  </>);

  if(page==="emergency") return panel("Emergency Break-Glass Simulation","Demonstrate emergency access without accessing real patient records.",<>
    <p>Scenario: urgent access request for Patient Sample A.</p>
    <button className="primary-button" onClick={()=>{setGrant(true);setAudit(a=>[{id:"AU-DEMO",event:"BREAK_GLASS_REQUEST",actor:"Recruiter Demo",result:"SIMULATED",hash:"demo-only"},...a]);setMessage("Simulated emergency grant created. No real grant was issued.");}}>Simulate emergency access</button>
    <div className="stat-card"><span>DEMO GRANT</span><strong className="stat-value">{grant?"ACTIVE — SIMULATED":"NOT REQUESTED"}</strong></div>
    {grant && <button className="outline-button" onClick={()=>{setGrant(false);setMessage("Simulated grant revoked.");}}>Revoke simulated grant</button>}
  </>);

  if(page==="audit") return panel("Audit Chain Demo Viewer","Illustrative sample events and shortened hashes; not production audit data.",<>
    {table(["EVENT ID","EVENT","ACTOR","DECISION","HASH"],audit.map(a=>[a.id,a.event,a.actor,a.result,a.hash]))}
    <button className="outline-button" onClick={()=>{setResult({valid:true,entries:audit.length,mode:"illustrative simulation"});setMessage("Sample verification completed. This is not a production cryptographic verification.");}}>Verify sample chain</button>
    {result && <pre className="result-json">{JSON.stringify(result,null,2)}</pre>}
  </>);

  if(page==="users") return panel("Demo User Directory","Fictional identities only. No production user API is called.",<>
    {table(["DEMO ID","NAME","ROLE","STATUS"],[
      ["DU-01","Dr. Maya Raman","Doctor","Active"],
      ["DU-02","Nurse Arun","Nurse","Active"],
      ["DU-03","Patient Sample A","Patient","Active"],
      ["DU-04","Recruiter Demo","Demo Viewer","Active"]
    ])}
    <p>User creation, role changes and deletion are disabled.</p>
  </>);

  if(page==="settings") return panel("Demo Settings","This is an isolated recruiter demonstration session.",<>
    <p>Environment: Local demo state</p>
    <p>Data source: Fictional sample data</p>
    <p>Production database: Not accessed by demo modules</p>
    <p>Permissions: Read-only sample workspace with simulated actions</p>
  </>);

  return panel("Demo module","This module is available in the recruiter demo.",<p>Sample-only workspace.</p>);
}
