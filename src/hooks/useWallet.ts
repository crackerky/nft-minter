import { useState, useEffect, useCallback } from 'react'
import { SUPPORTED_WALLETS } from '@/lib/constants'
import { parseCardanoBalance } from '@/lib/utils'

export interface WalletState {
  connected: boolean
  connecting: boolean
  walletName: string | null
  address: string | null
  balance: string | null
  api: any | null
  networkId?: number
  isEnabled?: boolean
  supportedExtensions?: number[]
  apiVersion?: number
}

export function useWallet() {
  const [wallet, setWallet] = useState<WalletState>({
    connected: false,
    connecting: false,
    walletName: null,
    address: null,
    balance: null,
    api: null,
    networkId: undefined,
    isEnabled: false,
    supportedExtensions: [],
    apiVersion: undefined
  })

  const checkWalletAvailability = useCallback(async () => {
    const availableWallets: string[] = []
    
    if (typeof window === 'undefined') return availableWallets
    
    for (const walletName of SUPPORTED_WALLETS) {
      const walletObj = (window as any).cardano?.[walletName]
      
      if (walletObj) {
        try {
          // Modern approach: check if wallet is available and properly initialized
          if (typeof walletObj.enable === 'function') {
            // Check if already enabled (whitelisted) without prompting user
            const isEnabled = walletObj.isEnabled ? await walletObj.isEnabled() : false
            console.log(`Wallet ${walletName}: available=${true}, enabled=${isEnabled}`)
            availableWallets.push(walletName)
          }
        } catch (error) {
          console.warn(`Error checking wallet ${walletName}:`, error)
        }
      }
    }
    
    return availableWallets
  }, [])

  const connectWallet = useCallback(async (walletName: string, isManualConnection: boolean = false) => {
    if (typeof window === 'undefined') return

    setWallet(prev => ({ ...prev, connecting: true }))

    try {
      const cardano = (window as any).cardano
      
      if (!cardano || !cardano[walletName]) {
        const errorMessage = isManualConnection 
          ? `カスタムウォレット「${walletName}」が見つかりません。正しいウォレット名を確認し、ブラウザ拡張機能がインストールされていることを確認してください。`
          : `${walletName} ウォレットが見つかりません。ブラウザ拡張機能がインストールされていることを確認してください。`
        throw new Error(errorMessage)
      }

      const walletObj = cardano[walletName]
      
      // CIP-30 best practice: Check if already enabled first
      let api: any
      try {
        const isEnabled = walletObj.isEnabled ? await walletObj.isEnabled() : false
        console.log(`Wallet ${walletName} isEnabled:`, isEnabled)
        
        if (isEnabled) {
          console.log('Wallet is already enabled, using existing connection')
          api = await walletObj.enable()
        } else {
          console.log('Requesting wallet access...')
          // Request access with CIP extensions we support
          const requestedExtensions = [] // Could add CIP numbers for features we need
          api = await walletObj.enable(requestedExtensions)
        }
      } catch (error: any) {
        // Handle CIP-30 standard error codes
        if (error.code === 1) {
          throw new Error('ウォレット接続がユーザーによって拒否されました')
        } else if (error.code === 2) {
          throw new Error('ウォレットの初期化に失敗しました')
        } else if (error.message?.includes('User declined')) {
          throw new Error('ウォレット接続がユーザーによって拒否されました')
        }
        throw new Error(`ウォレット接続エラー: ${error.message || '不明なエラー'}`)
      }
      
      if (!api) {
        throw new Error('ウォレットAPIの取得に失敗しました')
      }

      // Validate wallet API functions exist (CIP-30 compliance check)
      const requiredMethods = ['getNetworkId', 'getChangeAddress', 'getBalance', 'getUtxos']
      for (const method of requiredMethods) {
        if (typeof api[method] !== 'function') {
          console.warn(`Warning: Wallet ${walletName} missing method ${method}`)
        }
      }

      // Enhanced network validation
      let networkId: number
      try {
        networkId = await api.getNetworkId()
        console.log(`Wallet network ID: ${networkId}`)
      } catch (error) {
        console.error('Failed to get network ID:', error)
        throw new Error('ネットワーク情報の取得に失敗しました')
      }
      
      const expectedNetworkId = process.env.NEXT_PUBLIC_NETWORK === 'mainnet' ? 1 : 0
      
      if (networkId !== expectedNetworkId) {
        const currentNetwork = networkId === 1 ? 'Mainnet' : 'Testnet'
        const expectedNetwork = expectedNetworkId === 1 ? 'Mainnet' : 'Testnet'
        throw new Error(`ネットワークが違います。現在: ${currentNetwork}, 必要: ${expectedNetwork}`)
      }

      // Get wallet address with better error handling
      let address: string
      try {
        const changeAddress = await api.getChangeAddress()
        address = changeAddress
        console.log('Wallet address obtained:', address?.substring(0, 20) + '...')
      } catch (error) {
        console.error('Failed to get wallet address:', error)
        throw new Error('ウォレットアドレスの取得に失敗しました')
      }
      
      // 残高を取得（API webhook経由で Koios を使用、APIキー不要）
      let balanceAda = '読み込み中...'
      
      console.log('Starting API-based balance retrieval process...')
      
      try {
        // CIP-30標準で複数の情報を取得
        console.log('Getting wallet information via CIP-30...')
        
        // 1. Payment/Change Address (hex format from CIP-30)
        let walletAddress = null
        try {
          const changeAddressHex = await api.getChangeAddress()
          walletAddress = changeAddressHex
          console.log('Change address (hex):', changeAddressHex?.substring(0, 20) + '...')
        } catch (e) {
          console.warn('Could not get change address:', e)
        }
        
        // 2. Stake Address (if available)
        let stakeAddress = null
        try {
          // Some wallets provide getRewardAddresses
          if (typeof api.getRewardAddresses === 'function') {
            const rewardAddresses = await api.getRewardAddresses()
            if (rewardAddresses && rewardAddresses.length > 0) {
              stakeAddress = rewardAddresses[0]
              console.log('Stake address:', stakeAddress)
            }
          }
        } catch (e) {
          console.warn('Could not get stake address:', e)
        }
        
        // 3. Try to get UTxOs directly (most reliable for balance)
        let utxos = null
        try {
          if (typeof api.getUtxos === 'function') {
            // Get UTxOs with optional amount filter (null = all UTxOs)
            utxos = await api.getUtxos()
            console.log('Got', utxos?.length || 0, 'UTxOs from wallet')
          }
        } catch (e) {
          console.warn('Could not get UTxOs directly:', e)
        }
        
        // 4. Alternative: Try getBalance directly (some wallets support this)
        let directBalance = null
        try {
          if (typeof api.getBalance === 'function') {
            const balanceResponse = await api.getBalance()
            console.log('Direct balance from wallet:', balanceResponse)
            // Parse CBOR if needed
            if (typeof balanceResponse === 'string' && balanceResponse.length < 20) {
              // Looks like a numeric string
              directBalance = balanceResponse
            }
          }
        } catch (e) {
          console.warn('Could not get direct balance:', e)
        }
        
        // API経由でバランス取得（改善版）
        // Netlify Functionsのエンドポイントを使用
        const apiUrl = process.env.NODE_ENV === 'production' 
          ? '/.netlify/functions/wallet-balance-v2'
          : '/api/wallet-balance'
        
        console.log('Calling balance API with collected data...')
        
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            walletAddress,
            stakeAddress,
            utxos: utxos ? utxos.slice(0, 10) : null, // Send first 10 UTxOs for size limit
            directBalance
          })
        })
        
        if (response.ok) {
          const balanceData = await response.json()
          if (balanceData.success) {
            balanceAda = balanceData.balance
            console.log('Balance retrieved successfully via API (Koios):', balanceAda, 'ADA')
          } else {
            throw new Error(balanceData.message || 'API balance fetch failed')
          }
        } else {
          throw new Error(`API request failed: ${response.status}`)
        }
      } catch (apiError) {
        console.warn('API balance fetch failed, falling back to local method:', apiError)
        
        // Fallback to the original reliable balance method
        try {
          const { getWalletBalance } = await import('@/lib/wallet-balance')
          const balanceResult = await getWalletBalance(api)
          
          console.log('Fallback balance result:', balanceResult)
          
          if (balanceResult.success) {
            balanceAda = balanceResult.balance
            console.log(`Balance retrieved successfully via fallback ${balanceResult.method}:`, balanceAda, 'ADA')
          } else {
            balanceAda = balanceResult.balance // Will show appropriate error message
            console.log(`Balance retrieval failed via fallback ${balanceResult.method}`)
          }
        } catch (fallbackError) {
          console.error('Both API and fallback balance retrieval failed:', fallbackError)
          balanceAda = 'バランス取得エラー'
        }
      }

      // Get additional wallet information for better CIP-30 compliance
      let supportedExtensions: number[] = []
      let apiVersion: number = 1
      let isEnabled = true

      try {
        // Try to get supported extensions (if wallet supports it)
        if (typeof walletObj.getExtensions === 'function') {
          supportedExtensions = await walletObj.getExtensions()
          console.log('Wallet supported extensions:', supportedExtensions)
        }
        
        // Try to get API version (if wallet supports it)
        if (typeof walletObj.getAPIVersion === 'function') {
          apiVersion = await walletObj.getAPIVersion()
          console.log('Wallet API version:', apiVersion)
        }
      } catch (extensionError) {
        console.warn('Could not get wallet extension info:', extensionError)
      }

      setWallet({
        connected: true,
        connecting: false,
        walletName,
        address,
        balance: balanceAda,
        api,
        networkId,
        isEnabled,
        supportedExtensions,
        apiVersion
      })

      localStorage.setItem('selectedWallet', walletName)
    } catch (error) {
      console.error('Wallet connection error:', error)
      setWallet(prev => ({ 
        ...prev, 
        connecting: false,
        connected: false,
        walletName: null,
        address: null,
        balance: null,
        api: null,
        networkId: undefined,
        isEnabled: false,
        supportedExtensions: [],
        apiVersion: undefined
      }))
      throw error
    }
  }, [])

  const disconnectWallet = useCallback(() => {
    setWallet({
      connected: false,
      connecting: false,
      walletName: null,
      address: null,
      balance: null,
      api: null,
      networkId: undefined,
      isEnabled: false,
      supportedExtensions: [],
      apiVersion: undefined
    })
    localStorage.removeItem('selectedWallet')
    console.log('Wallet disconnected and state cleared')
  }, [])

  const refreshBalance = useCallback(async () => {
    if (!wallet.api) return

    console.log('Refreshing wallet balance using reliable method...')

    try {
      const { getWalletBalance } = await import('@/lib/wallet-balance')
      const balanceResult = await getWalletBalance(wallet.api)
      
      console.log('Refresh balance result:', balanceResult)
      
      let balanceAda = balanceResult.balance
      
      // If the main methods failed, try Koios as fallback
      if (!balanceResult.success) {
        try {
          console.log('Trying Koios for balance refresh fallback...')
          const { initLucidWithKoios } = await import('@/lib/cardano-koios')
          const lucid = await initLucidWithKoios()
          
          if (lucid) {
            lucid.selectWallet(wallet.api)
            const walletInstance = lucid.wallet()
            
            if (walletInstance) {
              const utxos = await walletInstance.getUtxos()
              
              if (utxos && utxos.length > 0) {
                const totalLovelace = utxos.reduce((sum: bigint, utxo: any) => {
                  let lovelaceValue: bigint = 0n
                  
                  if (utxo.assets?.lovelace) {
                    lovelaceValue = BigInt(utxo.assets.lovelace)
                  } else if (utxo.assets?.[""]) {
                    lovelaceValue = BigInt(utxo.assets[""])
                  } else if (utxo.amount) {
                    lovelaceValue = BigInt(utxo.amount)
                  }
                  
                  return sum + lovelaceValue
                }, 0n)
                
                if (totalLovelace > 0n) {
                  balanceAda = (Number(totalLovelace) / 1_000_000).toFixed(6)
                  console.log('Koios refresh fallback success:', balanceAda, 'ADA')
                }
              }
            }
          }
        } catch (koiosError) {
          console.warn('Koios refresh fallback failed:', koiosError)
          // Keep the original error message
        }
      }
      
      setWallet(prev => ({ ...prev, balance: balanceAda }))
    } catch (error) {
      console.error('Error in balance refresh system:', error)
      setWallet(prev => ({ ...prev, balance: 'リフレッシュエラー' }))
    }
  }, [wallet.api])

  useEffect(() => {
    const autoReconnectWallet = async () => {
      const savedWallet = localStorage.getItem('selectedWallet')
      if (!savedWallet) return
      
      try {
        const availableWallets = await checkWalletAvailability()
        if (availableWallets.includes(savedWallet)) {
          console.log(`Attempting to auto-reconnect to ${savedWallet}`)
          
          // Check if the wallet is already enabled before connecting
          const cardano = (window as any).cardano
          if (cardano?.[savedWallet]?.isEnabled) {
            const isEnabled = await cardano[savedWallet].isEnabled()
            if (isEnabled) {
              console.log(`${savedWallet} is whitelisted, auto-connecting...`)
              await connectWallet(savedWallet)
            } else {
              console.log(`${savedWallet} requires manual connection`)
            }
          }
        } else {
          console.log(`Saved wallet ${savedWallet} is no longer available`)
          localStorage.removeItem('selectedWallet')
        }
      } catch (error) {
        console.warn('Auto-reconnect failed:', error)
      }
    }

    autoReconnectWallet()
  }, [])

  // Since checkWalletAvailability is now async, we need to manage available wallets state
  const [availableWallets, setAvailableWallets] = useState<string[]>([])

  useEffect(() => {
    const updateAvailableWallets = async () => {
      const wallets = await checkWalletAvailability()
      setAvailableWallets(wallets)
    }
    
    updateAvailableWallets()
    
    // Check for wallet availability periodically
    const interval = setInterval(updateAvailableWallets, 3000)
    return () => clearInterval(interval)
  }, [checkWalletAvailability])

  const connectManualWallet = useCallback(async (customWalletName: string) => {
    // Validate wallet name format
    const sanitizedName = customWalletName.toLowerCase().trim()
    
    if (!sanitizedName) {
      throw new Error('ウォレット名を入力してください')
    }
    
    if (!/^[a-zA-Z0-9_-]+$/.test(sanitizedName)) {
      throw new Error('ウォレット名は英数字、ハイフン、アンダースコアのみ使用できます')
    }
    
    console.log(`Attempting manual connection to: ${sanitizedName}`)
    
    // Try to connect with the custom wallet name
    return await connectWallet(sanitizedName, true)
  }, [connectWallet])

  const checkCustomWallet = useCallback(async (walletName: string): Promise<{exists: boolean, enabled?: boolean, error?: string}> => {
    if (typeof window === 'undefined') {
      return { exists: false, error: 'ブラウザ環境が必要です' }
    }
    
    const sanitizedName = walletName.toLowerCase().trim()
    const cardano = (window as any).cardano
    
    if (!cardano || !cardano[sanitizedName]) {
      return { 
        exists: false, 
        error: `${sanitizedName}ウォレットが見つかりません。ブラウザ拡張機能がインストールされていることを確認してください。` 
      }
    }
    
    const walletObj = cardano[sanitizedName]
    
    if (typeof walletObj.enable !== 'function') {
      return { 
        exists: false, 
        error: `${sanitizedName}は有効なCardanoウォレットではありません。` 
      }
    }
    
    try {
      const enabled = walletObj.isEnabled ? await walletObj.isEnabled() : false
      return { exists: true, enabled }
    } catch (error) {
      return { 
        exists: true, 
        enabled: false, 
        error: 'ウォレットの状態確認中にエラーが発生しました' 
      }
    }
  }, [])

  return {
    wallet,
    availableWallets,
    connectWallet,
    connectManualWallet,
    checkCustomWallet,
    disconnectWallet,
    refreshBalance,
    checkWalletAvailability
  }
}