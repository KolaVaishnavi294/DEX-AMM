# Decentralized Exchange with Automated Market Maker Protocol Project

## Overview
- This project implements a simplified Decentralized Exchange (DEX) based on the Automated Market Maker (AMM) model, similar to Uniswap V2.  
- The DEX allows users to add and remove liquidity, swap between two ERC-20 tokens, and earn trading fees as liquidity providers, all without using order books or centralized intermediaries.
- The implementation demonstrates how modern DeFi protocols enable permissionless and trustless token trading using smart contracts.

---

## Features
- Initial and subsequent liquidity provision
- Liquidity removal with proportional share calculation
- Token swaps using the constant product formula (x * y = k)
- 0.3% trading fee distributed to liquidity providers
- LP token accounting using internal liquidity tracking
- Event emission for liquidity and swap actions
- Full unit test coverage (25+ test cases)
- Dockerized test and build environment

---

## Architecture
The project consists of two main smart contracts:

### 1. DEX.sol
- Core AMM contract
- Manages token reserves
- Handles liquidity provision and removal
- Executes swaps using constant product pricing
- Tracks LP shares internally
- Collects and distributes fees implicitly through reserve growth

### 2. MockERC20.sol
- Simple ERC-20 token used for testing
- Allows minting for test scenarios
- Represents Token A and Token B in the DEX

The DEX contract directly interacts with ERC-20 tokens using safe transfers and maintains its own reserve accounting.

---

## Mathematical Implementation

### Constant Product Formula
The AMM uses the invariant:

x * y = k

Where:
- x = reserve of Token A
- y = reserve of Token B
- k = constant value

After each swap, the value of `k` never decreases.  
Due to fees remaining in the pool, `k` slightly increases over time, benefiting liquidity providers.

---

### Fee Calculation
Each swap applies a **0.3% fee**:

amountInWithFee = amountIn * 997
numerator = amountInWithFee * reserveOut
denominator = (reserveIn * 1000) + amountInWithFee
amountOut = numerator / denominator


- Only 99.7% of the input amount is used in the swap
- The remaining 0.3% stays in the pool
- Fees are earned implicitly when LPs withdraw liquidity

---

### LP Token Minting

#### Initial Liquidity:
For the first liquidity provider:


liquidityMinted = sqrt(amountA * amountB)


This sets the initial price of the pool.

#### Subsequent Liquidity:
Liquidity must be added in the existing reserve ratio:


liquidityMinted = (amountA * totalLiquidity) / reserveA


LP ownership is proportional to total liquidity.

---

### Liquidity Removal:
When removing liquidity:


amountA = (liquidityBurned * reserveA) / totalLiquidity
amountB = (liquidityBurned * reserveB) / totalLiquidity


This ensures fair and proportional withdrawal.

---

## Setup Instructions

### Prerequisites
- Node.js (v18 recommended)
- Docker & Docker Compose
- Git

---

### Installation (Using Docker)

1. Clone the repository:
```bash
git clone <your-repo-url>
cd dex-amm
```

Start Docker:
```bash
docker-compose up -d
```

Compile contracts:
```bash
docker-compose exec app npm run compile
```

Run tests:
```bash
docker-compose exec app npm test
```

Run coverage:
```bash
docker-compose exec app npm run coverage
```

Stop Docker:
```bash
docker-compose down
```
Running Tests Locally (Without Docker)
```bash
npm install
npx hardhat compile
npx hardhat test
npx hardhat coverage
```
---

## Contract Addresses

This project is intended for local development and testing.
No public testnet deployments are included.

---

## Known Limitations

- Supports only a single token pair

- No slippage protection (minAmountOut)

- No deadline parameter for swaps

- No flash swap functionality

- No multi-pair factory contract

These features can be added as future enhancements.

## Security Considerations

- Uses Solidity 0.8+ with built-in overflow/underflow protection

- Input validation for zero amounts and insufficient liquidity

- Reentrancy protection using ReentrancyGuard

- Fee logic ensures invariant safety (k never decreases)

- All state changes occur before external calls

- Direct token transfers to the contract are treated as donated liquidity

---

## Conclusion

This project demonstrates the core mechanics of an AMM-based decentralized exchange.
By completing this implementation, the fundamental principles behind DeFi trading, liquidity pools, and automated pricing are clearly illustrated.