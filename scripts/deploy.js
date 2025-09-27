const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("🚀 Deploying Mostlyflys to Base blockchain...\n");

  // Get network info
  const network = await ethers.provider.getNetwork();
  console.log(`📡 Network: ${network.name} (Chain ID: ${network.chainId})`);

  // Get deployer account
  const [deployer] = await ethers.getSigners();
  const deployerAddress = await deployer.getAddress();
  const balance = await ethers.provider.getBalance(deployerAddress);
  
  console.log(`👤 Deployer: ${deployerAddress}`);
  console.log(`💰 Balance: ${ethers.formatEther(balance)} ETH\n`);

  // Check if we have enough balance for deployment
  if (balance < ethers.parseEther("0.01")) {
    console.error("❌ Insufficient balance for deployment. Need at least 0.01 ETH");
    process.exit(1);
  }

  try {
    // Deploy MostlyflysRegistry contract
    console.log("📋 Deploying MostlyflysRegistry contract...");
    
    const MostlyflysRegistry = await ethers.getContractFactory("MostlyflysRegistry");
    
    // Deploy with deployer as initial owner
    const registry = await MostlyflysRegistry.deploy(deployerAddress);
    
    console.log("⏳ Waiting for deployment transaction...");
    await registry.waitForDeployment();
    
    const registryAddress = await registry.getAddress();
    console.log(`✅ MostlyflysRegistry deployed to: ${registryAddress}`);

    // Verify basic contract functionality
    console.log("\n🔍 Verifying contract deployment...");
    
    const owner = await registry.owner();
    const minDeposit = await registry.MIN_DEPOSIT();
    const maxFileSize = await registry.MAX_FILE_SIZE();
    const storageCostPerByte = await registry.STORAGE_COST_PER_BYTE();
    
    console.log(`👤 Contract Owner: ${owner}`);
    console.log(`💵 Min Deposit: ${ethers.formatEther(minDeposit)} ETH`);
    console.log(`📁 Max File Size: ${maxFileSize.toString()} bytes (${Math.round(Number(maxFileSize) / (1024 * 1024 * 1024))} GB)`);
    console.log(`💾 Storage Cost: ${storageCostPerByte.toString()} wei per byte`);

    // Save deployment info
    const deploymentInfo = {
      network: {
        name: network.name,
        chainId: Number(network.chainId)
      },
      deployer: deployerAddress,
      contracts: {
        MostlyflysRegistry: {
          address: registryAddress,
          deploymentHash: registry.deploymentTransaction()?.hash,
          blockNumber: await ethers.provider.getBlockNumber()
        }
      },
      deployedAt: new Date().toISOString(),
      constants: {
        minDeposit: minDeposit.toString(),
        maxFileSize: maxFileSize.toString(),
        storageCostPerByte: storageCostPerByte.toString()
      }
    };

    // Write deployment info to file
    const deploymentsDir = path.join(__dirname, "..", "deployments");
    if (!fs.existsSync(deploymentsDir)) {
      fs.mkdirSync(deploymentsDir, { recursive: true });
    }

    const deploymentFile = path.join(deploymentsDir, `${network.name}-${network.chainId}.json`);
    fs.writeFileSync(deploymentFile, JSON.stringify(deploymentInfo, null, 2));
    console.log(`\n📄 Deployment info saved to: ${deploymentFile}`);

    // Update frontend constants
    const constantsPath = path.join(__dirname, "..", "src", "lib", "constants.ts");
    
    let constantsContent = `// Mostlyflys Constants - Auto-generated from deployment
export const NETWORK_INFO = ${JSON.stringify(deploymentInfo.network, null, 2)};

export const CONTRACT_ADDRESSES = {
  REGISTRY: "${registryAddress}"
};

export const CONTRACT_CONSTANTS = {
  MIN_DEPOSIT: "${minDeposit.toString()}",
  MAX_FILE_SIZE: ${maxFileSize.toString()},
  STORAGE_COST_PER_BYTE: "${storageCostPerByte.toString()}"
};

// Base blockchain configuration
export const BASE_CONFIG = {
  chainId: 8453,
  name: 'Base',
  currency: 'ETH',
  rpcUrl: 'https://mainnet.base.org',
  blockExplorer: 'https://basescan.org'
};

export const BASE_SEPOLIA_CONFIG = {
  chainId: 84532,
  name: 'Base Sepolia',
  currency: 'ETH',
  rpcUrl: 'https://sepolia.base.org',
  blockExplorer: 'https://sepolia.basescan.org'
};

// Storj configuration
export const STORJ_CONFIG = {
  satellite: 'https://www.storj.io/dcs-satellite',
  bucket: 'mostlyflys-files'
};

// File upload constraints
export const FILE_CONSTRAINTS = {
  maxSize: ${maxFileSize.toString()}, // 5GB
  allowedTypes: ['*'], // All file types allowed
  chunkSize: 1024 * 1024 // 1MB chunks
};

// Authentication configuration
export const AUTH_CONFIG = {
  sessionTimeout: 24 * 60 * 60 * 1000, // 24 hours
  otpValidityMinutes: 5,
  maxLoginAttempts: 3
};
`;

    fs.writeFileSync(constantsPath, constantsContent);
    console.log(`📝 Frontend constants updated: ${constantsPath}`);

    // Generate ABI file for frontend
    const abiPath = path.join(__dirname, "..", "src", "lib", "abi");
    if (!fs.existsSync(abiPath)) {
      fs.mkdirSync(abiPath, { recursive: true });
    }

    const artifactPath = path.join(__dirname, "..", "artifacts", "contracts", "MostlyflysRegistry.sol", "MostlyflysRegistry.json");
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    
    const abiFile = path.join(abiPath, "MostlyflysRegistry.json");
    fs.writeFileSync(abiFile, JSON.stringify(artifact.abi, null, 2));
    console.log(`📋 Contract ABI exported: ${abiFile}`);

    // Success summary
    console.log("\n🎉 Deployment Complete!");
    console.log("=======================");
    console.log(`📍 Registry Contract: ${registryAddress}`);
    console.log(`🌐 Network: ${network.name}`);
    console.log(`⛽ Gas Used: ~${ethers.formatEther(await ethers.provider.getBalance(deployerAddress) < balance ? balance - await ethers.provider.getBalance(deployerAddress) : 0)} ETH`);
    console.log("\n📋 Next Steps:");
    console.log("1. Update your .env file with the contract address");
    console.log("2. Configure your Storj credentials");
    console.log("3. Set up SendGrid for email authentication");
    console.log("4. Configure Google OAuth credentials");
    console.log("5. Deploy the frontend to production");
    
    // If on testnet, provide testnet-specific instructions
    if (network.chainId === 84532n) {
      console.log("\n🧪 Base Sepolia Testnet Deployment:");
      console.log("- Get testnet ETH from: https://bridge.base.org/");
      console.log("- View contract on explorer: https://sepolia.basescan.org/address/" + registryAddress);
      console.log("- Switch MetaMask to Base Sepolia for testing");
    } else if (network.chainId === 8453n) {
      console.log("\n🚀 Base Mainnet Deployment:");
      console.log("- View contract on explorer: https://basescan.org/address/" + registryAddress);
      console.log("- Make sure to fund the contract for operations");
    }

  } catch (error) {
    console.error("❌ Deployment failed:");
    console.error(error);
    process.exit(1);
  }
}

// Handle script execution
if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { main };