const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DiceGame", function () {
  let diceGame;
  let owner;
  let player1;
  let player2;

  beforeEach(async function () {
    [owner, player1, player2] = await ethers.getSigners();
    
    const DiceGame = await ethers.getContractFactory("DiceGame");
    diceGame = await DiceGame.deploy({ value: ethers.parseEther("10") });
    await diceGame.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await diceGame.owner()).to.equal(owner.address);
    });

    it("Should have initial balance", async function () {
      expect(await diceGame.getContractBalance()).to.equal(ethers.parseEther("10"));
    });
  });

  describe("Game Logic", function () {
    it("Should accept valid bets", async function () {
      const betAmount = ethers.parseEther("0.1");
      const guess = 3;

      await expect(
        diceGame.connect(player1).rollDice(guess, { value: betAmount })
      ).to.emit(diceGame, "GamePlayed");
    });

    it("Should reject invalid guess", async function () {
      const betAmount = ethers.parseEther("0.1");
      
      await expect(
        diceGame.connect(player1).rollDice(0, { value: betAmount })
      ).to.be.revertedWith("Guess must be between 1 and 6");

      await expect(
        diceGame.connect(player1).rollDice(7, { value: betAmount })
      ).to.be.revertedWith("Guess must be between 1 and 6");
    });

    it("Should reject invalid bet amounts", async function () {
      const smallBet = ethers.parseEther("0.0001");
      const largeBet = ethers.parseEther("2");

      await expect(
        diceGame.connect(player1).rollDice(3, { value: smallBet })
      ).to.be.revertedWith("Invalid bet amount");

      await expect(
        diceGame.connect(player1).rollDice(3, { value: largeBet })
      ).to.be.revertedWith("Invalid bet amount");
    });

    it("Should store game history", async function () {
      const betAmount = ethers.parseEther("0.1");
      await diceGame.connect(player1).rollDice(3, { value: betAmount });
      
      const history = await diceGame.getGameHistory();
      expect(history.length).to.equal(1);
      expect(history[0].player).to.equal(player1.address);
    });
  });

  describe("Fund Management", function () {
    it("Should allow funding", async function () {
      const fundAmount = ethers.parseEther("5");
      await expect(
        diceGame.connect(player1).fundContract({ value: fundAmount })
      ).to.emit(diceGame, "ContractFunded");

      expect(await diceGame.getContractBalance()).to.equal(ethers.parseEther("15"));
    });

    it("Should allow owner to withdraw", async function () {
      const initialBalance = await ethers.provider.getBalance(owner.address);
      await diceGame.connect(owner).withdrawFunds();
      const finalBalance = await ethers.provider.getBalance(owner.address);
      
      expect(finalBalance).to.be.gt(initialBalance);
    });

    it("Should prevent non-owner from withdrawing", async function () {
      await expect(
        diceGame.connect(player1).withdrawFunds()
      ).to.be.revertedWith("Only owner can call this");
    });
  });
});