import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import contractAddress from '../contractAddress.json';

const CONTRACT_ABI = [
  "function rollDice(uint8 _guess) external payable",
  "function getGameHistory() external view returns (tuple(address player, uint256 betAmount, uint8 guess, uint8 result, bool won, uint256 timestamp)[])",
  "function getContractBalance() external view returns (uint256)",
  "function fundContract() external payable",
  "event GamePlayed(address indexed player, uint256 betAmount, uint8 guess, uint8 result, bool won, uint256 payout)"
];

function DiceGame() {
  const [account, setAccount] = useState('');
  const [contract, setContract] = useState(null);
  const [provider, setProvider] = useState(null);
  const [betAmount, setBetAmount] = useState('0.01');
  const [guess, setGuess] = useState(1);
  const [isRolling, setIsRolling] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [gameHistory, setGameHistory] = useState([]);
  const [contractBalance, setContractBalance] = useState('0');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    checkWalletConnection();
  }, []);

  useEffect(() => {
    if (contract) {
      loadGameHistory();
      loadContractBalance();
      
      // Listen for game events
      contract.on("GamePlayed", (player, betAmount, guess, result, won, payout) => {
        if (player.toLowerCase() === account.toLowerCase()) {
          setLastResult({
            guess: Number(guess),
            result: Number(result),
            won: won,
            payout: ethers.formatEther(payout)
          });
        }
        loadGameHistory();
        loadContractBalance();
      });

      return () => {
        contract.removeAllListeners("GamePlayed");
      };
    }
  }, [contract, account]);

  const checkWalletConnection = async () => {
    if (typeof window.ethereum !== 'undefined') {
      try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts.length > 0) {
          connectWallet();
        }
      } catch (error) {
        console.error('Error checking wallet:', error);
      }
    }
  };

  const connectWallet = async () => {
    if (typeof window.ethereum !== 'undefined') {
      try {
        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        const provider = new ethers.BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        const contract = new ethers.Contract(contractAddress.address, CONTRACT_ABI, signer);
        
        setAccount(accounts[0]);
        setProvider(provider);
        setContract(contract);
        setErrorMessage('');
      } catch (error) {
        console.error('Error connecting wallet:', error);
        setErrorMessage('Failed to connect wallet');
      }
    } else {
      setErrorMessage('Please install MetaMask!');
    }
  };

  const loadGameHistory = async () => {
    if (contract) {
      try {
        const history = await contract.getGameHistory();
        const formattedHistory = history.map(game => ({
          player: game.player,
          betAmount: ethers.formatEther(game.betAmount),
          guess: Number(game.guess),
          result: Number(game.result),
          won: game.won,
          timestamp: new Date(Number(game.timestamp) * 1000).toLocaleString()
        }));
        setGameHistory(formattedHistory.reverse());
      } catch (error) {
        console.error('Error loading history:', error);
      }
    }
  };

  const loadContractBalance = async () => {
    if (contract) {
      try {
        const balance = await contract.getContractBalance();
        setContractBalance(ethers.formatEther(balance));
      } catch (error) {
        console.error('Error loading balance:', error);
      }
    }
  };

  const rollDice = async () => {
    if (!contract) return;
    
    setIsRolling(true);
    setLastResult(null);
    setErrorMessage('');
    
    try {
      const tx = await contract.rollDice(guess, {
        value: ethers.parseEther(betAmount)
      });
      
      await tx.wait();
      
    } catch (error) {
      console.error('Error rolling dice:', error);
      if (error.message.includes('insufficient funds')) {
        setErrorMessage('Contract has insufficient funds for payout');
      } else if (error.message.includes('Invalid bet amount')) {
        setErrorMessage('Bet must be between 0.001 and 1 ETH');
      } else {
        setErrorMessage('Transaction failed. Check your balance.');
      }
    } finally {
      setIsRolling(false);
    }
  };

  const getDiceEmoji = (number) => {
    const diceEmojis = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
    return diceEmojis[number] || '🎲';
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-5xl font-bold text-center text-white mb-8">
          🎲 On-Chain Dice Game 🎲
        </h1>

        {!account ? (
          <div className="bg-white/10 backdrop-blur-md rounded-xl p-8 text-center">
            <button
              onClick={connectWallet}
              className="bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold py-3 px-8 rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all transform hover:scale-105"
            >
              Connect MetaMask
            </button>
            {errorMessage && (
              <p className="text-red-400 mt-4">{errorMessage}</p>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Account Info */}
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-6">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-gray-300 text-sm">Connected Account</p>
                  <p className="text-white font-mono">{account.slice(0, 6)}...{account.slice(-4)}</p>
                </div>
                <div>
                  <p className="text-gray-300 text-sm">Contract Balance</p>
                  <p className="text-white font-bold">{contractBalance} ETH</p>
                </div>
              </div>
            </div>

            {/* Game Interface */}
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-8">
              <h2 className="text-2xl font-bold text-white mb-6">Place Your Bet</h2>
              
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-gray-300 mb-2">Bet Amount (ETH)</label>
                  <input
                    type="number"
                    min="0.001"
                    max="1"
                    step="0.001"
                    value={betAmount}
                    onChange={(e) => setBetAmount(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg bg-white/20 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    disabled={isRolling}
                  />
                </div>
                
                <div>
                  <label className="block text-gray-300 mb-2">Your Guess (1-6)</label>
                  <div className="grid grid-cols-6 gap-2">
                    {[1, 2, 3, 4, 5, 6].map(num => (
                      <button
                        key={num}
                        onClick={() => setGuess(num)}
                        className={`text-2xl py-2 rounded-lg transition-all ${
                          guess === num 
                            ? 'bg-purple-500 text-white scale-110' 
                            : 'bg-white/20 text-white hover:bg-white/30'
                        }`}
                        disabled={isRolling}
                      >
                        {getDiceEmoji(num)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={rollDice}
                disabled={isRolling || !contract}
                className={`w-full mt-6 py-3 rounded-lg font-bold text-white transition-all transform ${
                  isRolling 
                    ? 'bg-gray-500 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 hover:scale-105'
                }`}
              >
                {isRolling ? 'Rolling...' : 'Roll Dice! 🎲'}
              </button>

              {errorMessage && (
                <p className="text-red-400 mt-4 text-center">{errorMessage}</p>
              )}
            </div>

            {/* Last Result */}
            {lastResult && (
              <div className={`bg-white/10 backdrop-blur-md rounded-xl p-6 border-2 ${
                lastResult.won ? 'border-green-500' : 'border-red-500'
              }`}>
                <h3 className="text-xl font-bold text-white mb-4">Last Roll Result</h3>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-gray-300">Your Guess</p>
                    <p className="text-3xl">{getDiceEmoji(lastResult.guess)}</p>
                  </div>
                  <div>
                    <p className="text-gray-300">Result</p>
                    <p className="text-3xl">{getDiceEmoji(lastResult.result)}</p>
                  </div>
                  <div>
                    <p className="text-gray-300">Outcome</p>
                    <p className={`text-2xl font-bold ${lastResult.won ? 'text-green-400' : 'text-red-400'}`}>
                      {lastResult.won ? `Won ${lastResult.payout} ETH!` : 'Lost'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Game History */}
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-6">
              <h3 className="text-xl font-bold text-white mb-4">Recent Games</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-white">
                  <thead>
                    <tr className="text-gray-300 border-b border-white/20">
                      <th className="py-2 px-4 text-left">Player</th>
                      <th className="py-2 px-4">Bet</th>
                      <th className="py-2 px-4">Guess</th>
                      <th className="py-2 px-4">Result</th>
                      <th className="py-2 px-4">Won</th>
                      <th className="py-2 px-4">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gameHistory.slice(0, 10).map((game, index) => (
                      <tr key={index} className="border-b border-white/10">
                        <td className="py-2 px-4 font-mono text-sm">
                          {game.player.slice(0, 6)}...{game.player.slice(-4)}
                        </td>
                        <td className="py-2 px-4 text-center">{game.betAmount}</td>
                        <td className="py-2 px-4 text-center">{getDiceEmoji(game.guess)}</td>
                        <td className="py-2 px-4 text-center">{getDiceEmoji(game.result)}</td>
                        <td className="py-2 px-4 text-center">
                          <span className={game.won ? 'text-green-400' : 'text-red-400'}>
                            {game.won ? '✓' : '✗'}
                          </span>
                        </td>
                        <td className="py-2 px-4 text-xs">{game.timestamp}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {gameHistory.length === 0 && (
                  <p className="text-center text-gray-400 py-4">No games played yet</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default DiceGame;