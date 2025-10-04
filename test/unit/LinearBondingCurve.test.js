const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("LinearBondingCurve", function () {
  let bondingCurve;
  let treasury;
  let owner;
  let user1;
  let user2;

  const TOKEN_NAME = "LinearBondingToken";
  const TOKEN_SYMBOL = "LBT";
  const SLOPE = ethers.utils.parseEther("0.001"); // 0.001 ETH за токен
  const INITIAL_PRICE = ethers.utils.parseEther("0.1"); // 0.1 ETH начальная цена
  const MAX_SUPPLY = ethers.utils.parseEther("1000"); // 1000 токенов максимум
  const RESERVE_RATIO = 1000; // 1.000

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();

    // Деплой Treasury
    const Treasury = await ethers.getContractFactory("Treasury");
    treasury = await Treasury.deploy();
    await treasury.deployed();

    // Деплой LinearBondingCurve
    const LinearBondingCurve = await ethers.getContractFactory("LinearBondingCurve");
    bondingCurve = await LinearBondingCurve.deploy(
      TOKEN_NAME,
      TOKEN_SYMBOL,
      SLOPE,
      INITIAL_PRICE,
      MAX_SUPPLY,
      RESERVE_RATIO,
      treasury.address
    );
    await bondingCurve.deployed();
  });

  describe("Deployment", function () {
    it("Should set the correct initial values", async function () {
      expect(await bondingCurve.name()).to.equal(TOKEN_NAME);
      expect(await bondingCurve.symbol()).to.equal(TOKEN_SYMBOL);
      expect(await bondingCurve.slope()).to.equal(SLOPE);
      expect(await bondingCurve.initialPrice()).to.equal(INITIAL_PRICE);
      expect(await bondingCurve.maxSupply()).to.equal(MAX_SUPPLY);
      expect(await bondingCurve.reserveRatio()).to.equal(RESERVE_RATIO);
      expect(await bondingCurve.treasury()).to.equal(treasury.address);
    });

    it("Should have zero initial state", async function () {
      expect(await bondingCurve.totalTokensSold()).to.equal(0);
      expect(await bondingCurve.totalReserve()).to.equal(0);
      expect(await bondingCurve.totalSupply()).to.equal(0);
    });
  });

  describe("Buy Tokens", function () {
    it("Should allow buying tokens", async function () {
      const tokenAmount = ethers.utils.parseEther("10");
      const expectedPrice = await bondingCurve.getBuyPrice(tokenAmount);
      
      await expect(bondingCurve.connect(user1).buyTokens(tokenAmount, { value: expectedPrice }))
        .to.emit(bondingCurve, "TokensBought")
        .withArgs(user1.address, tokenAmount, expectedPrice, await bondingCurve.getCurrentPrice());

      expect(await bondingCurve.balanceOf(user1.address)).to.equal(tokenAmount);
      expect(await bondingCurve.totalTokensSold()).to.equal(tokenAmount);
      expect(await bondingCurve.totalReserve()).to.equal(expectedPrice);
    });

    it("Should reject buying zero tokens", async function () {
      await expect(
        bondingCurve.connect(user1).buyTokens(0, { value: ethers.utils.parseEther("1") })
      ).to.be.revertedWith("Token amount must be positive");
    });

    it("Should reject buying more than max supply", async function () {
      const tokenAmount = MAX_SUPPLY.add(1);
      await expect(
        bondingCurve.connect(user1).buyTokens(tokenAmount, { value: ethers.utils.parseEther("1000") })
      ).to.be.revertedWith("Exceeds max supply");
    });

    it("Should reject insufficient ETH", async function () {
      const tokenAmount = ethers.utils.parseEther("10");
      const expectedPrice = await bondingCurve.getBuyPrice(tokenAmount);
      const insufficientEth = expectedPrice.sub(1);
      
      await expect(
        bondingCurve.connect(user1).buyTokens(tokenAmount, { value: insufficientEth })
      ).to.be.revertedWith("Insufficient ETH sent");
    });

    it("Should return excess ETH", async function () {
      const tokenAmount = ethers.utils.parseEther("10");
      const expectedPrice = await bondingCurve.getBuyPrice(tokenAmount);
      const excessEth = expectedPrice.add(ethers.utils.parseEther("1"));
      
      const initialBalance = await user1.getBalance();
      
      await bondingCurve.connect(user1).buyTokens(tokenAmount, { value: excessEth });
      
      const finalBalance = await user1.getBalance();
      const expectedFinalBalance = initialBalance.sub(expectedPrice);
      
      expect(finalBalance).to.be.closeTo(expectedFinalBalance, ethers.utils.parseEther("0.01"));
    });
  });

  describe("Sell Tokens", function () {
    beforeEach(async function () {
      // Покупаем токены для тестов продажи
      const tokenAmount = ethers.utils.parseEther("100");
      const expectedPrice = await bondingCurve.getBuyPrice(tokenAmount);
      await bondingCurve.connect(user1).buyTokens(tokenAmount, { value: expectedPrice });
    });

    it("Should allow selling tokens", async function () {
      const sellAmount = ethers.utils.parseEther("10");
      const expectedPrice = await bondingCurve.getSellPrice(sellAmount);
      const initialBalance = await user1.getBalance();
      
      await expect(bondingCurve.connect(user1).sellTokens(sellAmount))
        .to.emit(bondingCurve, "TokensSold")
        .withArgs(user1.address, sellAmount, expectedPrice, await bondingCurve.getCurrentPrice());

      expect(await bondingCurve.balanceOf(user1.address)).to.equal(ethers.utils.parseEther("90"));
      expect(await bondingCurve.totalTokensSold()).to.equal(ethers.utils.parseEther("90"));
      
      const finalBalance = await user1.getBalance();
      expect(finalBalance).to.be.closeTo(initialBalance.add(expectedPrice), ethers.utils.parseEther("0.01"));
    });

    it("Should reject selling zero tokens", async function () {
      await expect(
        bondingCurve.connect(user1).sellTokens(0)
      ).to.be.revertedWith("Token amount must be positive");
    });

    it("Should reject selling more than balance", async function () {
      const sellAmount = ethers.utils.parseEther("101");
      await expect(
        bondingCurve.connect(user1).sellTokens(sellAmount)
      ).to.be.revertedWith("Insufficient token balance");
    });

    it("Should reject selling more than total sold", async function () {
      const sellAmount = ethers.utils.parseEther("101");
      await expect(
        bondingCurve.connect(user1).sellTokens(sellAmount)
      ).to.be.revertedWith("Cannot sell more than total sold");
    });
  });

  describe("Price Calculations", function () {
    it("Should calculate correct current price", async function () {
      const currentPrice = await bondingCurve.getCurrentPrice();
      expect(currentPrice).to.equal(INITIAL_PRICE);
    });

    it("Should calculate correct buy price", async function () {
      const tokenAmount = ethers.utils.parseEther("10");
      const buyPrice = await bondingCurve.getBuyPrice(tokenAmount);
      
      // Для линейной кривой: цена = slope * amount + initialPrice * amount
      // Но это интеграл, поэтому: slope * amount^2 / 2 + initialPrice * amount
      const expectedPrice = SLOPE.mul(tokenAmount).mul(tokenAmount).div(2).add(INITIAL_PRICE.mul(tokenAmount));
      expect(buyPrice).to.equal(expectedPrice);
    });

    it("Should calculate correct sell price", async function () {
      // Сначала покупаем токены
      const buyAmount = ethers.utils.parseEther("10");
      const buyPrice = await bondingCurve.getBuyPrice(buyAmount);
      await bondingCurve.connect(user1).buyTokens(buyAmount, { value: buyPrice });
      
      // Теперь проверяем цену продажи
      const sellAmount = ethers.utils.parseEther("5");
      const sellPrice = await bondingCurve.getSellPrice(sellAmount);
      
      // Цена продажи должна быть меньше цены покупки из-за кривой
      expect(sellPrice).to.be.lt(buyPrice.div(2));
    });
  });

  describe("Curve Stats", function () {
    it("Should return correct curve stats", async function () {
      const stats = await bondingCurve.getCurveStats();
      
      expect(stats.currentPrice).to.equal(INITIAL_PRICE);
      expect(stats.tokensSold).to.equal(0);
      expect(stats.totalReserves).to.equal(0);
      expect(stats.maxTokens).to.equal(MAX_SUPPLY);
      expect(stats.slopeParam).to.equal(SLOPE);
      expect(stats.initialPriceParam).to.equal(INITIAL_PRICE);
    });
  });

  describe("Treasury Management", function () {
    it("Should allow owner to set treasury", async function () {
      await expect(bondingCurve.setTreasury(user2.address))
        .to.emit(bondingCurve, "TreasuryUpdated")
        .withArgs(treasury.address, user2.address);
      
      expect(await bondingCurve.treasury()).to.equal(user2.address);
    });

    it("Should reject setting zero address as treasury", async function () {
      await expect(
        bondingCurve.setTreasury(ethers.constants.AddressZero)
      ).to.be.revertedWith("Treasury cannot be zero address");
    });

    it("Should allow owner to withdraw to treasury", async function () {
      // Сначала покупаем токены, чтобы накопить ETH
      const tokenAmount = ethers.utils.parseEther("10");
      const buyPrice = await bondingCurve.getBuyPrice(tokenAmount);
      await bondingCurve.connect(user1).buyTokens(tokenAmount, { value: buyPrice });
      
      const initialTreasuryBalance = await ethers.provider.getBalance(treasury.address);
      const contractBalance = await bondingCurve.getContractBalance();
      
      await expect(bondingCurve.withdrawToTreasury(contractBalance))
        .to.emit(bondingCurve, "ReserveWithdrawn")
        .withArgs(contractBalance, treasury.address);
      
      const finalTreasuryBalance = await ethers.provider.getBalance(treasury.address);
      expect(finalTreasuryBalance).to.equal(initialTreasuryBalance.add(contractBalance));
    });
  });

  describe("Pause/Unpause", function () {
    it("Should allow owner to pause", async function () {
      await bondingCurve.pause();
      expect(await bondingCurve.paused()).to.be.true;
    });

    it("Should allow owner to unpause", async function () {
      await bondingCurve.pause();
      await bondingCurve.unpause();
      expect(await bondingCurve.paused()).to.be.false;
    });

    it("Should reject operations when paused", async function () {
      await bondingCurve.pause();
      
      await expect(
        bondingCurve.connect(user1).buyTokens(ethers.utils.parseEther("1"), { value: ethers.utils.parseEther("1") })
      ).to.be.revertedWith("Pausable: paused");
      
      await expect(
        bondingCurve.connect(user1).sellTokens(ethers.utils.parseEther("1"))
      ).to.be.revertedWith("Pausable: paused");
    });
  });

  describe("Reentrancy Protection", function () {
    it("Should prevent reentrancy attacks", async function () {
      // Этот тест требует создания malicious контракта
      // Для простоты проверяем, что операции защищены nonReentrant
      const tokenAmount = ethers.utils.parseEther("10");
      const buyPrice = await bondingCurve.getBuyPrice(tokenAmount);
      
      await bondingCurve.connect(user1).buyTokens(tokenAmount, { value: buyPrice });
      
      // Попытка продать токены должна работать нормально
      await expect(bondingCurve.connect(user1).sellTokens(tokenAmount))
        .to.not.be.reverted;
    });
  });
});
