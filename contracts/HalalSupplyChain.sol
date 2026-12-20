// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title HalalSupplyChain
 * @notice Phase-1 Backend Smart Contract for tracking frozen chicken cutlet batches
 *         across Producers, Halal Authority (JAKIM), Distributors, Retailers, and Consumers.
 */
contract HalalSupplyChain {
    enum Role {
        None,
        Admin,
        Producer,
        HalalAuthority,
        Distributor,
        Retailer
    }

    struct Batch {
        string batchId;
        string productName;
        uint256 quantity;
        address currentOwner;
        string certificateReference;
        bool isCertified;
        uint256 certificationTimestamp;
        string status;
        bool exists;
    }

    address public admin;

    mapping(address => Role) public roles;
    mapping(string => Batch) private batches;

    event RoleAssigned(
        address indexed account,
        Role indexed role,
        address indexed assignedBy,
        uint256 timestamp
    );

    event BatchCreated(
        string indexed batchId,
        address indexed producer,
        string productName,
        uint256 quantity,
        string status,
        uint256 timestamp
    );

    event BatchCertified(
        string indexed batchId,
        address indexed inspector,
        string certificateReference,
        uint256 certificationTimestamp
    );

    event OwnershipTransferred(
        string indexed batchId,
        address indexed previousOwner,
        address indexed newOwner,
        uint256 timestamp
    );

    event StatusUpdated(
        string indexed batchId,
        address indexed updatedBy,
        string previousStatus,
        string newStatus,
        uint256 timestamp
    );

    modifier onlyAdmin() {
        require(
            msg.sender == admin || roles[msg.sender] == Role.Admin,
            "AccessDenied: Caller is not System Admin"
        );
        _;
    }

    modifier onlyRole(Role _requiredRole) {
        require(
            roles[msg.sender] == _requiredRole,
            "AccessDenied: Unauthorized role for this action"
        );
        _;
    }

    modifier batchExists(string memory _batchId) {
        require(bytes(_batchId).length > 0, "InvalidInput: Batch ID cannot be empty");
        require(batches[_batchId].exists, "BatchNotFound: Batch ID does not exist");
        _;
    }

    modifier onlyBatchOwner(string memory _batchId) {
        require(
            batches[_batchId].currentOwner == msg.sender,
            "AccessDenied: Caller is not the current batch owner"
        );
        _;
    }

    constructor() {
        admin = msg.sender;
        roles[msg.sender] = Role.Admin;
        emit RoleAssigned(msg.sender, Role.Admin, msg.sender, block.timestamp);
    }

    function assignRole(address _account, Role _role) external onlyAdmin {
        require(_account != address(0), "InvalidAddress: Target address cannot be zero");
        require(_role != Role.None, "InvalidRole: Cannot assign Role.None directly");

        roles[_account] = _role;
        emit RoleAssigned(_account, _role, msg.sender, block.timestamp);
    }

    function createBatch(
        string calldata _batchId,
        string calldata _productName,
        uint256 _quantity
    ) external onlyRole(Role.Producer) {
        require(bytes(_batchId).length > 0, "InvalidInput: Batch ID cannot be empty");
        require(!batches[_batchId].exists, "DuplicateBatch: Batch ID already exists");
        require(bytes(_productName).length > 0, "InvalidInput: Product name cannot be empty");
        require(_quantity > 0, "InvalidQuantity: Quantity must be greater than zero");

        string memory initialStatus = "Created_At_Producer";

        batches[_batchId] = Batch({
            batchId: _batchId,
            productName: _productName,
            quantity: _quantity,
            currentOwner: msg.sender,
            certificateReference: "",
            isCertified: false,
            certificationTimestamp: 0,
            status: initialStatus,
            exists: true
        });

        emit BatchCreated(_batchId, msg.sender, _productName, _quantity, initialStatus, block.timestamp);
        emit StatusUpdated(_batchId, msg.sender, "", initialStatus, block.timestamp);
    }

    function certifyHalal(
        string calldata _batchId,
        string calldata _certificateReference
    ) external onlyRole(Role.HalalAuthority) batchExists(_batchId) {
        Batch storage batch = batches[_batchId];
        require(!batch.isCertified, "AlreadyCertified: Batch already has a halal certificate");
        require(
            bytes(_certificateReference).length > 0,
            "InvalidCertificate: Certificate reference cannot be empty"
        );

        batch.certificateReference = _certificateReference;
        batch.isCertified = true;
        batch.certificationTimestamp = block.timestamp;

        string memory prevStatus = batch.status;
        string memory nextStatus = "Halal_Certified";
        batch.status = nextStatus;

        emit BatchCertified(_batchId, msg.sender, _certificateReference, block.timestamp);
        emit StatusUpdated(_batchId, msg.sender, prevStatus, nextStatus, block.timestamp);
    }

    function transferOwnership(
        string calldata _batchId,
        address _newOwner
    ) external batchExists(_batchId) onlyBatchOwner(_batchId) {
        require(_newOwner != address(0), "InvalidAddress: New owner cannot be zero address");
        require(_newOwner != msg.sender, "InvalidTransfer: New owner must differ from current owner");

        Role recipientRole = roles[_newOwner];
        require(
            recipientRole == Role.Distributor ||
            recipientRole == Role.Retailer ||
            recipientRole == Role.Producer,
            "InvalidRecipient: New owner is not a registered supply chain stakeholder"
        );

        Batch storage batch = batches[_batchId];
        address previousOwner = batch.currentOwner;
        batch.currentOwner = _newOwner;

        emit OwnershipTransferred(_batchId, previousOwner, _newOwner, block.timestamp);
    }

    function updateStatus(
        string calldata _batchId,
        string calldata _newStatus
    ) external batchExists(_batchId) onlyBatchOwner(_batchId) {
        require(bytes(_newStatus).length > 0, "InvalidInput: Status cannot be empty");

        Batch storage batch = batches[_batchId];
        string memory previousStatus = batch.status;
        batch.status = _newStatus;

        emit StatusUpdated(_batchId, msg.sender, previousStatus, _newStatus, block.timestamp);
    }

    function getBatch(string calldata _batchId)
        external
        view
        batchExists(_batchId)
        returns (
            string memory batchId,
            string memory productName,
            uint256 quantity,
            address currentOwner,
            string memory certificateReference,
            bool isCertified,
            uint256 certificationTimestamp,
            string memory status
        )
    {
        Batch storage b = batches[_batchId];
        return (
            b.batchId,
            b.productName,
            b.quantity,
            b.currentOwner,
            b.certificateReference,
            b.isCertified,
            b.certificationTimestamp,
            b.status
        );
    }
}