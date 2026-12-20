
import { ethers } from "ethers";
import contractArtifact from "./HalalSupplyChain.json";

export const CONTRACT_ADDRESS = "0xb716b7443b30f847fc096ef07c061b9e7c140048";

export const CONTRACT_ABI = contractArtifact.abi;

export async function connectWallet() {
  if (!window.ethereum) {
    throw new Error("MetaMask is not installed.");
  }

  if (!ethers.isAddress(CONTRACT_ADDRESS)) {
    throw new Error("Please enter your deployed contract address.");
  }

  // Connect to MetaMask
  const provider = new ethers.BrowserProvider(window.ethereum);

  await provider.send("eth_requestAccounts", []);

  // Check Sepolia network
  let network = await provider.getNetwork();

  if (network.chainId !== 11155111n) {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0xaa36a7" }],
    });
  }

  const signer = await provider.getSigner();

  const contract = new ethers.Contract(
    CONTRACT_ADDRESS,
    CONTRACT_ABI,
    signer
  );

  return {
    provider,
    signer,
    contract,
    address: await signer.getAddress(),
  };
}

export async function getReadOnlyContract() {
  const rpcUrl = import.meta.env.VITE_SEPOLIA_RPC_URL;

  if (!rpcUrl) {
    throw new Error("Sepolia RPC URL is not configured.");
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);

  const contract = new ethers.Contract(
    CONTRACT_ADDRESS,
    CONTRACT_ABI,
    provider
  );

  return contract;
}
