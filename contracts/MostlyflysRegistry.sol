// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title MostlyflysRegistry
 * @dev Main registry contract for Mostlyflys - stores file hashes, metadata hashes, and ownership on Base blockchain
 * @notice All file operations are anchored on-chain for immutability and verification
 */
contract MostlyflysRegistry is Ownable, ReentrancyGuard {
    
    // Storage cost per byte per month in wei
    uint256 public constant STORAGE_COST_PER_BYTE = 1e12; // 1000 gwei per byte
    uint256 public constant MIN_DEPOSIT = 0.001 ether;
    uint256 public constant MAX_FILE_SIZE = 5 * 1024 * 1024 * 1024; // 5GB
    
    struct FileRecord {
        string fileHash;        // SHA-256 hash of the file
        string metadataHash;    // SHA-256 hash of metadata stored on Storj
        string storjPath;       // Storj bucket/path reference
        uint256 size;           // File size in bytes
        uint256 timestamp;      // Upload timestamp
        address owner;          // File owner
        bool exists;            // File exists flag
        bool isPublic;          // Public access flag
    }
    
    struct UserProfile {
        string profileMetadataHash; // SHA-256 hash of profile data on Storj
        string storjProfilePath;    // Storj path for profile metadata
        uint256 totalStorageUsed;  // Total bytes used
        uint256 deposit;            // User's deposit balance
        uint256 fileCount;          // Number of files owned
        bool exists;                // Profile exists flag
    }
    
    struct SharedAccess {
        address sharer;         // Who shared the file
        uint256 expiresAt;      // Expiration timestamp (0 = never)
        bool canDownload;       // Download permission
        bool exists;            // Share exists flag
    }
    
    // Mappings
    mapping(string => FileRecord) public files;              // fileHash => FileRecord
    mapping(address => UserProfile) public userProfiles;    // user => UserProfile
    mapping(address => string[]) public userFiles;          // user => fileHashes[]
    mapping(string => mapping(address => SharedAccess)) public sharedAccess; // fileHash => user => SharedAccess
    mapping(string => address[]) public fileSharedWith;     // fileHash => addresses[]
    
    // Events
    event FileUploaded(
        address indexed owner,
        string indexed fileHash,
        string metadataHash,
        string storjPath,
        uint256 size
    );
    
    event FileShared(
        address indexed owner,
        address indexed recipient,
        string indexed fileHash,
        uint256 expiresAt
    );
    
    event FileDeleted(
        address indexed owner,
        string indexed fileHash
    );
    
    event DepositAdded(
        address indexed user,
        uint256 amount
    );
    
    event ProfileUpdated(
        address indexed user,
        string profileMetadataHash,
        string storjProfilePath
    );
    
    constructor(address initialOwner) Ownable(initialOwner) {}
    
    /**
     * @dev Add deposit to user's account for storage payments
     */
    function addDeposit() external payable {
        require(msg.value >= MIN_DEPOSIT, "Deposit too small");
        
        userProfiles[msg.sender].deposit += msg.value;
        if (!userProfiles[msg.sender].exists) {
            userProfiles[msg.sender].exists = true;
        }
        
        emit DepositAdded(msg.sender, msg.value);
    }
    
    /**
     * @dev Update user profile with hashed metadata stored on Storj
     */
    function updateProfile(
        string calldata profileMetadataHash,
        string calldata storjProfilePath
    ) external {
        require(bytes(profileMetadataHash).length > 0, "Invalid metadata hash");
        require(bytes(storjProfilePath).length > 0, "Invalid Storj path");
        
        UserProfile storage profile = userProfiles[msg.sender];
        profile.profileMetadataHash = profileMetadataHash;
        profile.storjProfilePath = storjProfilePath;
        profile.exists = true;
        
        emit ProfileUpdated(msg.sender, profileMetadataHash, storjProfilePath);
    }
    
    /**
     * @dev Upload file - anchor file hash and metadata hash on-chain
     */
    function uploadFile(
        string calldata fileHash,
        string calldata metadataHash,
        string calldata storjPath,
        uint256 size
    ) external nonReentrant {
        require(bytes(fileHash).length > 0, "Invalid file hash");
        require(bytes(metadataHash).length > 0, "Invalid metadata hash");
        require(bytes(storjPath).length > 0, "Invalid Storj path");
        require(size > 0 && size <= MAX_FILE_SIZE, "Invalid file size");
        require(!files[fileHash].exists, "File already exists");
        
        // Calculate storage cost
        uint256 storageCost = calculateStorageCost(size);
        require(userProfiles[msg.sender].deposit >= storageCost, "Insufficient deposit");
        
        // Deduct storage cost
        userProfiles[msg.sender].deposit -= storageCost;
        
        // Create file record
        files[fileHash] = FileRecord({
            fileHash: fileHash,
            metadataHash: metadataHash,
            storjPath: storjPath,
            size: size,
            timestamp: block.timestamp,
            owner: msg.sender,
            exists: true,
            isPublic: false
        });
        
        // Update user profile
        userFiles[msg.sender].push(fileHash);
        userProfiles[msg.sender].totalStorageUsed += size;
        userProfiles[msg.sender].fileCount += 1;
        
        emit FileUploaded(msg.sender, fileHash, metadataHash, storjPath, size);
    }
    
    /**
     * @dev Share file with another user
     */
    function shareFile(
        string calldata fileHash,
        address recipient,
        uint256 expiresAt,
        bool canDownload
    ) external {
        require(files[fileHash].exists, "File does not exist");
        require(files[fileHash].owner == msg.sender, "Not file owner");
        require(recipient != address(0), "Invalid recipient");
        require(expiresAt == 0 || expiresAt > block.timestamp, "Invalid expiration");
        
        // Create or update shared access
        if (!sharedAccess[fileHash][recipient].exists) {
            fileSharedWith[fileHash].push(recipient);
        }
        
        sharedAccess[fileHash][recipient] = SharedAccess({
            sharer: msg.sender,
            expiresAt: expiresAt,
            canDownload: canDownload,
            exists: true
        });
        
        emit FileShared(msg.sender, recipient, fileHash, expiresAt);
    }
    
    /**
     * @dev Delete file (mark as deleted, actual deletion from Storj handled off-chain)
     */
    function deleteFile(string calldata fileHash) external {
        require(files[fileHash].exists, "File does not exist");
        require(files[fileHash].owner == msg.sender, "Not file owner");
        
        // Update user profile
        userProfiles[msg.sender].totalStorageUsed -= files[fileHash].size;
        userProfiles[msg.sender].fileCount -= 1;
        
        // Remove from user's file list
        _removeFileFromUserList(msg.sender, fileHash);
        
        // Mark as deleted
        files[fileHash].exists = false;
        
        emit FileDeleted(msg.sender, fileHash);
    }
    
    /**
     * @dev Check if user can access file
     */
    function canAccessFile(address user, string calldata fileHash) external view returns (bool) {
        FileRecord memory file = files[fileHash];
        if (!file.exists) return false;
        if (file.owner == user) return true;
        if (file.isPublic) return true;
        
        SharedAccess memory access = sharedAccess[fileHash][user];
        if (!access.exists) return false;
        if (access.expiresAt != 0 && access.expiresAt <= block.timestamp) return false;
        
        return true;
    }
    
    /**
     * @dev Get user's files
     */
    function getUserFiles(address user) external view returns (string[] memory) {
        return userFiles[user];
    }
    
    /**
     * @dev Get file info
     */
    function getFile(string calldata fileHash) external view returns (FileRecord memory) {
        return files[fileHash];
    }
    
    /**
     * @dev Calculate storage cost for file size
     */
    function calculateStorageCost(uint256 size) public pure returns (uint256) {
        return size * STORAGE_COST_PER_BYTE;
    }
    
    /**
     * @dev Withdraw unused deposit
     */
    function withdraw(uint256 amount) external nonReentrant {
        require(amount > 0, "Invalid amount");
        require(userProfiles[msg.sender].deposit >= amount, "Insufficient balance");
        
        userProfiles[msg.sender].deposit -= amount;
        
        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Withdrawal failed");
    }
    
    /**
     * @dev Remove file from user's file list (internal)
     */
    function _removeFileFromUserList(address user, string calldata fileHash) internal {
        string[] storage files = userFiles[user];
        for (uint256 i = 0; i < files.length; i++) {
            if (keccak256(bytes(files[i])) == keccak256(bytes(fileHash))) {
                files[i] = files[files.length - 1];
                files.pop();
                break;
            }
        }
    }
    
    /**
     * @dev Emergency functions (owner only)
     */
    function emergencyWithdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        
        (bool success, ) = payable(owner()).call{value: balance}("");
        require(success, "Emergency withdrawal failed");
    }
}