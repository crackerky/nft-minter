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
      
      // 残高を取得（複数の方法を試行）
      let balanceAda = '0.00'
      
      console.log('Starting balance retrieval process...')
      
      // Method 1: Try Koios with Lucid Evolution
      try {
        console.log('Attempting balance via Koios/Lucid Evolution...')
        const { initLucidWithKoios } = await import('@/lib/cardano-koios')
        const lucid = await initLucidWithKoios()
        
        if (lucid) {
          console.log('Lucid instance created successfully')
          lucid.selectWallet(api)
          console.log('Wallet selected in Lucid')
          
          // Try to get wallet instance first
          const walletInstance = lucid.wallet()
          console.log('Wallet instance:', walletInstance ? 'exists' : 'null')
          
          if (!walletInstance) {
            throw new Error('Failed to get wallet instance from Lucid')
          }
          
          const utxos = await walletInstance.getUtxos()
          console.log('Koios UTXOs received:', utxos?.length || 0, 'utxos')
          
          if (utxos && utxos.length > 0) {
            console.log('Sample UTXO structure:', JSON.stringify(utxos[0], null, 2))
            
            const totalLovelace = utxos.reduce((sum: bigint, utxo: any) => {
              // Lucid Evolution uses different structure
              let lovelaceValue: bigint = 0n
              
              // Check different possible structures for UTXO
              if (utxo.assets) {
                // Standard Lucid Evolution format
                if (utxo.assets.lovelace) {
                  lovelaceValue = BigInt(utxo.assets.lovelace)
                } else if (utxo.assets[""]) {
                  lovelaceValue = BigInt(utxo.assets[""])
                } else if (utxo.assets["0"]) {
                  lovelaceValue = BigInt(utxo.assets["0"])
                }
              } else if (utxo.amount) {
                // Alternative structure with amount field
                if (typeof utxo.amount === 'string' || typeof utxo.amount === 'number') {
                  lovelaceValue = BigInt(utxo.amount)
                } else if (utxo.amount.lovelace) {
                  lovelaceValue = BigInt(utxo.amount.lovelace)
                }
              }
              
              console.log('UTXO lovelace extracted:', lovelaceValue.toString())
              return sum + lovelaceValue
            }, 0n)
            
            if (totalLovelace > 0n) {
              balanceAda = (Number(totalLovelace) / 1_000_000).toFixed(6)
              console.log('Koios balance success:', balanceAda, 'ADA')
            }
          }
        }
      } catch (koiosError) {
        console.warn('Koios balance method failed:', koiosError)
      }
      
      // Method 2: Try direct wallet API if Koios failed
      if (balanceAda === '0.00') {
        try {
          console.log('Attempting balance via direct wallet API...')
          const rawBalance = await api.getBalance()
          console.log('Raw wallet balance:', rawBalance)
          
          // Handle different balance formats
          if (rawBalance) {
            if (typeof rawBalance === 'string') {
              // CBOR hex string - try to parse as number
              if (/^[0-9a-fA-F]+$/.test(rawBalance) && rawBalance.length > 10) {
                console.log('CBOR hex balance detected, using fallback')
                balanceAda = '連携中...'
              } else {
                // Try direct conversion
                const lovelaceNum = parseInt(rawBalance, 10)
                if (!isNaN(lovelaceNum)) {
                  balanceAda = (lovelaceNum / 1_000_000).toFixed(6)
                }
              }
            } else if (typeof rawBalance === 'number') {
              balanceAda = (rawBalance / 1_000_000).toFixed(6)
            } else if (typeof rawBalance === 'object') {
              // Handle structured balance object
              balanceAda = parseCardanoBalance(rawBalance)
            }
            
            console.log('Direct wallet balance success:', balanceAda, 'ADA')
          }
        } catch (directError) {
          console.warn('Direct wallet balance failed:', directError)
        }
      }
      
      // Method 3: Try alternative wallet methods
      if (balanceAda === '0.00' || balanceAda === '連携中...') {
        try {
          console.log('Attempting alternative wallet methods...')
          
          // Try getUtxos directly from wallet
          if (api.getUtxos) {
            const walletUtxos = await api.getUtxos()
            console.log('Direct wallet UTXOs:', walletUtxos?.length || 0)
            
            if (walletUtxos && walletUtxos.length > 0) {
              let totalFromWallet = 0
              for (const utxo of walletUtxos) {
                if (utxo.amount) {
                  totalFromWallet += parseInt(utxo.amount, 10) || 0
                }
              }
              
              if (totalFromWallet > 0) {
                balanceAda = (totalFromWallet / 1_000_000).toFixed(6)
                console.log('Alternative wallet method success:', balanceAda, 'ADA')
              }
            }
          }
        } catch (altError) {
          console.warn('Alternative wallet methods failed:', altError)
        }
      }
      
      // Final fallback
      if (balanceAda === '0.00') {
        console.log('All balance methods failed, showing loading state')
        balanceAda = '読み込み中...'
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

    console.log('Refreshing wallet balance...')
    let balanceAda = '0.00'

    try {
      // Method 1: Try Koios with Lucid Evolution
      try {
        const { initLucidWithKoios } = await import('@/lib/cardano-koios')
        const lucid = await initLucidWithKoios()
        
        if (lucid) {
          lucid.selectWallet(wallet.api)
          const utxos = await lucid.wallet().getUtxos()
          
          if (utxos && utxos.length > 0) {
            const totalLovelace = utxos.reduce((sum: bigint, utxo: any) => {
              let lovelaceValue: bigint = 0n
              
              if (utxo.assets) {
                if (utxo.assets.lovelace) {
                  lovelaceValue = BigInt(utxo.assets.lovelace)
                } else if (utxo.assets[""]) {
                  lovelaceValue = BigInt(utxo.assets[""])
                } else if (utxo.assets["0"]) {
                  lovelaceValue = BigInt(utxo.assets["0"])
                }
              }
              
              return sum + lovelaceValue
            }, 0n)
            
            if (totalLovelace > 0n) {
              balanceAda = (Number(totalLovelace) / 1_000_000).toFixed(6)
              console.log('Refresh via Koios success:', balanceAda, 'ADA')
            }
          }
        }
      } catch (koiosError) {
        console.warn('Koios refresh failed:', koiosError)
      }
      
      // Method 2: Try direct wallet API
      if (balanceAda === '0.00') {
        try {
          const rawBalance = await wallet.api.getBalance()
          
          if (rawBalance) {
            if (typeof rawBalance === 'string') {
              if (!/^[0-9a-fA-F]+$/.test(rawBalance) || rawBalance.length <= 10) {
                const lovelaceNum = parseInt(rawBalance, 10)
                if (!isNaN(lovelaceNum)) {
                  balanceAda = (lovelaceNum / 1_000_000).toFixed(6)
                }
              }
            } else if (typeof rawBalance === 'number') {
              balanceAda = (rawBalance / 1_000_000).toFixed(6)
            } else {
              balanceAda = parseCardanoBalance(rawBalance)
            }
            
            console.log('Refresh via direct API success:', balanceAda, 'ADA')
          }
        } catch (directError) {
          console.warn('Direct API refresh failed:', directError)
        }
      }
      
      // Method 3: Alternative methods
      if (balanceAda === '0.00') {
        try {
          if (wallet.api.getUtxos) {
            const walletUtxos = await wallet.api.getUtxos()
            
            if (walletUtxos && walletUtxos.length > 0) {
              let totalFromWallet = 0
              for (const utxo of walletUtxos) {
                if (utxo.amount) {
                  totalFromWallet += parseInt(utxo.amount, 10) || 0
                }
              }
              
              if (totalFromWallet > 0) {
                balanceAda = (totalFromWallet / 1_000_000).toFixed(6)
                console.log('Refresh via alternative method success:', balanceAda, 'ADA')
              }
            }
          }
        } catch (altError) {
          console.warn('Alternative refresh methods failed:', altError)
        }
      }
      
      if (balanceAda === '0.00') {
        balanceAda = '更新失敗'
      }
      
      setWallet(prev => ({ ...prev, balance: balanceAda }))
    } catch (error) {
      console.error('Error refreshing balance:', error)
      setWallet(prev => ({ ...prev, balance: 'エラー' }))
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