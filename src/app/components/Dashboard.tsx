// In components/Dashboard.tsx
'use client'
import { useState, useEffect, useRef, FormEvent } from 'react';
// Make sure you have react-icons installed: npm install react-icons
import { FiCopy, FiPlay, FiStopCircle, FiShield, FiAlertTriangle, FiHardDrive } from 'react-icons/fi';

// --- TYPE DEFINITIONS ---
interface ScannedDevice {
  timestamp: string;
  device_name: string;
  mac_address: string;
  rssi: number;
  estimated_distance: string;
}

interface CVE {
  cve_id: string;
  severity: number;
  description: string;
  link: string;
}

interface FullDevice {
  mac_address: string;
  device_name: string;
  manufacturer: string;
  lmp_version: string;
  oui_company: string;
  class: string;
  battery_percentage: number | string;
  uuid: string[];
  security: {
    encryption: string;
    dos_attack_risk: string;
    dos_attack_details: string;
    mac_spoofing_risk: string;
    mac_spoofing_details: string;
    operating_system: string;
    os_version: string;
  };
  cves: CVE[];
}

type SecurityResult = {
  risk: string;
  details: string;
};

// --- MAIN DASHBOARD COMPONENT ---
export default function Dashboard() {
  const [isScanning, setIsScanning] = useState(false);
  const [scannedDevices, setScannedDevices] = useState<ScannedDevice[]>([]);
  const [macInput, setMacInput] = useState('');
  const [selectedDevice, setSelectedDevice] = useState<FullDevice | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisLog, setAnalysisLog] = useState<string[]>([]);
  const [encryptionResult, setEncryptionResult] = useState<SecurityResult | null>(null);
  const [dosResult, setDosResult] = useState<SecurityResult | null>(null);
  const [spoofingResult, setSpoofingResult] = useState<SecurityResult | null>(null);

  const scanIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const analysisTimeoutRef = useRef<NodeJS.Timeout[]>([]);

  useEffect(() => {
    if (isScanning) {
      scanIntervalRef.current = setInterval(async () => {
        try {
          const res = await fetch('/api/scanner?action=scan');
          if (res.ok) {
            const newDevices: ScannedDevice[] = await res.json();
            setScannedDevices(prev => [...newDevices, ...prev].slice(0, 100));
          }
        } catch (err) {
          console.error("Failed to fetch scan data:", err);
          // Optional: Stop scanning on error
          // setIsScanning(false); 
        }
      }, 3000);
    } else {
      if (scanIntervalRef.current) clearInterval(scanIntervalRef.current);
    }
    return () => { if (scanIntervalRef.current) clearInterval(scanIntervalRef.current); };
  }, [isScanning]);
  
  const handleScanToggle = () => {
    setIsScanning(!isScanning);
    if (!isScanning) {
      setScannedDevices([]);
      setSelectedDevice(null);
      setError(null);
      clearAnalysisState();
    }
  };

  const clearAnalysisState = () => {
    analysisTimeoutRef.current.forEach(clearTimeout);
    analysisTimeoutRef.current = [];
    setIsAnalyzing(false);
    setAnalysisLog([]);
    setEncryptionResult(null);
    setDosResult(null);
    setSpoofingResult(null);
  };

  const handleMacSubmit = async (mac: string) => {
    if (!mac || isLoadingDetails) return;
    setIsLoadingDetails(true);
    setSelectedDevice(null);
    setError(null);
    clearAnalysisState();
    setMacInput(mac);

    try {
      const res = await fetch(`/api/scanner?action=details&mac=${mac}`);
      if (res.ok) {
        const deviceDetails: FullDevice = await res.json();
        setSelectedDevice(deviceDetails);
      } else {
        const err = await res.json();
        setError(err.message || `Device with MAC ${mac} not found.`);
      }
    } catch (e) {
      setError("Failed to fetch device details. API might be down.");
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleRunSecurityAnalysis = () => {
    if (!selectedDevice) return;
    clearAnalysisState();
    setIsAnalyzing(true);

    const log = (message: string, delay: number) => {
      analysisTimeoutRef.current.push(setTimeout(() => setAnalysisLog(prev => [...prev, message]), delay));
    };
    
    log(`[${new Date().toLocaleTimeString()}] Initiating security audit for ${selectedDevice.mac_address}...`, 0);
    log(`[${new Date().toLocaleTimeString()}] Module 1: Analyzing encryption protocols...`, 500);
    analysisTimeoutRef.current.push(setTimeout(() => {
      setEncryptionResult({ risk: selectedDevice.security.encryption, details: `Device is using ${selectedDevice.security.encryption} communication.` });
      log(`[${new Date().toLocaleTimeString()}] >> Encryption status confirmed: ${selectedDevice.security.encryption}`, 1500);
    }, 1500));

    log(`[${new Date().toLocaleTimeString()}] Module 2: Simulating DoS resilience test...`, 2000);
    analysisTimeoutRef.current.push(setTimeout(() => {
      setDosResult({ risk: selectedDevice.security.dos_attack_risk, details: selectedDevice.security.dos_attack_details });
      log(`[${new Date().toLocaleTimeString()}] >> DoS risk assessed: ${selectedDevice.security.dos_attack_risk}`, 3000);
    }, 3000));

    log(`[${new Date().toLocaleTimeString()}] Module 3: Verifying OUI and MAC address patterns...`, 3500);
    analysisTimeoutRef.current.push(setTimeout(() => {
      setSpoofingResult({ risk: selectedDevice.security.mac_spoofing_risk, details: selectedDevice.security.mac_spoofing_details });
      log(`[${new Date().toLocaleTimeString()}] >> MAC spoofing analysis complete: ${selectedDevice.security.mac_spoofing_risk}`, 4500);
    }, 4500));
    
    log(`[${new Date().toLocaleTimeString()}] Security audit finished.`, 5000);
    analysisTimeoutRef.current.push(setTimeout(() => setIsAnalyzing(false), 5000));
  };

  const getAlertClassForRisk = (risk: string) => {
    const r = risk?.toLowerCase() || '';
    if (r === 'high' || r === 'unsecure') return "alert-error";
    if (r === 'medium' || r === 'partial') return "alert-warning";
    if (r === 'low' || r === 'secure' || r === 'no mismatch' || r.includes('randomized')) return "alert-success";
    return "alert-info";
  };
  
  const getSeverityBadge = (severity: number) => {
    if (severity >= 9.0) return "badge-error";
    if (severity >= 7.0) return "badge-warning";
    if (severity >= 4.0) return "badge-info";
    return "badge-success";
  };

  return (
    <div data-theme="night" className="p-4 sm:p-6 lg:p-8 bg-base-200 min-h-screen">
      <div className="max-w-7xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold">iot</h1>
          <p className="text-base-content/70">SRMIST </p>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="card bg-base-100 shadow-xl">
            <div className="card-body">
              <div className="card-title flex justify-between items-center">
                <h2>Devices Scan</h2>
                <button onClick={handleScanToggle} className={`btn btn-sm gap-2 ${isScanning ? 'btn-error' : 'btn-primary'}`}>
                  {isScanning ? <><FiStopCircle/> Stop</> : <><FiPlay/> Start</>}
                </button>
              </div>
              <div className="h-96 overflow-y-auto">
                <table className="table table-pin-rows table-sm">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Device Name</th>
                      <th>MAC Address</th>
                      <th>RSSI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scannedDevices.map((device, index) => (
                      <tr key={`${device.mac_address}-${index}`} className="hover cursor-pointer" onClick={() => handleMacSubmit(device.mac_address)}>
                        <td>{device.timestamp}</td>
                        <td>{device.device_name}</td>
                        <td>{device.mac_address}</td>
                        <td>{device.rssi}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                 {isScanning && scannedDevices.length === 0 && <div className="text-center p-8"><span className="loading loading-dots loading-lg"></span><p>Scanning for nearby devices...</p></div>}
              </div>
            </div>
          </div>

          <div className="card bg-base-100 shadow-xl">
            <div className="card-body">
              <h2 className="card-title">Device Details & Security</h2>
              <form onSubmit={(e) => { e.preventDefault(); handleMacSubmit(macInput); }}>
                <div className="form-control">
                  <div className="input-group">
                    <input
                      type="text"
                      value={macInput}
                      onChange={(e) => setMacInput(e.target.value)}
                      placeholder="Enter or select a MAC Address..."
                      className="input input-bordered w-full"
                    />
                    <button type="submit" className="btn btn-square btn-primary">Go</button>
                  </div>
                </div>
              </form>

              {isLoadingDetails && <div className="skeleton h-32 w-full mt-4"></div>}
              {error && <div className="alert alert-error mt-4"><FiAlertTriangle/><span>{error}</span></div>}
              
              {!isLoadingDetails && !selectedDevice && !error && (
                <div className="alert alert-info mt-4"><span>Select a device from the scan list or enter a MAC address to begin analysis.</span></div>
              )}

              {selectedDevice && (
                <div className="mt-4 space-y-6">
                  <div>
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-2xl font-bold">{selectedDevice.device_name}</h3>
                        <div className="flex items-center gap-2 text-base-content/60">
                          <span>{selectedDevice.mac_address}</span>
                          <FiCopy className="cursor-pointer hover:text-primary" onClick={() => navigator.clipboard.writeText(selectedDevice.mac_address)} />
                        </div>
                      </div>
                      <div className="badge badge-outline">{selectedDevice.class}</div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <button onClick={handleRunSecurityAnalysis} className="btn btn-primary w-full" disabled={isAnalyzing}>
                      {isAnalyzing && <span className="loading loading-spinner"></span>}
                      {isAnalyzing ? 'Analyzing...' : 'Run Full Security Analysis'}
                    </button>

                    {analysisLog.length > 0 && (
                      <div className="mockup-code h-40">
                        {analysisLog.map((log, i) => <pre data-prefix="$" key={i}><code>{log}</code></pre>)}
                      </div>
                    )}

                    <div className="space-y-2">
                      {encryptionResult && (
                        <div className={`alert ${getAlertClassForRisk(encryptionResult.risk)}`}>
                          <FiShield size={24} />
                          <div>
                            <h3 className="font-bold">Encryption: {encryptionResult.risk}</h3>
                            <div className="text-xs">{encryptionResult.details}</div>
                          </div>
                        </div>
                      )}
                       {dosResult && (
                        <div className={`alert ${getAlertClassForRisk(dosResult.risk)}`}>
                          <FiAlertTriangle size={24} />
                          <div>
                            <h3 className="font-bold">DoS Risk: {dosResult.risk}</h3>
                            <div className="text-xs">{dosResult.details}</div>
                          </div>
                        </div>
                      )}
                       {spoofingResult && (
                        <div className={`alert ${getAlertClassForRisk(spoofingResult.risk)}`}>
                          <FiHardDrive size={24} />
                          <div>
                            <h3 className="font-bold">MAC Analysis: {spoofingResult.risk}</h3>
                            <div className="text-xs">{spoofingResult.details}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-lg flex items-center gap-2"><FiAlertTriangle /> Known Vulnerabilities (CVEs)</h4>
                    {selectedDevice.cves.length > 0 ? (
                      <ul className="space-y-3 mt-2">
                        {selectedDevice.cves.map(cve => (
                          <li key={cve.cve_id} className="p-3 bg-base-200 rounded-box">
                            <div className="flex justify-between items-center">
                              <a href={`https://www.cve.org/CVERecord?id=${cve.cve_id}`} target="_blank" rel="noopener noreferrer" className="link link-hover font-bold">{cve.cve_id}</a>
                              <div className={`badge ${getSeverityBadge(cve.severity)}`}>Severity: {cve.severity}</div>
                            </div>
                            <p className="text-sm mt-1 text-base-content/80">{cve.description}</p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="alert alert-success mt-2">
                        <FiShield/>
                        <span>No known CVEs found for this device based on current signatures.</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}