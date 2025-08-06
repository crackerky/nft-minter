'use client'

import { useState } from 'react'
import { useWallet } from '@/hooks/useWallet'
import { truncateAddress } from '@/lib/utils'
import { toast } from 'react-hot-toast'

export default function WalletConnect() {
  const { wallet, availableWallets, connectWallet, disconnectWallet, refreshBalance } = useWallet()
  const [showWalletModal, setShowWalletModal] = useState(false)

  const handleConnect = async (walletName: string) => {
    try {
      await connectWallet(walletName)
      setShowWalletModal(false)
      toast.success(`Connected to ${walletName}`)
    } catch (error) {
      toast.error(`Failed to connect: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  const handleDisconnect = () => {
    disconnectWallet()
    toast.success('Wallet disconnected')
  }

  const formatWalletName = (name: string) => {
    return name.charAt(0).toUpperCase() + name.slice(1)
  }

  if (wallet.connected) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Wallet Connected</h3>
          <button
            onClick={handleDisconnect}
            className="text-red-600 hover:text-red-800 text-sm font-medium"
          >
            Disconnect
          </button>
        </div>
        
        <div className="space-y-3">
          <div>
            <span className="text-sm text-gray-500">Wallet:</span>
            <p className="font-medium">{formatWalletName(wallet.walletName!)}</p>
          </div>
          
          <div>
            <span className="text-sm text-gray-500">Address:</span>
            <p className="font-mono text-sm">{truncateAddress(wallet.address!)}</p>
          </div>
          
          <div className="flex justify-between items-center">
            <div>
              <span className="text-sm text-gray-500">Balance:</span>
              <p className="font-medium">{wallet.balance} ADA</p>
            </div>
            <button
              onClick={refreshBalance}
              className="text-blue-600 hover:text-blue-800 text-sm font-medium"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Connect Wallet</h3>
        <p className="text-gray-600 mb-4">
          Connect your Cardano wallet to start minting NFTs
        </p>
        
        <button
          onClick={() => setShowWalletModal(true)}
          disabled={wallet.connecting || availableWallets.length === 0}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {wallet.connecting ? 'Connecting...' : 'Connect Wallet'}
        </button>
        
        {availableWallets.length === 0 && (
          <p className="text-red-600 text-sm mt-2">
            No supported wallets found. Please install Nami, Eternl, or Yoroi.
          </p>
        )}
      </div>

      {showWalletModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Select Wallet</h3>
              <button
                onClick={() => setShowWalletModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>
            
            <div className="space-y-3">
              {availableWallets.map((walletName) => (
                <button
                  key={walletName}
                  onClick={() => handleConnect(walletName)}
                  className="w-full p-3 border border-gray-200 rounded-md hover:bg-gray-50 transition-colors text-left"
                >
                  <div className="font-medium">{formatWalletName(walletName)}</div>
                  <div className="text-sm text-gray-500">
                    Connect to {formatWalletName(walletName)} wallet
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}