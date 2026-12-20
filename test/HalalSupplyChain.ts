import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import hre from "hardhat";

const { viem } = await hre.network.connect();

describe("HalalSupplyChain - Node Test Runner", function () {
  let contract: any;
  let adminWallet: any;
  let producerWallet: any;
  let inspectorWallet: any;
  let distributorWallet: any;
  let retailerWallet: any;
  let consumerWallet: any;
  let attackerWallet: any;

  beforeEach(async function () {
    const wallets = await viem.getWalletClients();
    [
      adminWallet,
      producerWallet,
      inspectorWallet,
      distributorWallet,
      retailerWallet,
      consumerWallet,
      attackerWallet,
    ] = wallets;

    contract = await viem.deployContract("HalalSupplyChain", [], {
      client: { wallet: adminWallet },
    });

    // Assign roles: 2 = Producer, 3 = HalalAuthority, 4 = Distributor, 5 = Retailer
    await contract.write.assignRole([producerWallet.account.address, 2], {
      account: adminWallet.account,
    });
    await contract.write.assignRole([inspectorWallet.account.address, 3], {
      account: adminWallet.account,
    });
    await contract.write.assignRole([distributorWallet.account.address, 4], {
      account: adminWallet.account,
    });
    await contract.write.assignRole([retailerWallet.account.address, 5], {
      account: adminWallet.account,
    });
  });

  it("A. Good-Day Execution: Full frozen chicken cutlet supply-chain lifecycle", async function () {
    const batchId = "BATCH-FC-2026-001";
    const productName = "Frozen Chicken Cutlet (1kg Pack)";
    const quantity = 500n;
    const certRef = "JAKIM-MS1500-2026-8891";

    // 1. Producer creates batch
    await contract.write.createBatch([batchId, productName, quantity], {
      account: producerWallet.account,
    });

    // 2. Halal Authority (JAKIM) certifies batch
    await contract.write.certifyHalal([batchId, certRef], {
      account: inspectorWallet.account,
    });

    // 3. Producer transfers ownership to Distributor
    await contract.write.transferOwnership([batchId, distributorWallet.account.address], {
      account: producerWallet.account,
    });

    // 4. Distributor updates status to InTransit
    await contract.write.updateStatus([batchId, "InTransit (-18C Cold Chain)"], {
      account: distributorWallet.account,
    });

    // 5. Distributor transfers ownership to Retailer
    await contract.write.transferOwnership([batchId, retailerWallet.account.address], {
      account: distributorWallet.account,
    });

    // 6. Retailer updates status to AtRetailer
    await contract.write.updateStatus([batchId, "AtRetailer"], {
      account: retailerWallet.account,
    });

    // 7. Consumer reads batch details
    const batch = await contract.read.getBatch([batchId]);
    const [
      outBatchId,
      outProductName,
      outQuantity,
      outCurrentOwner,
      outCertRef,
      outIsCertified,
      outCertTimestamp,
      outStatus,
    ] = batch;

    assert.equal(outBatchId, batchId);
    assert.equal(outProductName, productName);
    assert.equal(outQuantity, quantity);
    assert.equal(
      outCurrentOwner.toLowerCase(),
      retailerWallet.account.address.toLowerCase()
    );
    assert.equal(outCertRef, certRef);
    assert.equal(outIsCertified, true);
    assert.ok(outCertTimestamp > 0n);
    assert.equal(outStatus, "AtRetailer");

    console.log("\n--- GOOD-DAY BATCH RESULT (getBatch) ---");
    console.log({
      batchId: outBatchId,
      productName: outProductName,
      quantity: outQuantity.toString(),
      currentOwner: outCurrentOwner,
      certificateReference: outCertRef,
      isCertified: outIsCertified,
      certificationTimestamp: outCertTimestamp.toString(),
      status: outStatus,
    });
  });

  it("B1. Bad Case: Duplicate batch ID is rejected", async function () {
    await contract.write.createBatch(["BATCH-DUP-01", "Frozen Chicken Cutlet", 100n], {
      account: producerWallet.account,
    });

    await assert.rejects(
      contract.write.createBatch(["BATCH-DUP-01", "Frozen Chicken Cutlet", 200n], {
        account: producerWallet.account,
      }),
      /DuplicateBatch: Batch ID already exists/
    );
  });

  it("B2. Bad Case: Unauthorized user cannot create batch or assign role", async function () {
    await assert.rejects(
      contract.write.createBatch(["BATCH-HACK-01", "Frozen Chicken Cutlet", 50n], {
        account: attackerWallet.account,
      }),
      /AccessDenied: Unauthorized role for this action/
    );

    await assert.rejects(
      contract.write.assignRole([attackerWallet.account.address, 2], {
        account: attackerWallet.account,
      }),
      /AccessDenied: Caller is not System Admin/
    );
  });

  it("B3. Bad Case: Invalid / unauthorized / duplicate halal certification is rejected", async function () {
    await contract.write.createBatch(["BATCH-CERT-01", "Frozen Chicken Cutlet", 300n], {
      account: producerWallet.account,
    });

    // Producer (not HalalAuthority) attempts certification
    await assert.rejects(
      contract.write.certifyHalal(["BATCH-CERT-01", "FAKE-CERT-000"], {
        account: producerWallet.account,
      }),
      /AccessDenied: Unauthorized role for this action/
    );

    // Empty certificate reference
    await assert.rejects(
      contract.write.certifyHalal(["BATCH-CERT-01", ""], {
        account: inspectorWallet.account,
      }),
      /InvalidCertificate: Certificate reference cannot be empty/
    );

    // Valid first certification
    await contract.write.certifyHalal(["BATCH-CERT-01", "JAKIM-MS1500-2026-1001"], {
      account: inspectorWallet.account,
    });

    // Duplicate certification attempt
    await assert.rejects(
      contract.write.certifyHalal(["BATCH-CERT-01", "JAKIM-MS1500-2026-1002"], {
        account: inspectorWallet.account,
      }),
      /AlreadyCertified: Batch already has a halal certificate/
    );
  });

  it("B4. Bad Case: Non-owner transfer, unregistered recipient, or non-existent batch is rejected", async function () {
    await contract.write.createBatch(["BATCH-TR-01", "Frozen Chicken Cutlet", 250n], {
      account: producerWallet.account,
    });

    // Distributor is not owner yet
    await assert.rejects(
      contract.write.transferOwnership(["BATCH-TR-01", retailerWallet.account.address], {
        account: distributorWallet.account,
      }),
      /AccessDenied: Caller is not the current batch owner/
    );

    // Unregistered recipient
    await assert.rejects(
      contract.write.transferOwnership(["BATCH-TR-01", attackerWallet.account.address], {
        account: producerWallet.account,
      }),
      /InvalidRecipient: New owner is not a registered supply chain stakeholder/
    );

    // Non-existent batch
    await assert.rejects(
      contract.read.getBatch(["BATCH-DOES-NOT-EXIST"]),
      /BatchNotFound: Batch ID does not exist/
    );
  });
});