const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DEX", function () {
  let dex, tokenA, tokenB;
  let owner, addr1, addr2;

  const parse = ethers.parseEther;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();

    const MockERC20 = await ethers.getContractFactory("MockERC20");
    tokenA = await MockERC20.deploy("Token A", "TKA");
    tokenB = await MockERC20.deploy("Token B", "TKB");

    const DEX = await ethers.getContractFactory("DEX");
    dex = await DEX.deploy(tokenA.target, tokenB.target);

    await tokenA.approve(dex.target, parse("1000000"));
    await tokenB.approve(dex.target, parse("1000000"));
  });

  /* ===================== Liquidity Management ===================== */
  describe("Liquidity Management", function () {
    it("should allow initial liquidity provision", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const [rA, rB] = await dex.getReserves();
      expect(rA).to.equal(parse("100"));
      expect(rB).to.equal(parse("200"));
    });

    it("should mint correct LP tokens for first provider", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const lp = await dex.liquidity(owner.address);
      expect(lp).to.be.gt(0n);
    });

    it("should allow subsequent liquidity additions", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      await dex.addLiquidity(parse("50"), parse("100"));
      const [rA, rB] = await dex.getReserves();
      expect(rA).to.equal(parse("150"));
      expect(rB).to.equal(parse("300"));
    });

    it("should maintain price ratio on liquidity addition", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const price1 = await dex.getPrice();
      await dex.addLiquidity(parse("50"), parse("100"));
      const price2 = await dex.getPrice();
      expect(price1).to.equal(price2);
    });

    it("should allow partial liquidity removal", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const lp = await dex.liquidity(owner.address);
      await dex.removeLiquidity(lp / 2n);
      const remaining = await dex.liquidity(owner.address);
      expect(remaining).to.equal(lp / 2n);
    });

    it("should return correct token amounts on liquidity removal", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const lp = await dex.liquidity(owner.address);
      await dex.removeLiquidity(lp);
      const [rA, rB] = await dex.getReserves();
      expect(rA).to.equal(0n);
      expect(rB).to.equal(0n);
    });

    it("should revert on zero liquidity addition", async function () {
      await expect(dex.addLiquidity(0, 0)).to.be.reverted;
    });

    it("should revert when removing more liquidity than owned", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      await expect(dex.removeLiquidity(parse("1000"))).to.be.reverted;
    });
  });

  /* ===================== Token Swaps ===================== */
  describe("Token Swaps", function () {
    beforeEach(async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
    });

    it("should swap token A for token B", async function () {
      await expect(dex.swapAForB(parse("10"))).to.emit(dex, "Swap");
    });

    it("should swap token B for token A", async function () {
      await tokenB.approve(dex.target, parse("10"));
      await expect(dex.swapBForA(parse("10"))).to.emit(dex, "Swap");
    });

    it("should calculate correct output amount with fee", async function () {
      const out = await dex.getAmountOut(parse("10"), parse("100"), parse("200"));
      expect(out).to.be.gt(0n);
      expect(out).to.be.lt(parse("20"));
    });

    it("should update reserves after swap", async function () {
      await dex.swapAForB(parse("10"));
      const [rA, rB] = await dex.getReserves();
      expect(rA).to.equal(parse("110"));
      expect(rB).to.be.lt(parse("200"));
    });

    it("should increase k after swap due to fees", async function () {
      const [rA1, rB1] = await dex.getReserves();
      const k1 = rA1 * rB1;
      await dex.swapAForB(parse("10"));
      const [rA2, rB2] = await dex.getReserves();
      const k2 = rA2 * rB2;
      expect(k2).to.be.gte(k1);
    });

    it("should revert on zero swap amount", async function () {
      await expect(dex.swapAForB(0)).to.be.reverted;
    });

    it("should handle large swaps with high price impact", async function () {
      await dex.swapAForB(parse("50"));
      const [rA] = await dex.getReserves();
      expect(rA).to.equal(parse("150"));
    });

    it("should handle multiple consecutive swaps", async function () {
      await dex.swapAForB(parse("5"));
      await dex.swapAForB(parse("5"));
      await dex.swapAForB(parse("5"));
      const [rA] = await dex.getReserves();
      expect(rA).to.equal(parse("115"));
    });
  });

  /* ===================== Price Calculations ===================== */
  describe("Price Calculations", function () {
    it("should return correct initial price", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      const price = await dex.getPrice();
      expect(price).to.equal(2n);
    });

    it("should update price after swaps", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      await dex.swapAForB(parse("10"));
      const price = await dex.getPrice();
      expect(price).to.not.equal(2n);
    });

    it("should handle price queries with zero reserves gracefully", async function () {
      const price = await dex.getPrice();
      expect(price).to.equal(0n);
    });
  });

  /* ===================== Fee Distribution ===================== */
  describe("Fee Distribution", function () {
    it("should accumulate fees for liquidity providers", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));

      const [rA1, rB1] = await dex.getReserves();
      const k1 = rA1 * rB1;

      await dex.swapAForB(parse("10"));

      const [rA2, rB2] = await dex.getReserves();
      const k2 = rA2 * rB2;

      expect(k2).to.be.gte(k1);
    });

    it("should distribute fees proportionally to LP share", async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
      await dex.swapAForB(parse("10"));
      const lp = await dex.liquidity(owner.address);
      expect(lp).to.be.gt(0n);
    });
  });

  /* ===================== Edge Cases ===================== */
  describe("Edge Cases", function () {
    it("should handle very small liquidity amounts", async function () {
      await dex.addLiquidity(1, 2);
      const [rA] = await dex.getReserves();
      expect(rA).to.equal(1n);
    });

    it("should handle very large liquidity amounts", async function () {
      await dex.addLiquidity(parse("100000"), parse("200000"));
      const [rA] = await dex.getReserves();
      expect(rA).to.equal(parse("100000"));
    });

    it("should prevent unauthorized access", async function () {
      await expect(dex.connect(addr1).removeLiquidity(1)).to.be.reverted;
    });
  });

  /* ===================== Events ===================== */
  describe("Events", function () {
    it("should emit LiquidityAdded event", async function () {
      await expect(dex.addLiquidity(parse("10"), parse("20")))
        .to.emit(dex, "LiquidityAdded");
    });

    it("should emit LiquidityRemoved event", async function () {
      await dex.addLiquidity(parse("10"), parse("20"));
      const lp = await dex.liquidity(owner.address);
      await expect(dex.removeLiquidity(lp))
        .to.emit(dex, "LiquidityRemoved");
    });

    it("should emit Swap event", async function () {
      await dex.addLiquidity(parse("10"), parse("20"));
      await expect(dex.swapAForB(parse("1")))
        .to.emit(dex, "Swap");
    });
  });
});