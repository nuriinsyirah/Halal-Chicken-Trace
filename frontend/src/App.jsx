import { useState, useEffect } from "react";
import { ethers } from "ethers";
import {
  connectWallet,
  getReadOnlyContract
} from "./contracts/contract";
import "./App.css";
import { QRCodeCanvas } from "qrcode.react";

const roleNames = {
  0: "No Role Assigned",
  1: "Admin",
  2: "Producer",
  3: "Halal Authority",
  4: "Distributor",
  5: "Retailer",
};

function getConsumerVerificationLink(batchId) {
  return `${window.location.origin}/?batchId=${encodeURIComponent(batchId)}`;
}

function App() {
  const [account, setAccount] = useState("");
  const [role, setRole] = useState("");
  const [contract, setContract] = useState(null);

  const [targetAddress, setTargetAddress] = useState("");
  const [selectedRole, setSelectedRole] = useState("2");

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [assigning, setAssigning] = useState(false);

  const [batchId, setBatchId] = useState("");
const [productName, setProductName] = useState("");
const [quantity, setQuantity] = useState("");
const [creatingBatch, setCreatingBatch] = useState(false);
const [createdBatch, setCreatedBatch] = useState(null);

// Producer transfer states
const [producerTransferBatchId, setProducerTransferBatchId] = useState("");
const [producerRecipientAddress, setProducerRecipientAddress] = useState("");
const [transferringProducerBatch, setTransferringProducerBatch] = useState(false);
const [producerTransferMessage, setProducerTransferMessage] = useState("");

const [searchBatchId, setSearchBatchId] = useState("");
const [certificateReference, setCertificateReference] = useState("");
const [certificationBatch, setCertificationBatch] = useState(null);
const [certifying, setCertifying] = useState(false);

// Distributor states
const [distributorBatchId, setDistributorBatchId] = useState("");
const [distributorBatch, setDistributorBatch] = useState(null);
const [newBatchStatus, setNewBatchStatus] = useState("");
const [recipientAddress, setRecipientAddress] = useState("");
const [updatingStatus, setUpdatingStatus] = useState(false);
const [transferringBatch, setTransferringBatch] = useState(false);

// Retailer states
const [retailerBatchId, setRetailerBatchId] = useState("");
const [retailerBatch, setRetailerBatch] = useState(null);
const [retailerNewStatus, setRetailerNewStatus] = useState("Available_at_Retailer");
const [searchingRetailerBatch, setSearchingRetailerBatch] = useState(false);
const [updatingRetailerStatus, setUpdatingRetailerStatus] = useState(false);
const [retailerMessage, setRetailerMessage] = useState("");

// Consumer verification states
const [consumerBatchId, setConsumerBatchId] = useState("");
const [consumerBatch, setConsumerBatch] = useState(null);
const [consumerLoading, setConsumerLoading] = useState(false);
const [consumerMessage, setConsumerMessage] = useState("");

  async function handleConnect() {
    try {
      setLoading(true);
      setMessage("");

      const result = await connectWallet();

      const userRole = await result.contract.roles(result.address);

      setAccount(result.address);
      setRole(roleNames[userRole.toString()] || "Unknown Role");
      setContract(result.contract);
      setMessage("Wallet connected successfully!");
    } catch (error) {
      console.error(error);
      setMessage(error.shortMessage || error.message || "Connection failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAssignRole(event) {
    event.preventDefault();

    if (!contract) {
      setMessage("Please connect your wallet first.");
      return;
    }

    if (!ethers.isAddress(targetAddress)) {
      setMessage("Please enter a valid Ethereum wallet address.");
      return;
    }

    try {
      setAssigning(true);
      setMessage("Please confirm the transaction in MetaMask...");

      const transaction = await contract.assignRole(
        targetAddress,
        Number(selectedRole)
      );

      setMessage("Transaction submitted. Waiting for confirmation...");

      await transaction.wait();

      setMessage(
        `Successfully assigned ${roleNames[selectedRole]} to ${targetAddress}`
      );

      setTargetAddress("");
    } catch (error) {
      console.error(error);

      setMessage(
        error.reason ||
        error.shortMessage ||
        error.message ||
        "Role assignment failed."
      );
    } finally {
      setAssigning(false);
    }
  }

  
async function handleCreateBatch(event) {
  event.preventDefault();

  if (!contract) {
    setMessage("Please connect your wallet first.");
    return;
  }

  if (!batchId.trim() || !productName.trim()) {
    setMessage("Please complete all product details.");
    return;
  }

  if (!/^[0-9]+$/.test(quantity) || BigInt(quantity) <= 0n) {
    setMessage("Quantity must be a positive whole number.");
    return;
  }

  try {
    setCreatingBatch(true);
    setMessage("Please confirm the transaction in MetaMask...");

    const transaction = await contract.createBatch(
      batchId.trim(),
      productName.trim(),
      BigInt(quantity)
    );

    setMessage("Transaction submitted. Waiting for confirmation...");

    const receipt = await transaction.wait();

    setCreatedBatch({
      batchId: batchId.trim(),
      productName: productName.trim(),
      quantity: quantity,
      transactionHash: receipt.hash,
    });

    setMessage("Product batch created successfully!");

    setBatchId("");
    setProductName("");
    setQuantity("");

  } catch (error) {
    console.error(error);

    setMessage(
      error.reason ||
      error.shortMessage ||
      error.message ||
      "Failed to create product batch."
    );
  } finally {
    setCreatingBatch(false);
  }
}

async function handleProducerTransfer(event) {
  event.preventDefault();

  const newOwner = producerRecipientAddress.trim();
  const selectedBatchId = producerTransferBatchId.trim();

  if (!selectedBatchId) {
    setProducerTransferMessage("Please enter a Batch ID.");
    return;
  }

  if (!ethers.isAddress(newOwner)) {
    setProducerTransferMessage("Please enter a valid Distributor wallet address.");
    return;
  }

  try {
    setTransferringProducerBatch(true);
    setProducerTransferMessage("Please confirm the transaction in MetaMask...");

    const tx = await contract.transferOwnership(
      selectedBatchId,
      newOwner
    );

    setProducerTransferMessage("Transaction submitted. Waiting for confirmation...");

    await tx.wait();

    setProducerTransferMessage("Batch successfully transferred to the Distributor!");

    setProducerTransferBatchId("");
    setProducerRecipientAddress("");

  } catch (error) {
    console.error("Producer transfer error:", error);

    setProducerTransferMessage(
      error.reason ||
      error.shortMessage ||
      error.message ||
      "Unable to transfer batch ownership."
    );

  } finally {
    setTransferringProducerBatch(false);
  }
}

async function handleSearchBatch(event) {
  event.preventDefault();

  if (!contract) {
    setMessage("Please connect your wallet first.");
    return;
  }

  if (!searchBatchId.trim()) {
    setMessage("Please enter a Batch ID.");
    return;
  }

  try {
    setMessage("Searching for product batch...");

    const batch = await contract.getBatch(searchBatchId.trim());

    const result = {
      batchId: batch.batchId ?? batch[0],
      productName: batch.productName ?? batch[1],
      quantity: batch.quantity ?? batch[2],
      currentOwner: batch.currentOwner ?? batch[3],
      certificateReference: batch.certificateReference ?? batch[4],
      isCertified: batch.isCertified ?? batch[5],
      certificationTimestamp: batch.certificationTimestamp ?? batch[6],
      status: batch.status ?? batch[7],
      exists: true,
    };

    setCertificationBatch(result);
    setMessage("Batch found successfully!");

  } catch (error) {
    console.error(error);
    setCertificationBatch(null);

    setMessage(
      error.reason ||
      error.shortMessage ||
      error.message ||
      "Unable to find batch."
    );
  }
}

async function handleCertifyBatch(event) {
  event.preventDefault();

  if (!contract || !certificationBatch) {
    setMessage("Please search for a valid batch first.");
    return;
  }

  if (!certificateReference.trim()) {
    setMessage("Please enter the certificate reference.");
    return;
  }

  if (certificationBatch.isCertified) {
    setMessage("This batch has already been certified.");
    return;
  }

  try {
    setCertifying(true);
    setMessage("Please confirm the certification in MetaMask...");

    const transaction = await contract.certifyHalal(
      certificationBatch.batchId,
      certificateReference.trim()
    );

    setMessage("Transaction submitted. Waiting for confirmation...");

    await transaction.wait();

    setCertificationBatch((previous) => ({
      ...previous,
      certificateReference: certificateReference.trim(),
      isCertified: true,
      status: "Halal_Certified",
    }));

    setCertificateReference("");
    setMessage("Halal certification recorded successfully!");

  } catch (error) {
    console.error(error);
    setMessage(
      error.reason ||
      error.shortMessage ||
      error.message ||
      "Halal certification failed."
    );
  } finally {
    setCertifying(false);
  }
}

async function handleSearchDistributorBatch(event) {
  event.preventDefault();

  if (!contract) {
    setMessage("Please connect your wallet first.");
    return;
  }

  if (!distributorBatchId.trim()) {
    setMessage("Please enter a Batch ID.");
    return;
  }

  try {
    setMessage("Searching for product batch...");

    const batch = await contract.getBatch(distributorBatchId.trim());

    const result = {
      batchId: batch[0],
      productName: batch[1],
      quantity: batch[2],
      currentOwner: batch[3],
      certificateReference: batch[4],
      isCertified: batch[5],
      certificationTimestamp: batch[6],
      status: batch[7],
    };

    setDistributorBatch(result);
    setMessage("Batch found successfully!");

  } catch (error) {
    console.error(error);
    setDistributorBatch(null);

    setMessage(
      error.reason ||
      error.shortMessage ||
      error.message ||
      "Unable to find batch."
    );
  }
}

async function handleSearchRetailerBatch(event) {
  event.preventDefault();

  try {
    setSearchingRetailerBatch(true);
    setRetailerMessage("Searching for batch...");

    const batch = await contract.getBatch(retailerBatchId.trim());

    const result = {
      batchId: batch.batchId ?? batch[0],
      productName: batch.productName ?? batch[1],
      quantity: batch.quantity ?? batch[2],
      currentOwner: batch.currentOwner ?? batch[3],
      certificateReference: batch.certificateReference ?? batch[4],
      isCertified: batch.isCertified ?? batch[5],
      certificationTimestamp: batch.certificationTimestamp ?? batch[6],
      status: batch.status ?? batch[7],
      exists: true,
    };

    setRetailerBatch(result);
    setRetailerNewStatus(result.status);
    setRetailerMessage("Batch found successfully!");

  } catch (error) {
    console.error("Retailer search error:", error);
    setRetailerBatch(null);

    setRetailerMessage(
      error.reason ||
      error.shortMessage ||
      error.message ||
      "Unable to find batch."
    );

  } finally {
    setSearchingRetailerBatch(false);
  }
}

async function handleConsumerSearch(event, batchIdOverride = "") {
  if (event) {
    event.preventDefault();
  }

  const idToSearch = (batchIdOverride || consumerBatchId).trim();

  if (!idToSearch) {
    setConsumerMessage("Please enter a Batch ID.");
    return;
  }

  try {
    setConsumerLoading(true);
    setConsumerMessage("Searching blockchain records...");
    setConsumerBatch(null);

    const readContract = await getReadOnlyContract();

    const batch = await readContract.getBatch(idToSearch);

    const result = {
      batchId: batch.batchId ?? batch[0],
      productName: batch.productName ?? batch[1],
      quantity: batch.quantity ?? batch[2],
      currentOwner: batch.currentOwner ?? batch[3],
      certificateReference: batch.certificateReference ?? batch[4],
      isCertified: batch.isCertified ?? batch[5],
      certificationTimestamp: batch.certificationTimestamp ?? batch[6],
      status: batch.status ?? batch[7],
    };

    setConsumerBatch(result);
    setConsumerMessage("Batch record retrieved successfully!");

  } catch (error) {
    console.error("Consumer search error:", error);
    setConsumerBatch(null);

    setConsumerMessage(
      error.reason ||
      error.shortMessage ||
      "Batch not found. Please check the Batch ID."
    );

  } finally {
    setConsumerLoading(false);
  }
}
// Automatically search when a consumer opens a QR code link
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const batchIdFromUrl = params.get("batchId");

  if (batchIdFromUrl) {
    setConsumerBatchId(batchIdFromUrl);
    handleConsumerSearch(null, batchIdFromUrl);
  }
}, []);

async function handleUpdateRetailerStatus(event) {
  event.preventDefault();

  if (!retailerBatch) {
    setRetailerMessage("Please search for a batch first.");
    return;
  }

  if (!retailerNewStatus.trim()) {
    setRetailerMessage("Please enter a batch status.");
    return;
  }

  try {
    setUpdatingRetailerStatus(true);
    setRetailerMessage("Please confirm the transaction in MetaMask...");

    const tx = await contract.updateStatus(
      retailerBatch.batchId,
      retailerNewStatus.trim()
    );

    setRetailerMessage("Transaction submitted. Waiting for confirmation...");

    await tx.wait();

    setRetailerBatch((prev) => ({
      ...prev,
      status: retailerNewStatus.trim(),
    }));

    setRetailerMessage("Batch status updated successfully!");

  } catch (error) {
    console.error("Retailer status error:", error);

    setRetailerMessage(
      error.reason ||
      error.shortMessage ||
      error.message ||
      "Unable to update batch status."
    );

  } finally {
    setUpdatingRetailerStatus(false);
  }
}

async function handleUpdateBatchStatus(event) {
  event.preventDefault();

  if (!newBatchStatus.trim()) {
    setMessage("Please enter a new batch status.");
    return;
  }

  try {
    setUpdatingStatus(true);
    setMessage("Updating batch status...");

    const tx = await contract.updateStatus(
      distributorBatch.batchId,
      newBatchStatus.trim()
    );

    await tx.wait();

    setDistributorBatch({
      ...distributorBatch,
      status: newBatchStatus.trim(),
    });

    setNewBatchStatus("");
    setMessage("Batch status updated successfully!");

  } catch (error) {
    console.error(error);
    setMessage(
      error.reason ||
      error.shortMessage ||
      error.message ||
      "Unable to update batch status."
    );
  } finally {
    setUpdatingStatus(false);
  }
}

async function handleTransferBatch(event) {
  event.preventDefault();

  const newOwner = recipientAddress.trim();

  if (!distributorBatch) {
    setMessage("Please search for a batch first.");
    return;
  }

  if (!ethers.isAddress(newOwner)) {
    setMessage("Please enter a valid wallet address.");
    return;
  }

  try {
    setTransferringBatch(true);
    setMessage("Please confirm the transaction in MetaMask...");

    const tx = await contract.transferOwnership(
      distributorBatch.batchId,
      newOwner
    );

    setMessage("Transaction submitted. Waiting for confirmation...");

    await tx.wait();

    setDistributorBatch((prev) => ({
      ...prev,
      currentOwner: newOwner,
    }));

    setRecipientAddress("");
    setMessage("Batch ownership transferred successfully!");

  } catch (error) {
    console.error("Transfer ownership error:", error);

    setMessage(
      error.reason ||
      error.shortMessage ||
      error.message ||
      "Unable to transfer batch ownership."
    );

  } finally {
    setTransferringBatch(false);
  }
}

  function handleDisconnect() {
    setAccount("");
    setRole("");
    setContract(null);
    setMessage("Wallet disconnected from this dashboard.");
  }

  return (
    <div className="app">
      <header className="navbar">
        <div className="brand">
          <span className="brand-icon">HC</span>
          <span>HalalChicken <span className="brand-light">Trace</span></span>
        </div>
        <div className="nav-right">
          <span className="network-dot"></span>
          <span className="network-label">Sepolia Testnet</span>
        </div>
      </header>

      <main className="main-content">
        <section className="hero-section">
          <div className="hero-copy">
            <p className="eyebrow">TRANSPARENT · TRACEABLE · TRUSTED</p>
            <h1>Know your chicken.<br /><span>Trace its journey.</span></h1>
            <p className="hero-description">
              Follow frozen chicken products from producer to retailer.
              Verify product information and halal certification through
              blockchain technology.
            </p>
            <div className="hero-points">
              <span>✓ Blockchain records</span>
              <span>✓ Halal status visibility</span>
              <span>✓ Public product verification</span>
            </div>
            <a className="hero-link" href="#consumer-verification">
              Verify a product <span>↓</span>
            </a>
          </div>
          <div className="hero-visual">
            <div className="hero-visual-top">
              <span className="hero-icon">HC</span>
              <span className="hero-visual-label">PRODUCT TRACEABILITY</span>
            </div>
            <div className="hero-visual-art">
              <div className="hero-circle hero-circle-one"></div>
              <div className="hero-circle hero-circle-two"></div>
              <div className="hero-product-icon">✓</div>
              <div className="hero-art-caption">
                <strong>From farm to table</strong>
                <span>Every stage, recorded.</span>
              </div>
            </div>
            <div className="hero-visual-bottom">
              <span><i></i> Sepolia blockchain connected</span>
              <span>Public verification</span>
            </div>
          </div>
        </section>

        <section className={`workspace-layout ${account ? "has-dashboard" : "wallet-only"}`} aria-label="Stakeholder workspace">
          <section className="wallet-card wallet-panel" id="wallet">
          <div className="wallet-intro">
            <div className="wallet-symbol">⌘</div>
            <div>
              <p className="eyebrow">STAKEHOLDER ACCESS</p>
              <h2>{account ? "Your stakeholder account" : "Access your dashboard"}</h2>
              <p>
                {account
                  ? "Your wallet is connected. Your dashboard is based on the role assigned to this address."
                  : "Connect your MetaMask wallet to access the functions assigned to your stakeholder role."}
              </p>
            </div>
          </div>

          {!account ? (
            <div className="wallet-action">
              <button className="connect-button" onClick={handleConnect} disabled={loading}>
                {loading ? "Connecting..." : "Connect MetaMask"}
              </button>
              <span className="wallet-note">Requires MetaMask · Sepolia network</span>
            </div>
          ) : (
            <div className="account-details">
              <div>
                <span className="detail-label">CONNECTED WALLET</span>
                <p className="wallet-address">{account}</p>
              </div>
              <div>
                <span className="detail-label">ASSIGNED ROLE</span>
                <p className="role-value">{role}</p>
              </div>
              <button className="disconnect-button" onClick={handleDisconnect}>Disconnect</button>
            </div>
          )}
          {message && <p className="message">{message}</p>}
        </section>

        {account && role === "Admin" && (
          <section className="admin-section dashboard-section">
            <div className="section-heading">
              <p className="eyebrow">ADMINISTRATOR WORKSPACE</p>
              <h2>Manage stakeholder access</h2>
              <p>Assign a role to a wallet address so the stakeholder can use the appropriate dashboard.</p>
            </div>
            <form className="role-form" onSubmit={handleAssignRole}>
              <label htmlFor="walletAddress">User wallet address</label>
              <input id="walletAddress" type="text" placeholder="Enter user's 0x wallet address" value={targetAddress} onChange={(event) => setTargetAddress(event.target.value)} required />
              <label htmlFor="userRole">Stakeholder role</label>
              <select id="userRole" value={selectedRole} onChange={(event) => setSelectedRole(event.target.value)}>
                <option value="2">Producer</option>
                <option value="3">Halal Authority</option>
                <option value="4">Distributor</option>
                <option value="5">Retailer</option>
              </select>
              <button type="submit" className="connect-button" disabled={assigning}>
                {assigning ? "Processing..." : "Assign role"}
              </button>
            </form>
          </section>
        )}

        {account && role === "Producer" && (
          <section className="admin-section dashboard-section">
            <div className="section-heading">
              <p className="eyebrow">PRODUCER WORKSPACE</p>
              <h2>Manage your product batches</h2>
              <p>Register a new chicken batch and transfer it to an assigned distributor.</p>
            </div>
            <div className="dashboard-grid">
              <div className="dashboard-card">
                <div className="dashboard-card-heading">
                  <span className="mini-step">01</span>
                  <div><h3>Create a product batch</h3><p>Record a new batch on the blockchain.</p></div>
                </div>
                <form className="role-form" onSubmit={handleCreateBatch}>
                  <label htmlFor="batchId">Batch ID</label>
                  <input id="batchId" type="text" placeholder="Example: FC003" value={batchId} onChange={(event) => setBatchId(event.target.value)} required />
                  <label htmlFor="productName">Product name</label>
                  <input id="productName" type="text" placeholder="Example: Frozen Chicken Cutlets" value={productName} onChange={(event) => setProductName(event.target.value)} required />
                  <label htmlFor="quantity">Quantity</label>
                  <input id="quantity" type="number" min="1" step="1" placeholder="Example: 100" value={quantity} onChange={(event) => setQuantity(event.target.value)} required />
                  <button type="submit" className="connect-button" disabled={creatingBatch}>
                    {creatingBatch ? "Creating batch..." : "Create product batch"}
                  </button>
                </form>
              </div>

              <div className="dashboard-card">
                <div className="dashboard-card-heading">
                  <span className="mini-step">02</span>
                  <div><h3>Transfer to distributor</h3><p>Transfer batch ownership to the next stakeholder.</p></div>
                </div>
                <form className="role-form" onSubmit={handleProducerTransfer}>
                  <label>Batch ID</label>
                  <input type="text" value={producerTransferBatchId} onChange={(e) => setProducerTransferBatchId(e.target.value)} placeholder="Enter Batch ID (e.g. FC001)" required />
                  <label>Distributor wallet address</label>
                  <input type="text" value={producerRecipientAddress} onChange={(e) => setProducerRecipientAddress(e.target.value)} placeholder="Enter distributor wallet address" required />
                  <button type="submit" className="connect-button" disabled={transferringProducerBatch}>
                    {transferringProducerBatch ? "Transferring..." : "Transfer to distributor"}
                  </button>
                </form>
                {producerTransferMessage && <p className="status-message">{producerTransferMessage}</p>}
              </div>
            </div>

            {createdBatch && (
              <div className="batch-result">
                <div className="result-heading">
                  <span className="result-check">✓</span>
                  <div><h3>Product batch created successfully</h3><p>Your batch has been submitted to the blockchain.</p></div>
                </div>
                <div className="result-details">
                  <p><strong>Batch ID</strong><span>{createdBatch.batchId}</span></p>
                  <p><strong>Product</strong><span>{createdBatch.productName}</span></p>
                  <p><strong>Quantity</strong><span>{createdBatch.quantity}</span></p>
                  <p><strong>Initial status</strong><span>Created_At_Producer</span></p>
                </div>
                <p><strong>Transaction:</strong> <a href={`https://sepolia.etherscan.io/tx/${createdBatch.transactionHash}`} target="_blank" rel="noreferrer">View on Sepolia Etherscan ↗</a></p>
                <div className="qr-section">
                  <h3>Product verification QR code</h3>
                  <p>Place this QR code on the product packaging so consumers can scan it to view the batch record.</p>
                  <QRCodeCanvas value={getConsumerVerificationLink(createdBatch.batchId)} size={200} level="H" includeMargin={true} />
                  <p><strong>Batch ID:</strong> {createdBatch.batchId}</p>
                </div>
              </div>
            )}
          </section>
        )}

        {account && role === "Halal Authority" && (
          <section className="admin-section dashboard-section">
            <div className="section-heading">
              <p className="eyebrow">HALAL AUTHORITY WORKSPACE</p>
              <h2>Review and certify a batch</h2>
              <p>Search for a product batch and record its halal certificate reference on the blockchain.</p>
            </div>
            <form className="role-form compact-form" onSubmit={handleSearchBatch}>
              <label htmlFor="searchBatchId">Batch ID</label>
              <input id="searchBatchId" type="text" placeholder="Enter an existing Batch ID" value={searchBatchId} onChange={(event) => setSearchBatchId(event.target.value)} required />
              <button type="submit" className="connect-button">Search batch</button>
            </form>
            {certificationBatch && (
              <div className="batch-result">
                <h3>Product batch details</h3>
                <div className="result-details">
                  <p><strong>Batch ID</strong><span>{certificationBatch.batchId}</span></p>
                  <p><strong>Product</strong><span>{certificationBatch.productName}</span></p>
                  <p><strong>Quantity</strong><span>{certificationBatch.quantity.toString()}</span></p>
                  <p><strong>Current owner</strong><span className="break-value">{certificationBatch.currentOwner}</span></p>
                  <p><strong>Status</strong><span>{certificationBatch.status}</span></p>
                  <p><strong>Certification</strong><span>{certificationBatch.isCertified ? "Certified" : "Not certified"}</span></p>
                </div>
                {certificationBatch.isCertified ? (
                  <p><strong>Certificate reference:</strong> {certificationBatch.certificateReference}</p>
                ) : (
                  <form className="role-form" onSubmit={handleCertifyBatch}>
                    <label htmlFor="certificateReference">Halal certificate reference</label>
                    <input id="certificateReference" type="text" placeholder="Enter certificate reference" value={certificateReference} onChange={(event) => setCertificateReference(event.target.value)} required />
                    <button type="submit" className="connect-button" disabled={certifying}>{certifying ? "Certifying..." : "Record halal certification"}</button>
                  </form>
                )}
              </div>
            )}
          </section>
        )}

        {account && role === "Distributor" && (
          <section className="admin-section dashboard-section">
            <div className="section-heading">
              <p className="eyebrow">DISTRIBUTOR WORKSPACE</p>
              <h2>Manage incoming product batches</h2>
              <p>Find a batch, update its delivery status and transfer ownership to a retailer.</p>
            </div>
            <form className="role-form compact-form" onSubmit={handleSearchDistributorBatch}>
              <label>Batch ID</label>
              <input type="text" value={distributorBatchId} onChange={(e) => setDistributorBatchId(e.target.value)} placeholder="Enter Batch ID (e.g. FC001)" required />
              <button type="submit" className="connect-button">Search batch</button>
            </form>
            {distributorBatch && (
              <div className="batch-result">
                <h3>Product batch details</h3>
                <div className="result-details">
                  <p><strong>Batch ID</strong><span>{distributorBatch.batchId}</span></p>
                  <p><strong>Product</strong><span>{distributorBatch.productName}</span></p>
                  <p><strong>Quantity</strong><span>{distributorBatch.quantity.toString()}</span></p>
                  <p><strong>Current owner</strong><span className="break-value">{distributorBatch.currentOwner}</span></p>
                  <p><strong>Halal certified</strong><span>{distributorBatch.isCertified ? "Yes" : "No"}</span></p>
                  <p><strong>Certificate reference</strong><span>{distributorBatch.certificateReference || "Not available"}</span></p>
                  <p><strong>Current status</strong><span>{distributorBatch.status}</span></p>
                </div>
                <div className="dashboard-grid action-grid">
                  <div className="dashboard-card">
                    <h3>Update batch status</h3>
                    <form className="role-form" onSubmit={handleUpdateBatchStatus}>
                      <label>New status</label>
                      <input type="text" value={newBatchStatus} onChange={(e) => setNewBatchStatus(e.target.value)} placeholder="e.g. Received_By_Distributor" required />
                      <button type="submit" className="connect-button" disabled={updatingStatus}>{updatingStatus ? "Updating..." : "Update status"}</button>
                    </form>
                  </div>
                  <div className="dashboard-card">
                    <h3>Transfer ownership</h3>
                    <form className="role-form" onSubmit={handleTransferBatch}>
                      <label>Retailer wallet address</label>
                      <input type="text" value={recipientAddress} onChange={(e) => setRecipientAddress(e.target.value)} placeholder="Enter retailer wallet address" required />
                      <button type="submit" className="connect-button" disabled={transferringBatch}>{transferringBatch ? "Transferring..." : "Transfer ownership"}</button>
                    </form>
                  </div>
                </div>
                {message && <p className="status-message">{message}</p>}
              </div>
            )}
          </section>
        )}

        {account && role === "Retailer" && (
          <section className="admin-section dashboard-section">
            <div className="section-heading">
              <p className="eyebrow">RETAILER WORKSPACE</p>
              <h2>Manage retail product status</h2>
              <p>Search for a received batch and update its current retail availability.</p>
            </div>
            <form className="role-form compact-form" onSubmit={handleSearchRetailerBatch}>
              <label>Batch ID</label>
              <input type="text" value={retailerBatchId} onChange={(e) => setRetailerBatchId(e.target.value)} placeholder="Enter Batch ID (e.g. FC001)" required />
              <button type="submit" className="connect-button" disabled={searchingRetailerBatch}>{searchingRetailerBatch ? "Searching..." : "Search batch"}</button>
            </form>
            {retailerMessage && <p className="status-message">{retailerMessage}</p>}
            {retailerBatch && (
              <div className="batch-result">
                <h3>Batch information</h3>
                <div className="result-details">
                  <p><strong>Batch ID</strong><span>{retailerBatch.batchId}</span></p>
                  <p><strong>Product</strong><span>{retailerBatch.productName}</span></p>
                  <p><strong>Quantity</strong><span>{retailerBatch.quantity.toString()}</span></p>
                  <p><strong>Current owner</strong><span className="break-value">{retailerBatch.currentOwner}</span></p>
                  <p><strong>Halal certified</strong><span>{retailerBatch.isCertified ? "Yes" : "No"}</span></p>
                  <p><strong>Certificate reference</strong><span>{retailerBatch.certificateReference || "Not available"}</span></p>
                  <p><strong>Current status</strong><span>{retailerBatch.status}</span></p>
                </div>
                <hr />
                <h3>Update retail status</h3>
                <form className="role-form" onSubmit={handleUpdateRetailerStatus}>
                  <label>New status</label>
                  <input type="text" value={retailerNewStatus} onChange={(e) => setRetailerNewStatus(e.target.value)} placeholder="Enter new status" required />
                  <button type="submit" className="connect-button" disabled={updatingRetailerStatus}>{updatingRetailerStatus ? "Updating..." : "Update status"}</button>
                </form>
              </div>
            )}
          </section>
        )}

        {account && !["Admin", "Producer", "Halal Authority", "Distributor", "Retailer"].includes(role) && (
          <section className="wallet-card dashboard-section">
            <p className="eyebrow">STAKEHOLDER WORKSPACE</p>
            <h2>Role not recognised</h2>
            <p>Your connected wallet currently has the role: {role}. Please contact the administrator if you expected a stakeholder dashboard.</p>
          </section>
        )}

        </section>

        <section className="admin-section consumer-section" id="consumer-verification">
          <div className="consumer-heading">
            <div className="consumer-heading-copy">
              <p className="eyebrow">OPEN TO EVERYONE · NO WALLET REQUIRED</p>
              <h2>Verify your chicken product</h2>
              <p>Enter the batch ID printed on the product packaging, or scan its QR code, to view the available blockchain record and halal certification information.</p>
            </div>
            <div className="consumer-shield">✓</div>
          </div>
          <form className="role-form consumer-search-form" onSubmit={handleConsumerSearch}>
            <label htmlFor="consumerBatchId">Product batch ID</label>
            <div className="consumer-search-row">
              <input id="consumerBatchId" type="text" value={consumerBatchId} onChange={(e) => setConsumerBatchId(e.target.value)} placeholder="For example, FC001" required />
              <button type="submit" className="connect-button" disabled={consumerLoading}>{consumerLoading ? "Verifying..." : "Verify product"}</button>
            </div>
          </form>
          {consumerMessage && <p className="status-message">{consumerMessage}</p>}
          {consumerBatch && (
            <div className="batch-result consumer-result">
              <div className="consumer-result-top">
                <div>
                  <p className="eyebrow">BLOCKCHAIN PRODUCT RECORD</p>
                  <h3>{consumerBatch.productName}</h3>
                  <span className="batch-id-label">BATCH {consumerBatch.batchId}</span>
                </div>
                <span className={`certification-badge ${consumerBatch.isCertified ? "certified" : "not-certified"}`}>
                  {consumerBatch.isCertified ? "HALAL CERTIFIED" : "NOT YET CERTIFIED"}
                </span>
              </div>
              <div className="result-details">
                <p><strong>Quantity</strong><span>{consumerBatch.quantity.toString()}</span></p>
                <p><strong>Supply chain status</strong><span>{consumerBatch.status}</span></p>
                <p><strong>Certificate reference</strong><span>{consumerBatch.certificateReference || "Not available"}</span></p>
                <p><strong>Current owner</strong><span className="break-value">{consumerBatch.currentOwner}</span></p>
                {consumerBatch.isCertified && (
                  <p><strong>Certification date</strong><span>{Number(consumerBatch.certificationTimestamp) > 0 ? new Date(Number(consumerBatch.certificationTimestamp) * 1000).toLocaleString() : "Not available"}</span></p>
                )}
              </div>
              <p className="verification-note">This page displays information retrieved from the deployed smart contract. It does not independently validate the issuing authority or the physical product.</p>
            </div>
          )}
        </section>

        <section className="info-section stakeholder-section">
          <div className="section-intro">
            <p className="eyebrow">ONE CONNECTED SUPPLY CHAIN</p>
            <h2>Built for every stakeholder</h2>
            <p>Each participant has a role in maintaining a traceable product journey.</p>
          </div>
          <div className="role-grid">
            {["Producer", "Halal Authority", "Distributor", "Retailer", "Consumer"].map((name, index) => (
              <div className="role-card" key={name}>
                <span className="role-number">0{index + 1}</span>
                <h3>{name}</h3>
                <p>
                  {name === "Consumer"
                    ? "Verify chicken product details and halal certification."
                    : name === "Producer"
                    ? "Register chicken batches and transfer products to distributors."
                    : name === "Halal Authority"
                    ? "Verify and record halal certification for chicken batches."
                    : name === "Distributor"
                    ? "Receive chicken batches, manage delivery status and transfer ownership."
                    : "Receive chicken batches and update retail availability."}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-brand">
          <span className="brand-icon">HC</span>
          <div><strong>HalalChicken Trace</strong><span>Blockchain-based poultry traceability</span></div>
        </div>
        <p>Project prototype · Ethereum Sepolia Testnet</p>
      </footer>
    </div>
  );
}

export default App;
