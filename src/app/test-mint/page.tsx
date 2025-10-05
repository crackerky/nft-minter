'use client'

import { useState, useEffect, useRef } from 'react'
import { useMintWithMeshTxBuilder } from '@/hooks/useMintWithMeshTxBuilder'

export default function TestMintPage() {
  const [walletApi, setWalletApi] = useState<any>(null)
  const [address, setAddress] = useState<string>('')
  const [balance, setBalance] = useState<string>('0')
  const [status, setStatus] = useState<string>('Not connected')
  const [txHash, setTxHash] = useState<string>('')

  // Refs to prevent multiple simultaneous calls
  const walletApiRef = useRef<any>(null)
  const isConnectingRef = useRef<boolean>(false)

  const { mintNFT, minting, error, result } = useMintWithMeshTxBuilder()

  // Initialize Cardano and check for available wallets
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Pre-load Cardano WASM module
      import('@/lib/cardano-loader').then(async (loader) => {
        try {
          await loader.default.load()
          console.log('✅ Cardano WASM pre-loaded successfully')
        } catch (error) {
          console.error('❌ Failed to pre-load Cardano WASM:', error)
        }
      })

      // Run diagnostics in development
      if (process.env.NODE_ENV === 'development') {
        import('@/lib/cardano-diagnostics').then(async (diagnostics) => {
          await diagnostics.diagnoseCardanoEnvironment()
        })
      }

      // Check for wallets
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
      walletApiRef.current = mockApi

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
    // Prevent multiple simultaneous connection attempts
    if (isConnectingRef.current) {
      console.log('Connection already in progress')
      return
    }

    // Reuse existing connection if available
    if (walletApiRef.current) {
      console.log('Reusing existing wallet connection')
      setStatus(`Already connected to ${walletName}`)
      return
    }

    try {
      isConnectingRef.current = true
      setStatus(`Connecting to ${walletName}...`)

      const cardano = (window as any).cardano

      if (!cardano || !cardano[walletName]) {
        throw new Error(`${walletName} wallet not found. Please install the wallet extension.`)
      }

      const wallet = cardano[walletName]

      if (!wallet || typeof wallet.enable !== 'function') {
        throw new Error(`${walletName} wallet is invalid or does not support CIP-30`)
      }

      // Enable wallet once and reuse the handle
      console.log(`Enabling ${walletName} wallet...`)
      const api = await wallet.enable()

      if (!api) {
        throw new Error('Wallet API not available after enabling')
      }

      // Store the API reference for reuse
      walletApiRef.current = api
      setWalletApi(api)

      // Serialize wallet calls to avoid parallel RPCs
      // Get address first
      const changeAddr = await api.getChangeAddress()
      setAddress(changeAddr || 'No address available')

      // Then get balance
      const balanceResult = await api.getBalance()

      // Parse balance (CBOR format)
      let parsedBalance = 0
      if (typeof balanceResult === 'string' && balanceResult.length > 10) {
        try {
          // Use CardanoLoader for proper WASM initialization
          const CardanoLoader = (await import('@/lib/cardano-loader')).default
          await CardanoLoader.load()
          const CSL = CardanoLoader.Cardano

          const cleanHex = balanceResult.replace(/^0x/, '')
          const bytes = Buffer.from(cleanHex, 'hex')
          const value = CSL.Value.from_bytes(bytes)
          const coinValue = value.coin()
          parsedBalance = parseInt(coinValue.to_str()) / 1000000
        } catch (parseError) {
          console.error('Balance parsing failed:', parseError)
        }
      }

      setBalance(parsedBalance.toFixed(6))
      setStatus(`Connected to ${walletName}`)

      // Get network info
      const networkId = await api.getNetworkId()
      console.log('Connected:', {
        wallet: walletName,
        network: networkId === 0 ? 'Testnet' : 'Mainnet',
        balance: `${parsedBalance.toFixed(2)} ADA`
      })

    } catch (error: any) {
      console.error('Connection error:', error)
      setStatus(`Failed: ${error.message}`)
      walletApiRef.current = null
      setWalletApi(null)
    } finally {
      isConnectingRef.current = false
    }
  }

  const handleMint = async () => {
    if (!walletApi) {
      alert('Please connect wallet first')
      return
    }

    try {
      setStatus('🚀 Starting NFT mint...')

      const timestamp = Date.now()
      const metadata = {
        name: `CardanoNFT_${timestamp}`,
        description: `NFT minted on ${new Date().toISOString()}`,
        image: 'ipfs://QmRealNFTExample123456789',
        creator: 'Claude Code NFT Minter'
      }

      console.log('Minting NFT with metadata:', metadata)

      setStatus('⚡ Building transaction...')
      const result = await mintNFT(walletApi, metadata)

      if (result.success) {
        setTxHash(result.txHash || '')
        setStatus(`🎉 SUCCESS! NFT minted! TX: ${result.txHash}`)
        console.log('NFT mint successful:', result)

        alert(`🎉 NFT Successfully Minted!\n\nNFT Name: ${metadata.name}\nTx Hash: ${result.txHash}\n\nCheck CardanoScan for confirmation!`)
      }
    } catch (error: any) {
      console.error('Mint error:', error)
      setStatus(`❌ Mint failed: ${error.message}`)
      alert(`Mint failed: ${error.message}\n\nCheck console for details.`)
    }
  }

  const disconnectWallet = () => {
    walletApiRef.current = null
    setWalletApi(null)
    setAddress('')
    setBalance('0')
    setStatus('Disconnected')
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">NFT Mint Test Page</h1>

        {/* Wallet Connection */}
        <div className="bg-gray-800 p-6 rounded-lg mb-6">
          <h2 className="text-xl font-semibold mb-4">1. Connect Wallet</h2>
          <div className="flex gap-4 mb-4 flex-wrap">
            <button
              onClick={() => connectWallet('nami')}
              disabled={!!walletApi}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Connect Nami
            </button>
            <button
              onClick={() => connectWallet('eternl')}
              disabled={!!walletApi}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Connect Eternl
            </button>
            <button
              onClick={() => connectWallet('flint')}
              disabled={!!walletApi}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Connect Flint
            </button>
            <button
              onClick={() => connectWallet('yoroi')}
              disabled={!!walletApi}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 rounded disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Connect Yoroi
            </button>
            <button
              onClick={connectMockWallet}
              disabled={!!walletApi}
              className="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded border-2 border-dashed disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Mock Wallet (Test)
            </button>
            {walletApi && (
              <button
                onClick={disconnectWallet}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded"
              >
                Disconnect
              </button>
            )}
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

        {/* Instructions */}
        <div className="mt-8 p-4 bg-gray-900 border border-gray-700 rounded">
          <h3 className="text-sm font-semibold mb-2">Tips:</h3>
          <ul className="text-xs space-y-1 list-disc list-inside">
            <li>Make sure you're using HTTPS (not file://)</li>
            <li>Allow popups for wallet connection prompts</li>
            <li>Try disabling other Cardano wallets if experiencing issues</li>
            <li>Check browser console for detailed logs</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
