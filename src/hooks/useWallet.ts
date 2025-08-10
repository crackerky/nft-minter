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
}

export function useWallet() {
  const [wallet, setWallet] = useState<WalletState>({
    connected: false,
    connecting: false,
    walletName: null,
    address: null,
    balance: null,
    api: null
  })

  const checkWalletAvailability = useCallback(() => {
    const availableWallets: string[] = []
    
    SUPPORTED_WALLETS.forEach(walletName => {
      if (typeof window !== 'undefined' && (window as any).cardano?.[walletName]) {
        availableWallets.push(walletName)
      }
    })
    
    return availableWallets
  }, [])

  const connectWallet = useCallback(async (walletName: string) => {
    if (typeof window === 'undefined') return

    setWallet(prev => ({ ...prev, connecting: true }))

    try {
      const cardano = (window as any).cardano
      
      if (!cardano || !cardano[walletName]) {
        throw new Error(`${walletName} wallet not found`)
      }

      const api = await cardano[walletName].enable()
      
      if (!api) {
        throw new Error('Failed to connect to wallet')
      }

      const networkId = await api.getNetworkId()
      const expectedNetworkId = process.env.NEXT_PUBLIC_NETWORK === 'mainnet' ? 1 : 0
      
      if (networkId !== expectedNetworkId) {
        throw new Error(`Please switch to ${process.env.NEXT_PUBLIC_NETWORK} network`)
      }

      const changeAddress = await api.getChangeAddress()
      const address = changeAddress
      
      // 残高を取得（信頼性の高い専用ライブラリを使用）
      let balanceAda = '読み込み中...'
      
      console.log('Starting reliable balance retrieval process...')
      
      try {
        const { getWalletBalance } = await import('@/lib/wallet-balance')
        const balanceResult = await getWalletBalance(api)
        
        console.log('Balance result:', balanceResult)
        
        if (balanceResult.success) {
          balanceAda = balanceResult.balance
          console.log(`Balance retrieved successfully via ${balanceResult.method}:`, balanceAda, 'ADA')
        } else {
          balanceAda = balanceResult.balance // Will show appropriate error message
          console.log(`Balance retrieval failed via ${balanceResult.method}`)
        }
        
        // Only try Koios as a secondary method if the primary failed
        if (!balanceResult.success && balanceResult.method !== 'getUtxos') {
          try {
            console.log('Trying Koios as fallback method...')
            const { initLucidWithKoios } = await import('@/lib/cardano-koios')
            const lucid = await initLucidWithKoios()
            
            if (lucid) {
              lucid.selectWallet(api)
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
                    console.log('Koios fallback success:', balanceAda, 'ADA')
                  }
                }
              }
            }
          } catch (koiosError) {
            console.warn('Koios fallback failed:', koiosError)
            // Keep the original error message from wallet-balance
          }
        }
      } catch (error) {
        console.error('Balance retrieval system failed:', error)
        balanceAda = 'システムエラー'
      }

      setWallet({
        connected: true,
        connecting: false,
        walletName,
        address,
        balance: balanceAda,
        api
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
        api: null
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
      api: null
    })
    localStorage.removeItem('selectedWallet')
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
    const savedWallet = localStorage.getItem('selectedWallet')
    if (savedWallet && checkWalletAvailability().includes(savedWallet)) {
      connectWallet(savedWallet).catch(console.error)
    }
  }, [connectWallet, checkWalletAvailability])

  return {
    wallet,
    availableWallets: checkWalletAvailability(),
    connectWallet,
    disconnectWallet,
    refreshBalance
  }
}