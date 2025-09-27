# Mostlyflys 🚀

> **Decentralized Dropbox Replica** - Secure file storage on Storj with Base blockchain anchoring

[![Deploy](https://github.com/your-org/mostlyflys/actions/workflows/deploy.yml/badge.svg)](https://github.com/your-org/mostlyflys/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Mostlyflys** is a fully decentralized Dropbox alternative that combines the power of **Storj decentralized storage** with **Base blockchain** for immutable file anchoring. Built with privacy-first principles, end-to-end encryption, and multiple authentication methods.

## ✨ Key Features

### 🔐 **Multi-Authentication System**
- **Web3 Wallet**: Connect with MetaMask, WalletConnect on Base blockchain
- **Email OTP**: Secure 6-digit codes via SendGrid integration  
- **Google OAuth**: Single sign-on with Google accounts
- **Unified Profile**: Link multiple auth methods to one account

### 🗄️ **Decentralized Storage**
- **Storj Network**: 99.999999999% durability with global node distribution
- **Client-side Encryption**: AES-256-CBC with user-controlled keys
- **Chunked Uploads**: Support for files up to 5GB with progress tracking
- **Hash Verification**: SHA-256 and MD5 integrity checking

### ⛓️ **Blockchain Integration**
- **Base Chain Priority**: Optimized for Base L2 with low gas fees
- **Smart Contract Registry**: All file hashes anchored on-chain
- **Immutable Ownership**: Blockchain-verified file ownership
- **Multi-chain Support**: Base, Base Sepolia, Ethereum fallback

### 📤 **Advanced Sharing**
- **Secure Share Links**: Cryptographically secure URLs
- **Access Control**: Password protection and expiration dates
- **Download Tracking**: Monitor file access and downloads
- **Public/Private**: Flexible visibility settings

### 🎨 **User Experience**
- **Drag & Drop**: Intuitive file upload interface
- **Real-time Progress**: Live upload/download progress bars
- **Responsive Design**: Mobile-friendly Tailwind CSS UI
- **File Management**: Complete CRUD operations

## 🚀 Quick Start

### Prerequisites
- **Node.js 18+**
- **Docker & Docker Compose**
- **Base blockchain wallet** (MetaMask recommended)
- **Storj account** with access grant
- **SendGrid account** for email auth
- **Google Cloud Console** for OAuth

### 1. Clone & Install
```bash
git clone https://github.com/your-org/mostlyflys.git
cd mostlyflys
npm install
```

### 2. Environment Setup
```bash
cp .env.example .env
# Edit .env with your configuration (see Configuration section)
```

### 3. Smart Contract Deployment
```bash
# Deploy to Base Sepolia (testnet)
npm run deploy:testnet

# Deploy to Base mainnet (production)
npm run deploy
```

### 4. Development Server
```bash
npm run dev
# Open http://localhost:5173
```

### 5. Production Deployment
```bash
# Using Docker Compose
docker-compose up -d

# Or using Docker
docker build -t mostlyflys .
docker run -p 3000:3000 --env-file .env mostlyflys
```

## ⚙️ Configuration

### Base Blockchain Setup
1. **Get Base ETH**: Bridge ETH to Base at [bridge.base.org](https://bridge.base.org)
2. **Private Key**: Export from MetaMask (Settings → Security → Export Private Key)
3. **BaseScan API**: Get API key at [basescan.org/apis](https://basescan.org/apis)

```bash
BASE_RPC_URL=https://mainnet.base.org
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
PRIVATE_KEY=your_private_key_here
BASESCAN_API_KEY=your_basescan_api_key
```

### Storj Storage Setup
1. **Create Account**: Sign up at [storj.io](https://storj.io)
2. **Generate Access Grant**: In Storj Console → Access → Create Access Grant
3. **Create Bucket**: Name it `mostlyflys-files` or customize

```bash
STORJ_ACCESS_GRANT=your_storj_access_grant
STORJ_BUCKET=mostlyflys-files
STORJ_SATELLITE=https://www.storj.io/dcs-satellite
```

### SendGrid Email Setup
1. **Create Account**: Sign up at [sendgrid.com](https://sendgrid.com)
2. **Get API Key**: Settings → API Keys → Create API Key
3. **Verify Domain**: Sender Authentication → Domain Authentication

```bash
SENDGRID_API_KEY=your_sendgrid_api_key
SENDGRID_FROM_EMAIL=noreply@yourdomain.com
```

### Google OAuth Setup
1. **Google Cloud Console**: Create project at [console.cloud.google.com](https://console.cloud.google.com)
2. **Enable APIs**: Enable Google+ API and OAuth2 API
3. **Create Credentials**: Create OAuth 2.0 Client ID
4. **Set Redirect URI**: Add `https://yourdomain.com/auth/google/callback`

```bash
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=https://yourdomain.com/auth/google/callback
```

## 🏗️ Architecture

### Frontend Stack
- **SvelteKit**: Reactive framework with TypeScript
- **Tailwind CSS**: Utility-first styling
- **Viem**: TypeScript-native Web3 library
- **Web Crypto API**: Client-side encryption

### Backend Stack
- **SvelteKit Server**: API routes and SSR
- **Storj SDK**: Decentralized storage integration
- **Hardhat**: Smart contract development
- **SendGrid**: Email delivery service

### Blockchain Stack
- **Base L2**: Primary blockchain (Chain ID: 8453)
- **Solidity 0.8.20**: Smart contract language
- **OpenZeppelin**: Security-audited contract libraries
- **Viem**: Blockchain interaction library

### Infrastructure
- **Docker**: Containerized deployment
- **GitHub Actions**: CI/CD pipeline
- **Redis**: Session storage and caching
- **Nginx**: Reverse proxy and SSL termination

## 📋 Smart Contracts

### MostlyflysRegistry.sol
Main registry contract deployed on Base blockchain:

```solidity
// Key functions
function uploadFile(string fileHash, string metadataHash, string storjPath, uint256 size)
function shareFile(string fileHash, address recipient, uint256 expiresAt, bool canDownload)
function deleteFile(string fileHash)
function canAccessFile(address user, string fileHash) returns (bool)
```

**Contract Addresses:**
- **Base Mainnet**: `0x...` (deployed via CI/CD)
- **Base Sepolia**: `0x...` (testnet)

## 🔒 Security Features

### Encryption
- **AES-256-CBC**: File encryption with PBKDF2 key derivation
- **SHA-256**: File and metadata hashing
- **Web3 Keys**: Wallet signature-derived encryption keys

### Access Control
- **Multi-signature**: Wallet signatures for critical operations
- **Rate Limiting**: Configurable request limits
- **CSRF Protection**: Cross-site request forgery prevention
- **Content Security Policy**: XSS attack mitigation

### Privacy
- **Metadata Hashing**: All metadata hashed before Storj storage
- **Zero-Knowledge**: No plaintext data stored on blockchain
- **User Controlled**: Users own their encryption keys

## 🧪 Testing

### Run Tests
```bash
# Frontend tests
npm run test

# Smart contract tests
npm run test:contracts

# End-to-end tests
npm run test:e2e

# Coverage report
npm run test:coverage
```

### Test Networks
- **Base Sepolia**: ChainID 84532 (testnet)
- **Hardhat Local**: ChainID 31337 (development)

## 🚀 Deployment

### Staging Deployment
```bash
# Automatic on main branch push
git push origin main
```

### Production Deployment
```bash
# Manual trigger with environment selection
gh workflow run deploy.yml -f environment=production
```

### Environment URLs
- **Production**: https://mostlyflys.com
- **Staging**: https://staging.mostlyflys.com
- **Development**: http://localhost:5173

## 📊 Monitoring

### Health Checks
- **Application**: `/health` endpoint
- **Database**: Connection and query tests
- **Blockchain**: Contract interaction tests
- **Storj**: Storage connectivity tests

### Logging
- **Structured Logs**: JSON format with correlation IDs
- **Error Tracking**: Sentry integration
- **Performance**: Request timing and memory usage
- **Security**: Authentication and access logs

## 🛠️ Development

### Local Development
```bash
# Start development server
npm run dev

# Run with hot reload
npm run dev -- --host

# Build for production
npm run build

# Preview production build
npm run preview
```

### Code Quality
```bash
# Lint code
npm run lint

# Format code
npm run format

# Type checking
npm run check

# Pre-commit checks
npm run pre-commit
```

## 🔧 API Reference

### Authentication Endpoints
```bash
POST /auth/web3/challenge     # Get signing challenge
POST /auth/web3/verify        # Verify wallet signature
POST /auth/email/send-otp     # Send email OTP
POST /auth/email/verify-otp   # Verify email OTP
GET  /auth/google            # Google OAuth redirect
POST /auth/logout            # Logout user
```

### File Management Endpoints
```bash
GET    /api/files           # List user files
POST   /api/files           # Upload file
GET    /api/files/:id       # Get file metadata
DELETE /api/files/:id       # Delete file
POST   /api/files/:id/share # Create share link
```

### Sharing Endpoints
```bash
GET  /api/share/:id         # Get shared file metadata
POST /api/share/:id         # Download shared file
```

## 🤝 Contributing

1. **Fork** the repository
2. **Create** feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** changes (`git commit -m 'Add amazing feature'`)
4. **Push** branch (`git push origin feature/amazing-feature`)
5. **Open** Pull Request

### Development Guidelines
- Follow TypeScript best practices
- Write comprehensive tests
- Update documentation
- Follow semantic commit messages
- Ensure security best practices


## 🙏 Acknowledgments

- **Storj**: Decentralized cloud storage infrastructure
- **Base**: Ethereum L2 blockchain platform
- **SvelteKit**: Modern web application framework
- **OpenZeppelin**: Security-focused smart contract library
- **Viem**: TypeScript-native Web3 library

)

---

**Built with ❤️ by the Mostlyflys Team**

*Empowering users with true data ownership through decentralization*