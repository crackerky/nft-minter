'use client'

import { useState, useEffect } from 'react'
import { useMintWithMeshTxBuilder } from '@/hooks/useMintWithMeshTxBuilder'

export default function TestMintPage() {
  const [walletApi, setWalletApi] = useState<any>(null)
  const [address, setAddress] = useState<string>('')
  const [balance, setBalance] = useState<string>('0')
  const [status, setStatus] = useState<string>('Not connected')
  const [txHash, setTxHash] = useState<string>('')
  
  const { mintNFT, minting, error, result } = useMintWithMeshTxBuilder()

  // Check for available wallets
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        const cardano = (window as any).cardano
        if (cardano) {
          const wallets = Object.keys(cardano).filter(key => 
            key !== 'typhon' && typeof cardano[key] === 'object'
          )
          console.log('Available wallets:', wallets)
          setStatus(`Found wallets: ${wallets.join(', ')}`)
        } else {
          setStatus('No Cardano wallets found')
        }
      }, 1000)
    }
  }, [])

  const connectMockWallet = async () => {
    try {
      setStatus('Connecting to mock wallet...')
      const { createMockWallet } = await import('@/lib/mock-wallet')
      const mockApi = createMockWallet()
      
      setWalletApi(mockApi)
      
      const addr = await mockApi.getChangeAddress()
      setAddress(addr)
      
      const balanceHex = await mockApi.getBalance()
      const balanceNum = parseInt(balanceHex, 16) / 1000000
      setBalance(balanceNum.toFixed(2))
      
      setStatus('Connected to Mock Wallet')
      console.log('Mock wallet connected:', { address: addr, balance: balanceNum })
      
    } catch (error) {
      console.error('Mock wallet error:', error)
      setStatus(`Mock wallet failed: ${error.message}`)
    }
  }

  const connectWallet = async (walletName: string) => {
    try {
      setStatus(`Connecting to ${walletName}...`)
      const cardano = (window as any).cardano
      
      if (!cardano || !cardano[walletName]) {
        throw new Error(`${walletName} wallet not found`)
      }

      const wallet = cardano[walletName]
      
      // Enable wallet
      const api = await wallet.enable()
      setWalletApi(api)
      
      // Get address
      const addresses = await api.getUsedAddresses()
      const addr = addresses[0] || await api.getChangeAddress()
      setAddress(addr)
      
      // Get balance with proper error handling
      try {
        const balanceHex = await api.getBalance()
        console.log('Balance hex from wallet:', balanceHex)
        
        if (balanceHex && typeof balanceHex === 'string') {
          const balanceNum = parseInt(balanceHex.replace('0x', ''), 16) / 1000000
          if (!isNaN(balanceNum) && isFinite(balanceNum)) {
            setBalance(balanceNum.toFixed(2))
          } else {
            setBalance('0.00')
            console.warn('Invalid balance calculation:', balanceNum)
          }
        } else {
          setBalance('N/A')
          console.warn('Invalid balance format:', balanceHex)
        }
      } catch (balanceError) {
        console.error('Balance retrieval error:', balanceError)
        setBalance('Error')
      }
      
      setStatus(`Connected to ${walletName}`)
      
      // Additional wallet info for debugging
      try {
        const networkId = await api.getNetworkId()
        const utxos = await api.getUtxos()
        console.log('Wallet connected successfully:', {
          walletName,
          address: addr?.substring(0, 20) + '...',
          balance: balanceHex,
          networkId,
          utxoCount: utxos?.length || 0
        })
        console.log('Raw UTxOs:', utxos?.slice(0, 2)) // First 2 UTxOs for debugging
      } catch (debugError) {
        console.warn('Debug info failed:', debugError)
      }
      
    } catch (error) {
      console.error('Connection error:', error)
      setStatus(`Failed: ${error.message}`)
    }
  }

  const handleMint = async () => {
    if (!walletApi) {
      alert('Please connect wallet first')
      return
    }

    try {
      setStatus('🚀 Starting real NFT mint process...')
      
      const timestamp = Date.now()
      const metadata = {
        name: `RealNFT_${timestamp}`,
        description: `Real NFT minted on ${new Date().toISOString()} using Yoroi wallet`,
        image: 'ipfs://QmRealNFTExample123456789',
        creator: 'Claude Code NFT Minter',
        mintedBy: 'Yoroi Wallet'
      }
      
      console.log('🎨 Starting REAL NFT mint with metadata:', metadata)
      console.log('🔗 Using wallet API:', {
        address: address.substring(0, 20) + '...',
        balance: balance + ' ADA'
      })
      
      setStatus('⚡ Building transaction...')
      const result = await mintNFT(walletApi, metadata)
      
      if (result.success) {
        setTxHash(result.txHash || '')
        setStatus(`🎉 SUCCESS! Real NFT minted! TX: ${result.txHash}`)
        console.log('🏆 REAL NFT MINT SUCCESSFUL:', result)
        
        // Show success details
        alert(`🎉 NFT Successfully Minted!\n\nNFT Name: ${metadata.name}\nTx Hash: ${result.txHash}\n\nCheck CardanoScan for confirmation!`)
      }
    } catch (error) {
      console.error('❌ REAL NFT Mint error:', error)
      setStatus(`❌ Real mint failed: ${error.message}`)
      alert(`Mint failed: ${error.message}\n\nCheck console for details.`)
    }
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">NFT Mint Test Page</h1>
        
        {/* Wallet Connection */}
        <div className="bg-gray-800 p-6 rounded-lg mb-6">
          <h2 className="text-xl font-semibold mb-4">1. Connect Wallet</h2>
          <div className="flex gap-4 mb-4">
            <button
              onClick={() => connectWallet('nami')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded"
            >
              Connect Nami
            </button>
            <button
              onClick={() => connectWallet('eternl')}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded"
            >
              Connect Eternl
            </button>
            <button
              onClick={() => connectWallet('flint')}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded"
            >
              Connect Flint
            </button>
            <button
              onClick={() => connectWallet('yoroi')}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 rounded"
            >
              Connect Yoroi
            </button>
            <button
              onClick={connectMockWallet}
              className="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded border-2 border-dashed"
            >
              Mock Wallet (Test)
            </button>
          </div>
          
          <div className="text-sm space-y-2">
            <p><strong>Status:</strong> {status}</p>
            {address && (
              <>
                <p><strong>Address:</strong> {address.substring(0, 20)}...</p>
                <p><strong>Balance:</strong> {balance} ADA</p>
              </>
            )}
          </div>
        </div>

        {/* Mint NFT */}
        <div className="bg-gray-800 p-6 rounded-lg mb-6">
          <h2 className="text-xl font-semibold mb-4">2. Mint NFT</h2>
          <button
            onClick={handleMint}
            disabled={!walletApi || minting}
            className={`px-6 py-3 rounded font-semibold ${
              !walletApi || minting
                ? 'bg-gray-600 cursor-not-allowed'
                : 'bg-green-600 hover:bg-green-700'
            }`}
          >
            {minting ? 'Minting...' : 'Mint Test NFT'}
          </button>
          
          {error && (
            <div className="mt-4 p-4 bg-red-900 rounded">
              <strong>Error:</strong> {error}
            </div>
          )}
          
          {result && result.success && (
            <div className="mt-4 p-4 bg-green-900 rounded">
              <strong>Success!</strong>
              <p>TX Hash: {result.txHash}</p>
              <p>Message: {result.message}</p>
            </div>
          )}
        </div>

        {/* Transaction Details */}
        {txHash && (
          <div className="bg-gray-800 p-6 rounded-lg">
            <h2 className="text-xl font-semibold mb-4">3. Transaction Details</h2>
            <p className="break-all mb-2">
              <strong>TX Hash:</strong> {txHash}
            </p>
            <a
              href={`https://preprod.cardanoscan.io/transaction/${txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 hover:text-blue-300 underline"
            >
              View on Cardanoscan (Preprod)
            </a>
          </div>
        )}

        {/* Debug Info */}
        <div className="mt-8 p-4 bg-gray-900 border border-gray-700 rounded">
          <h3 className="text-sm font-mono mb-2">Debug Info:</h3>
          <pre className="text-xs overflow-auto">
            {JSON.stringify({ minting, error, result }, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  )
}