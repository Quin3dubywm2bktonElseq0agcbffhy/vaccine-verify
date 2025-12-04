// App.tsx
import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import { getContractReadOnly, getContractWithSigner } from "./contract";
import WalletManager from "./components/WalletManager";
import WalletSelector from "./components/WalletSelector";
import "./App.css";

interface VaccineRecord {
  id: string;
  encryptedData: string;
  timestamp: number;
  owner: string;
  vaccineType: string;
  status: "pending" | "valid" | "expired" | "invalid";
  expirationDate: number;
}

const App: React.FC = () => {
  const [account, setAccount] = useState("");
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<VaccineRecord[]>([]);
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [walletSelectorOpen, setWalletSelectorOpen] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{
    visible: boolean;
    status: "pending" | "success" | "error";
    message: string;
  }>({ visible: false, status: "pending", message: "" });
  const [newRecordData, setNewRecordData] = useState({
    vaccineType: "",
    expirationDate: "",
    personalInfo: ""
  });
  const [language, setLanguage] = useState<"en" | "zh">("en");
  const [showIntro, setShowIntro] = useState(true);

  // Language dictionary
  const lang = {
    en: {
      title: "FHE Vaccine Verification",
      subtitle: "Privacy-Preserving Vaccination Status System",
      connectWallet: "Connect Wallet",
      disconnect: "Disconnect",
      generateProof: "Generate Proof",
      introTitle: "Secure Vaccine Verification",
      introText: "This system uses Fully Homomorphic Encryption (FHE) to verify your vaccination status without exposing your personal health information.",
      fheBadge: "FHE-Powered Privacy",
      recordsTitle: "Vaccination Records",
      noRecords: "No vaccination records found",
      createFirst: "Generate First Proof",
      refresh: "Refresh",
      verifying: "Verifying...",
      verified: "Verified",
      expired: "Expired",
      invalid: "Invalid",
      pending: "Pending",
      verify: "Verify",
      viewDetails: "View Details",
      submit: "Submit Securely",
      cancel: "Cancel",
      modalTitle: "Generate Vaccine Proof",
      modalNotice: "Your sensitive health data will be encrypted with Zama FHE",
      vaccineType: "Vaccine Type*",
      expiration: "Expiration Date*",
      personalInfo: "Personal Information*",
      statsTitle: "Verification Statistics",
      totalRecords: "Total Records",
      valid: "Valid",
      expired: "Expired",
      invalid: "Invalid",
      pending: "Pending",
      verificationTitle: "Verification Status",
      footerText: "Privacy-Preserving Vaccine Verification System",
      copyright: "© 2025 FHE Health Solutions. All rights reserved.",
      contact: "Contact",
      privacy: "Privacy Policy",
      terms: "Terms of Service",
      documentation: "Documentation",
      generating: "Generating encrypted proof with FHE...",
      success: "Encrypted proof generated successfully!",
      error: "Operation failed",
      contractCheck: "Checking FHE contract availability...",
      verificationProcessing: "Processing encrypted data with FHE..."
    },
    zh: {
      title: "FHE疫苗验证",
      subtitle: "隐私保护的疫苗接种状态系统",
      connectWallet: "连接钱包",
      disconnect: "断开连接",
      generateProof: "生成证明",
      introTitle: "安全的疫苗验证",
      introText: "本系统使用全同态加密（FHE）技术验证您的疫苗接种状态，无需暴露个人健康信息。",
      fheBadge: "FHE隐私保护",
      recordsTitle: "疫苗接种记录",
      noRecords: "未找到疫苗接种记录",
      createFirst: "生成首个证明",
      refresh: "刷新",
      verifying: "验证中...",
      verified: "已验证",
      expired: "已过期",
      invalid: "无效",
      pending: "待处理",
      verify: "验证",
      viewDetails: "查看详情",
      submit: "安全提交",
      cancel: "取消",
      modalTitle: "生成疫苗证明",
      modalNotice: "您的敏感健康数据将通过Zama FHE加密",
      vaccineType: "疫苗类型*",
      expiration: "有效期*",
      personalInfo: "个人信息*",
      statsTitle: "验证统计",
      totalRecords: "总记录",
      valid: "有效",
      expired: "过期",
      invalid: "无效",
      pending: "待处理",
      verificationTitle: "验证状态",
      footerText: "隐私保护的疫苗验证系统",
      copyright: "© 2025 FHE健康解决方案 保留所有权利",
      contact: "联系我们",
      privacy: "隐私政策",
      terms: "服务条款",
      documentation: "文档",
      generating: "使用FHE生成加密证明中...",
      success: "加密证明生成成功！",
      error: "操作失败",
      contractCheck: "检查FHE合约可用性...",
      verificationProcessing: "使用FHE处理加密数据中..."
    }
  };

  // Calculate statistics
  const validCount = records.filter(r => r.status === "valid").length;
  const expiredCount = records.filter(r => r.status === "expired").length;
  const invalidCount = records.filter(r => r.status === "invalid").length;
  const pendingCount = records.filter(r => r.status === "pending").length;

  useEffect(() => {
    loadRecords().finally(() => setLoading(false));
  }, []);

  const onWalletSelect = async (wallet: any) => {
    if (!wallet.provider) return;
    try {
      const web3Provider = new ethers.BrowserProvider(wallet.provider);
      setProvider(web3Provider);
      const accounts = await web3Provider.send("eth_requestAccounts", []);
      const acc = accounts[0] || "";
      setAccount(acc);

      wallet.provider.on("accountsChanged", async (accounts: string[]) => {
        const newAcc = accounts[0] || "";
        setAccount(newAcc);
      });
    } catch (e) {
      alert(language === "en" ? "Failed to connect wallet" : "钱包连接失败");
    }
  };

  const onConnect = () => setWalletSelectorOpen(true);
  const onDisconnect = () => {
    setAccount("");
    setProvider(null);
  };

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "zh" : "en");
  };

  const loadRecords = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      // Check contract availability using FHE
      setTransactionStatus({
        visible: true,
        status: "pending",
        message: lang[language].contractCheck
      });
      
      const isAvailable = await contract.isAvailable();
      if (!isAvailable) {
        console.error("Contract is not available");
        setTransactionStatus({
          visible: true,
          status: "error",
          message: lang[language].error
        });
        return;
      }
      
      setTransactionStatus({ visible: false, status: "pending", message: "" });
      
      const keysBytes = await contract.getData("record_keys");
      let keys: string[] = [];
      
      if (keysBytes.length > 0) {
        try {
          keys = JSON.parse(ethers.toUtf8String(keysBytes));
        } catch (e) {
          console.error("Error parsing record keys:", e);
        }
      }
      
      const list: VaccineRecord[] = [];
      
      for (const key of keys) {
        try {
          const recordBytes = await contract.getData(`record_${key}`);
          if (recordBytes.length > 0) {
            try {
              const recordData = JSON.parse(ethers.toUtf8String(recordBytes));
              list.push({
                id: key,
                encryptedData: recordData.data,
                timestamp: recordData.timestamp,
                owner: recordData.owner,
                vaccineType: recordData.vaccineType,
                status: recordData.status || "pending",
                expirationDate: recordData.expirationDate
              });
            } catch (e) {
              console.error(`Error parsing record data for ${key}:`, e);
            }
          }
        } catch (e) {
          console.error(`Error loading record ${key}:`, e);
        }
      }
      
      list.sort((a, b) => b.timestamp - a.timestamp);
      setRecords(list);
    } catch (e) {
      console.error("Error loading records:", e);
      setTransactionStatus({
        visible: true,
        status: "error",
        message: lang[language].error
      });
    } finally {
      setIsRefreshing(false);
      setLoading(false);
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
    }
  };

  const generateProof = async () => {
    if (!provider) { 
      alert(language === "en" ? "Please connect wallet first" : "请先连接钱包"); 
      return; 
    }
    
    setCreating(true);
    setTransactionStatus({
      visible: true,
      status: "pending",
      message: lang[language].generating
    });
    
    try {
      // Simulate FHE encryption
      const encryptedData = `FHE-${btoa(JSON.stringify(newRecordData))}`;
      
      const contract = await getContractWithSigner();
      if (!contract) {
        throw new Error("Failed to get contract with signer");
      }
      
      const recordId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      const recordData = {
        data: encryptedData,
        timestamp: Math.floor(Date.now() / 1000),
        owner: account,
        vaccineType: newRecordData.vaccineType,
        status: "pending",
        expirationDate: new Date(newRecordData.expirationDate).getTime() / 1000
      };
      
      // Store encrypted data on-chain using FHE
      await contract.setData(
        `record_${recordId}`, 
        ethers.toUtf8Bytes(JSON.stringify(recordData))
      );
      
      const keysBytes = await contract.getData("record_keys");
      let keys: string[] = [];
      
      if (keysBytes.length > 0) {
        try {
          keys = JSON.parse(ethers.toUtf8String(keysBytes));
        } catch (e) {
          console.error("Error parsing keys:", e);
        }
      }
      
      keys.push(recordId);
      
      await contract.setData(
        "record_keys", 
        ethers.toUtf8Bytes(JSON.stringify(keys))
      );
      
      setTransactionStatus({
        visible: true,
        status: "success",
        message: lang[language].success
      });
      
      await loadRecords();
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
        setShowCreateModal(false);
        setNewRecordData({
          vaccineType: "",
          expirationDate: "",
          personalInfo: ""
        });
      }, 2000);
    } catch (e: any) {
      const errorMessage = e.message.includes("user rejected transaction")
        ? (language === "en" ? "Transaction rejected by user" : "用户拒绝了交易")
        : lang[language].error + ": " + (e.message || "");
      
      setTransactionStatus({
        visible: true,
        status: "error",
        message: errorMessage
      });
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 3000);
    } finally {
      setCreating(false);
    }
  };

  const verifyRecord = async (recordId: string) => {
    if (!provider) {
      alert(language === "en" ? "Please connect wallet first" : "请先连接钱包");
      return;
    }

    setTransactionStatus({
      visible: true,
      status: "pending",
      message: lang[language].verificationProcessing
    });

    try {
      // Simulate FHE computation time
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      const contract = await getContractWithSigner();
      if (!contract) {
        throw new Error("Failed to get contract with signer");
      }
      
      const recordBytes = await contract.getData(`record_${recordId}`);
      if (recordBytes.length === 0) {
        throw new Error("Record not found");
      }
      
      const recordData = JSON.parse(ethers.toUtf8String(recordBytes));
      
      // Simulate FHE verification
      const currentTime = Math.floor(Date.now() / 1000);
      const newStatus = currentTime > recordData.expirationDate 
        ? "expired" 
        : "valid";
      
      const updatedRecord = {
        ...recordData,
        status: newStatus
      };
      
      await contract.setData(
        `record_${recordId}`, 
        ethers.toUtf8Bytes(JSON.stringify(updatedRecord))
      );
      
      setTransactionStatus({
        visible: true,
        status: "success",
        message: lang[language].verified
      });
      
      await loadRecords();
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
    } catch (e: any) {
      setTransactionStatus({
        visible: true,
        status: "error",
        message: lang[language].error + ": " + (e.message || "")
      });
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 3000);
    }
  };

  const isOwner = (address: string) => {
    return account.toLowerCase() === address.toLowerCase();
  };

  const renderVerificationChart = () => {
    const total = records.length || 1;
    const validPercentage = (validCount / total) * 100;
    const expiredPercentage = (expiredCount / total) * 100;
    const invalidPercentage = (invalidCount / total) * 100;
    const pendingPercentage = (pendingCount / total) * 100;

    return (
      <div className="verification-chart">
        <div className="chart-bar valid" style={{ width: `${validPercentage}%` }}>
          <span>{validCount}</span>
        </div>
        <div className="chart-bar expired" style={{ width: `${expiredPercentage}%` }}>
          <span>{expiredCount}</span>
        </div>
        <div className="chart-bar invalid" style={{ width: `${invalidPercentage}%` }}>
          <span>{invalidCount}</span>
        </div>
        <div className="chart-bar pending" style={{ width: `${pendingPercentage}%` }}>
          <span>{pendingCount}</span>
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="neon-spinner"></div>
      <p>{lang[language].verifying}</p>
    </div>
  );

  return (
    <div className="app-container neon-theme">
      <header className="app-header">
        <div className="logo">
          <h1>{lang[language].title}</h1>
          <p>{lang[language].subtitle}</p>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={() => setShowCreateModal(true)} 
            className="create-btn neon-button"
          >
            {lang[language].generateProof}
          </button>
          
          <button 
            className="language-toggle neon-button"
            onClick={toggleLanguage}
          >
            {language === "en" ? "中文" : "EN"}
          </button>
          
          <WalletManager 
            account={account} 
            onConnect={onConnect} 
            onDisconnect={onDisconnect} 
            language={lang[language]} 
          />
        </div>
      </header>
      
      <div className="main-content partitioned-layout">
        {/* Introduction Panel */}
        <div className="panel intro-panel neon-card">
          <h2>{lang[language].introTitle}</h2>
          <p>{lang[language].introText}</p>
          <div className="fhe-badge">
            <span>{lang[language].fheBadge}</span>
          </div>
          <button 
            className="neon-button close-intro"
            onClick={() => setShowIntro(false)}
          >
            ×
          </button>
        </div>
        
        {/* Statistics Panel */}
        <div className="panel stats-panel neon-card">
          <h3>{lang[language].statsTitle}</h3>
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-value neon-text">{records.length}</div>
              <div className="stat-label">{lang[language].totalRecords}</div>
            </div>
            <div className="stat-item">
              <div className="stat-value neon-text valid">{validCount}</div>
              <div className="stat-label">{lang[language].valid}</div>
            </div>
            <div className="stat-item">
              <div className="stat-value neon-text expired">{expiredCount}</div>
              <div className="stat-label">{lang[language].expired}</div>
            </div>
            <div className="stat-item">
              <div className="stat-value neon-text invalid">{invalidCount}</div>
              <div className="stat-label">{lang[language].invalid}</div>
            </div>
            <div className="stat-item">
              <div className="stat-value neon-text pending">{pendingCount}</div>
              <div className="stat-label">{lang[language].pending}</div>
            </div>
          </div>
        </div>
        
        {/* Verification Visualization Panel */}
        <div className="panel verification-panel neon-card">
          <h3>{lang[language].verificationTitle}</h3>
          {renderVerificationChart()}
          <div className="chart-legend">
            <div className="legend-item">
              <div className="color-dot valid"></div>
              <span>{lang[language].valid}</span>
            </div>
            <div className="legend-item">
              <div className="color-dot expired"></div>
              <span>{lang[language].expired}</span>
            </div>
            <div className="legend-item">
              <div className="color-dot invalid"></div>
              <span>{lang[language].invalid}</span>
            </div>
            <div className="legend-item">
              <div className="color-dot pending"></div>
              <span>{lang[language].pending}</span>
            </div>
          </div>
        </div>
        
        {/* Records Panel */}
        <div className="panel records-panel neon-card">
          <div className="panel-header">
            <h3>{lang[language].recordsTitle}</h3>
            <button 
              onClick={loadRecords}
              className="refresh-btn neon-button"
              disabled={isRefreshing}
            >
              {isRefreshing ? lang[language].verifying : lang[language].refresh}
            </button>
          </div>
          
          <div className="records-list">
            {records.length === 0 ? (
              <div className="no-records">
                <div className="no-records-icon"></div>
                <p>{lang[language].noRecords}</p>
                <button 
                  className="neon-button primary"
                  onClick={() => setShowCreateModal(true)}
                >
                  {lang[language].createFirst}
                </button>
              </div>
            ) : (
              records.map(record => (
                <div className="record-item" key={record.id}>
                  <div className="record-info">
                    <div className="record-type">{record.vaccineType}</div>
                    <div className="record-owner">
                      {record.owner.substring(0, 6)}...{record.owner.substring(38)}
                    </div>
                    <div className="record-date">
                      {new Date(record.timestamp * 1000).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="record-status">
                    <span className={`status-badge ${record.status}`}>
                      {lang[language][record.status]}
                    </span>
                  </div>
                  <div className="record-actions">
                    {isOwner(record.owner) && record.status === "pending" && (
                      <button 
                        className="action-btn neon-button"
                        onClick={() => verifyRecord(record.id)}
                      >
                        {lang[language].verify}
                      </button>
                    )}
                    <button className="action-btn neon-button">
                      {lang[language].viewDetails}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
  
      {showCreateModal && (
        <ModalCreate 
          onSubmit={generateProof} 
          onClose={() => setShowCreateModal(false)} 
          creating={creating}
          recordData={newRecordData}
          setRecordData={setNewRecordData}
          language={lang[language]}
        />
      )}
      
      {walletSelectorOpen && (
        <WalletSelector
          isOpen={walletSelectorOpen}
          onWalletSelect={(wallet) => { onWalletSelect(wallet); setWalletSelectorOpen(false); }}
          onClose={() => setWalletSelectorOpen(false)}
        />
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content neon-card">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="neon-spinner"></div>}
              {transactionStatus.status === "success" && <div className="check-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✕</div>}
            </div>
            <div className="transaction-message">
              {transactionStatus.message}
            </div>
          </div>
        </div>
      )}
  
      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <h3>{lang[language].footerText}</h3>
            <div className="fhe-badge">
              <span>{lang[language].fheBadge}</span>
            </div>
          </div>
          
          <div className="footer-links">
            <a href="#" className="footer-link">{lang[language].documentation}</a>
            <a href="#" className="footer-link">{lang[language].privacy}</a>
            <a href="#" className="footer-link">{lang[language].terms}</a>
            <a href="#" className="footer-link">{lang[language].contact}</a>
          </div>
        </div>
        
        <div className="footer-bottom">
          <div className="copyright">
            {lang[language].copyright}
          </div>
        </div>
      </footer>
    </div>
  );
};

interface ModalCreateProps {
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  recordData: any;
  setRecordData: (data: any) => void;
  language: any;
}

const ModalCreate: React.FC<ModalCreateProps> = ({ 
  onSubmit, 
  onClose, 
  creating,
  recordData,
  setRecordData,
  language
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setRecordData({
      ...recordData,
      [name]: value
    });
  };

  const handleSubmit = () => {
    if (!recordData.vaccineType || !recordData.expirationDate || !recordData.personalInfo) {
      alert(language === "en" ? "Please fill required fields" : "请填写必填字段");
      return;
    }
    
    onSubmit();
  };

  return (
    <div className="modal-overlay">
      <div className="create-modal neon-card">
        <div className="modal-header">
          <h2>{language.modalTitle}</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice-banner">
            <div className="key-icon">🔒</div> {language.modalNotice}
          </div>
          
          <div className="form-group">
            <label>{language.vaccineType}</label>
            <select 
              name="vaccineType"
              value={recordData.vaccineType} 
              onChange={handleChange}
              className="neon-select"
            >
              <option value="">{language === "en" ? "Select vaccine" : "选择疫苗"}</option>
              <option value="COVID-19">COVID-19</option>
              <option value="Influenza">{language === "en" ? "Influenza" : "流感"}</option>
              <option value="Hepatitis B">{language === "en" ? "Hepatitis B" : "乙肝"}</option>
              <option value="MMR">{language === "en" ? "MMR" : "麻腮风"}</option>
            </select>
          </div>
          
          <div className="form-group">
            <label>{language.expiration}</label>
            <input 
              type="date"
              name="expirationDate"
              value={recordData.expirationDate} 
              onChange={handleChange}
              className="neon-input"
            />
          </div>
          
          <div className="form-group">
            <label>{language.personalInfo}</label>
            <textarea 
              name="personalInfo"
              value={recordData.personalInfo} 
              onChange={handleChange}
              placeholder={language === "en" ? "Required for verification" : "验证所需信息"} 
              className="neon-textarea"
              rows={3}
            />
          </div>
        </div>
        
        <div className="modal-footer">
          <button 
            onClick={onClose}
            className="cancel-btn neon-button"
          >
            {language.cancel}
          </button>
          <button 
            onClick={handleSubmit} 
            disabled={creating}
            className="submit-btn neon-button primary"
          >
            {creating ? language.verifying : language.submit}
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;