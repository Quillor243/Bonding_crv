const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Treasury", function () {
  let treasury;
  let owner;
  let user1;
  let user2;
  let mockToken;

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();

    // Деплой Treasury
    const Treasury = await ethers.getContractFactory("Treasury");
    treasury = await Treasury.deploy();
    await treasury.deployed();

    // Деплой mock ERC20 токена
    const MockToken = await ethers.getContractFactory("MockERC20");
    mockToken = await MockToken.deploy("Mock Token", "MOCK");
    await mockToken.deployed();

    // Авторизуем mock токен
    await treasury.authorizeToken(mockToken.address);
  });

  describe("Deployment", function () {
    it("Should set the correct owner", async function () {
      expect(await treasury.owner()).to.equal(owner.address);
    });

    it("Should have ETH authorized by default", async function () {
      expect(await treasury.isAuthorizedToken(ethers.constants.AddressZero)).to.be.true;
    });

    it("Should have correct initial settings", async function () {
      expect(await treasury.dailyWithdrawalLimit()).to.equal(ethers.utils.parseEther("10"));
      expect(await treasury.withdrawalDelay()).to.equal(24 * 60 * 60); // 24 hours
      expect(await treasury.largeWithdrawalThreshold()).to.equal(ethers.utils.parseEther("1"));
    });
  });

  describe("ETH Operations", function () {
    it("Should receive ETH", async function () {
      const amount = ethers.utils.parseEther("5");
      
      await expect(owner.sendTransaction({ to: treasury.address, value: amount }))
        .to.emit(treasury, "FundsReceived")
        .withArgs(ethers.constants.AddressZero, amount, owner.address);
      
      expect(await treasury.getTokenReserve(ethers.constants.AddressZero)).to.equal(amount);
    });

    it("Should allow immediate withdrawal for small amounts", async function () {
      const amount = ethers.utils.parseEther("5");
      await owner.sendTransaction({ to: treasury.address, value: amount });
      
      const initialBalance = await user1.getBalance();
      
      await expect(treasury.withdrawImmediate(
        ethers.constants.AddressZero,
        ethers.utils.parseEther("0.5"),
        user1.address,
        "Test withdrawal"
      )).to.emit(treasury, "FundsWithdrawn");
      
      const finalBalance = await user1.getBalance();
      expect(finalBalance).to.be.closeTo(
        initialBalance.add(ethers.utils.parseEther("0.5")),
        ethers.utils.parseEther("0.01")
      );
    });

    it("Should require withdrawal request for large amounts", async function () {
      const amount = ethers.utils.parseEther("5");
      await owner.sendTransaction({ to: treasury.address, value: amount });
      
      await expect(
        treasury.withdrawImmediate(
          ethers.constants.AddressZero,
          ethers.utils.parseEther("2"),
          user1.address,
          "Large withdrawal"
        )
      ).to.be.revertedWith("Large withdrawal requires request");
    });
  });

  describe("Token Operations", function () {
    beforeEach(async function () {
      // Минтим токены для тестов
      await mockToken.mint(owner.address, ethers.utils.parseEther("1000"));
      await mockToken.approve(treasury.address, ethers.utils.parseEther("1000"));
    });

    it("Should receive ERC20 tokens", async function () {
      const amount = ethers.utils.parseEther("100");
      
      await expect(treasury.receiveToken(mockToken.address, amount))
        .to.emit(treasury, "FundsReceived")
        .withArgs(mockToken.address, amount, owner.address);
      
      expect(await treasury.getTokenReserve(mockToken.address)).to.equal(amount);
    });

    it("Should reject unauthorized tokens", async function () {
      const UnauthorizedToken = await ethers.getContractFactory("MockERC20");
      const unauthorizedToken = await UnauthorizedToken.deploy("Unauthorized", "UNAUTH");
      await unauthorizedToken.deployed();
      
      await unauthorizedToken.mint(owner.address, ethers.utils.parseEther("100"));
      await unauthorizedToken.approve(treasury.address, ethers.utils.parseEther("100"));
      
      await expect(
        treasury.receiveToken(unauthorizedToken.address, ethers.utils.parseEther("50"))
      ).to.be.revertedWith("Token not authorized");
    });

    it("Should allow immediate withdrawal of tokens", async function () {
      const amount = ethers.utils.parseEther("100");
      await treasury.receiveToken(mockToken.address, amount);
      
      await expect(treasury.withdrawImmediate(
        mockToken.address,
        ethers.utils.parseEther("10"),
        user1.address,
        "Token withdrawal"
      )).to.emit(treasury, "FundsWithdrawn");
      
      expect(await mockToken.balanceOf(user1.address)).to.equal(ethers.utils.parseEther("10"));
      expect(await treasury.getTokenReserve(mockToken.address)).to.equal(ethers.utils.parseEther("90"));
    });
  });

  describe("Withdrawal Requests", function () {
    beforeEach(async function () {
      const amount = ethers.utils.parseEther("10");
      await owner.sendTransaction({ to: treasury.address, value: amount });
    });

    it("Should create withdrawal request", async function () {
      const requestAmount = ethers.utils.parseEther("2");
      
      const tx = await treasury.createWithdrawalRequest(
        ethers.constants.AddressZero,
        requestAmount,
        user1.address,
        "Large withdrawal request"
      );
      
      const receipt = await tx.wait();
      const event = receipt.events.find(e => e.event === "WithdrawalRequestCreated");
      
      expect(event).to.not.be.undefined;
      expect(event.args.token).to.equal(ethers.constants.AddressZero);
      expect(event.args.amount).to.equal(requestAmount);
      expect(event.args.to).to.equal(user1.address);
    });

    it("Should execute withdrawal request after delay", async function () {
      const requestAmount = ethers.utils.parseEther("2");
      
      const tx = await treasury.createWithdrawalRequest(
        ethers.constants.AddressZero,
        requestAmount,
        user1.address,
        "Large withdrawal request"
      );
      
      const receipt = await tx.wait();
      const event = receipt.events.find(e => e.event === "WithdrawalRequestCreated");
      const requestId = event.args[0];
      
      // Ускоряем время
      await ethers.provider.send("evm_increaseTime", [25 * 60 * 60]); // 25 hours
      await ethers.provider.send("evm_mine");
      
      const initialBalance = await user1.getBalance();
      
      await expect(treasury.executeWithdrawalRequest(requestId))
        .to.emit(treasury, "WithdrawalRequestExecuted")
        .withArgs(requestId);
      
      const finalBalance = await user1.getBalance();
      expect(finalBalance).to.be.closeTo(
        initialBalance.add(requestAmount),
        ethers.utils.parseEther("0.01")
      );
    });

    it("Should reject executing request before delay", async function () {
      const requestAmount = ethers.utils.parseEther("2");
      
      const tx = await treasury.createWithdrawalRequest(
        ethers.constants.AddressZero,
        requestAmount,
        user1.address,
        "Large withdrawal request"
      );
      
      const receipt = await tx.wait();
      const event = receipt.events.find(e => e.event === "WithdrawalRequestCreated");
      const requestId = event.args[0];
      
      await expect(
        treasury.executeWithdrawalRequest(requestId)
      ).to.be.revertedWith("Withdrawal delay not met");
    });
  });

  describe("Authorization", function () {
    it("Should allow owner to authorize tokens", async function () {
      const NewToken = await ethers.getContractFactory("MockERC20");
      const newToken = await NewToken.deploy("New Token", "NEW");
      await newToken.deployed();
      
      await expect(treasury.authorizeToken(newToken.address))
        .to.emit(treasury, "TokenAuthorized")
        .withArgs(newToken.address);
      
      expect(await treasury.isAuthorizedToken(newToken.address)).to.be.true;
    });

    it("Should allow owner to deauthorize tokens", async function () {
      await expect(treasury.deauthorizeToken(mockToken.address))
        .to.emit(treasury, "TokenDeauthorized")
        .withArgs(mockToken.address);
      
      expect(await treasury.isAuthorizedToken(mockToken.address)).to.be.false;
    });

    it("Should reject deauthorizing token with reserves", async function () {
      await mockToken.mint(owner.address, ethers.utils.parseEther("100"));
      await mockToken.approve(treasury.address, ethers.utils.parseEther("100"));
      await treasury.receiveToken(mockToken.address, ethers.utils.parseEther("50"));
      
      await expect(
        treasury.deauthorizeToken(mockToken.address)
      ).to.be.revertedWith("Token has reserves");
    });
  });

  describe("Daily Limits", function () {
    beforeEach(async function () {
      const amount = ethers.utils.parseEther("15");
      await owner.sendTransaction({ to: treasury.address, value: amount });
    });

    it("Should enforce daily withdrawal limits", async function () {
      // Первый вывод в пределах лимита
      await treasury.withdrawImmediate(
        ethers.constants.AddressZero,
        ethers.utils.parseEther("5"),
        user1.address,
        "First withdrawal"
      );
      
      // Второй вывод должен превысить лимит
      await expect(
        treasury.withdrawImmediate(
          ethers.constants.AddressZero,
          ethers.utils.parseEther("6"),
          user1.address,
          "Second withdrawal"
        )
      ).to.be.revertedWith("Daily withdrawal limit exceeded");
    });

    it("Should allow owner to reset daily counters", async function () {
      // Первый вывод
      await treasury.withdrawImmediate(
        ethers.constants.AddressZero,
        ethers.utils.parseEther("5"),
        user1.address,
        "First withdrawal"
      );
      
      // Сброс счетчиков
      await treasury.resetDailyCounters();
      
      // Теперь должен работать второй вывод
      await expect(treasury.withdrawImmediate(
        ethers.constants.AddressZero,
        ethers.utils.parseEther("5"),
        user1.address,
        "Second withdrawal"
      )).to.not.be.reverted;
    });
  });

  describe("Settings", function () {
    it("Should allow owner to update daily limit", async function () {
      const newLimit = ethers.utils.parseEther("20");
      
      await expect(treasury.setDailyWithdrawalLimit(newLimit))
        .to.emit(treasury, "DailyLimitUpdated")
        .withArgs(ethers.utils.parseEther("10"), newLimit);
      
      expect(await treasury.dailyWithdrawalLimit()).to.equal(newLimit);
    });

    it("Should allow owner to update withdrawal delay", async function () {
      const newDelay = 48 * 60 * 60; // 48 hours
      
      await expect(treasury.setWithdrawalDelay(newDelay))
        .to.emit(treasury, "WithdrawalDelayUpdated")
        .withArgs(24 * 60 * 60, newDelay);
      
      expect(await treasury.withdrawalDelay()).to.equal(newDelay);
    });

    it("Should allow owner to update large withdrawal threshold", async function () {
      const newThreshold = ethers.utils.parseEther("2");
      
      await expect(treasury.setLargeWithdrawalThreshold(newThreshold))
        .to.emit(treasury, "LargeWithdrawalThresholdUpdated")
        .withArgs(ethers.utils.parseEther("1"), newThreshold);
      
      expect(await treasury.largeWithdrawalThreshold()).to.equal(newThreshold);
    });
  });

  describe("Statistics", function () {
    it("Should return correct treasury stats", async function () {
      // Добавляем ETH
      await owner.sendTransaction({ to: treasury.address, value: ethers.utils.parseEther("5") });
      
      // Добавляем токены
      await mockToken.mint(owner.address, ethers.utils.parseEther("100"));
      await mockToken.approve(treasury.address, ethers.utils.parseEther("100"));
      await treasury.receiveToken(mockToken.address, ethers.utils.parseEther("50"));
      
      const stats = await treasury.getTreasuryStats();
      
      expect(stats.totalEthReserve).to.equal(ethers.utils.parseEther("5"));
      expect(stats.totalTokenReserve).to.equal(ethers.utils.parseEther("50"));
    });
  });

  describe("Access Control", function () {
    it("Should reject non-owner operations", async function () {
      await expect(
        treasury.connect(user1).withdrawImmediate(
          ethers.constants.AddressZero,
          ethers.utils.parseEther("1"),
          user1.address,
          "Unauthorized withdrawal"
        )
      ).to.be.revertedWith("Ownable: caller is not the owner");
    });

    it("Should allow pausing", async function () {
      await treasury.pause();
      expect(await treasury.paused()).to.be.true;
    });

    it("Should reject operations when paused", async function () {
      await treasury.pause();
      
      await expect(
        treasury.withdrawImmediate(
          ethers.constants.AddressZero,
          ethers.utils.parseEther("1"),
          user1.address,
          "Withdrawal when paused"
        )
      ).to.be.revertedWith("Pausable: paused");
    });
  });
});
