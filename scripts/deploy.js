const hre = require("hardhat");

async function main() {
  console.log("Deploying DiceGame contract...");

  const DiceGame = await hre.ethers.getContractFactory("DiceGame");
  
  // Deploy with initial funding of 10 ETH
  const diceGame = await DiceGame.deploy({ value: hre.ethers.parseEther("10") });

  await diceGame.waitForDeployment();

  const address = await diceGame.getAddress();
  console.log(`DiceGame deployed to: ${address}`);
  console.log(`Contract funded with: 10 ETH`);

  // Save contract address for frontend
  const fs = require("fs");
  const contractAddress = {
    address: address,
    network: "localhost"
  };
  
  fs.writeFileSync(
    "./frontend/src/contractAddress.json",
    JSON.stringify(contractAddress, null, 2)
  );

  console.log("Contract address saved to frontend/src/contractAddress.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});