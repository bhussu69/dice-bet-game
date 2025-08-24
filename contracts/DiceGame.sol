// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract DiceGame {
    address public owner;
    uint256 public constant MIN_BET = 0.001 ether;
    uint256 public constant MAX_BET = 1 ether;
    uint256 private nonce;

    struct Game {
        address player;
        uint256 betAmount;
        uint8 guess;
        uint8 result;
        bool won;
        uint256 timestamp;
    }

    Game[] public gameHistory;
    mapping(address => uint256[]) public playerGames;

    event GamePlayed(
        address indexed player,
        uint256 betAmount,
        uint8 guess,
        uint8 result,
        bool won,
        uint256 payout
    );

    event ContractFunded(address indexed funder, uint256 amount);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this");
        _;
    }

    constructor() payable {
        owner = msg.sender;
    }

    function rollDice(uint8 _guess) external payable {
        require(_guess >= 1 && _guess <= 6, "Guess must be between 1 and 6");
        require(
            msg.value >= MIN_BET && msg.value <= MAX_BET,
            "Invalid bet amount"
        );
        require(
            address(this).balance >= msg.value * 2,
            "Contract has insufficient funds"
        );

        // Generate pseudo-random number
        uint8 diceResult = uint8(
            (uint256(
                keccak256(
                    abi.encodePacked(
                        block.timestamp,
                        block.prevrandao,
                        msg.sender,
                        nonce
                    )
                )
            ) % 6) + 1
        );
        nonce++;

        bool won = (diceResult == _guess);
        uint256 payout = 0;

        if (won) {
            payout = msg.value * 2;
            (bool success, ) = payable(msg.sender).call{value: payout}("");
            require(success, "Transfer failed");
        }

        // Store game in history
        Game memory newGame = Game({
            player: msg.sender,
            betAmount: msg.value,
            guess: _guess,
            result: diceResult,
            won: won,
            timestamp: block.timestamp
        });

        gameHistory.push(newGame);
        playerGames[msg.sender].push(gameHistory.length - 1);

        emit GamePlayed(msg.sender, msg.value, _guess, diceResult, won, payout);
    }

    function fundContract() external payable {
        require(msg.value > 0, "Must send ETH to fund contract");
        emit ContractFunded(msg.sender, msg.value);
    }

    function getGameHistory() external view returns (Game[] memory) {
        return gameHistory;
    }

    function getPlayerGames(
        address _player
    ) external view returns (Game[] memory) {
        uint256[] memory gameIds = playerGames[_player];
        Game[] memory games = new Game[](gameIds.length);

        for (uint256 i = 0; i < gameIds.length; i++) {
            games[i] = gameHistory[gameIds[i]];
        }

        return games;
    }

    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }

    function withdrawFunds() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        (bool success, ) = payable(owner).call{value: balance}("");
        require(success, "Withdrawal failed");
    }

    receive() external payable {
        emit ContractFunded(msg.sender, msg.value);
    }
}
