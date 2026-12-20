import { network } from "hardhat";

async function main() {
  const { viem, networkName } = await network.create();
  const [deployer] = await viem.getWalletClients();

  console.log(`Deploying HalalSupplyChain to ${networkName}...`);
  console.log(`Deployer (Admin) address: ${deployer.account.address}`);

  const contract = await viem.deployContract("HalalSupplyChain", [], {
    client: { wallet: deployer },
  });

  console.log(`HalalSupplyChain deployed to: ${contract.address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});