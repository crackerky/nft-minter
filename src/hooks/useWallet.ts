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
      
      // Koiosを使用して安全に残高を取得（APIキー不要）
      let balanceAda = '0.00'
      try {
        const { initLucidWithKoios } = await import('@/lib/cardano-koios')
        const lucid = await initLucidWithKoios()
        lucid.selectWallet(api)
        
        console.log('Getting UTXOs from Lucid wallet...')
        const utxos = await lucid.wallet.getUtxos()
        console.log('UTXOs received:', utxos.length, 'utxos')
        
        if (utxos && utxos.length > 0) {
          // UTXOsから総ADA残高を計算
          const totalLovelace = utxos.reduce((sum: bigint, utxo: any) => {
            console.log('Processing UTXO:', { assets: utxo.assets })
            const assets = utxo.assets
            
            // Lucid-Cardanoでは空文字列キーがlovelaceを表す
            let lovelace: bigint = 0n
            if (assets && assets[""]) {
              try {
                lovelace = BigInt(assets[""])
                console.log('Found lovelace in empty key:', lovelace.toString())
              } catch (e) {
                console.warn('Error converting lovelace to BigInt:', assets[""], e)
              }
            } else if (assets && assets.lovelace) {
              try {
                lovelace = BigInt(assets.lovelace)
                console.log('Found lovelace in lovelace key:', lovelace.toString())
              } catch (e) {
                console.warn('Error converting lovelace to BigInt:', assets.lovelace, e)
              }
            }
            
            return sum + lovelace
          }, 0n)
          
          console.log('Total lovelace calculated:', totalLovelace.toString())
          
          if (totalLovelace > 0n) {
            const adaAmount = Number(totalLovelace) / 1_000_000
            balanceAda = adaAmount.toFixed(2)
            console.log('Final ADA balance:', balanceAda)
          }
        } else {
          console.log('No UTXOs found in wallet')
          // UTXOが見つからない場合、ウォレットAPIから直接試行
          try {
            const directBalance = await api.getBalance()
            console.log('Direct balance attempt:', directBalance)
            balanceAda = parseCardanoBalance(directBalance)
          } catch (directError) {
            console.warn('Direct balance fetch also failed:', directError)
          }
        }
      } catch (error) {
        console.warn('Failed to get balance via Lucid, falling back to wallet API:', error)
        try {
          const balance = await api.getBalance()
          console.log('Fallback: Raw balance from wallet API:', balance)
          balanceAda = parseCardanoBalance(balance)
          console.log('Fallback: Parsed balance:', balanceAda)
        } catch (fallbackError) {
          console.error('Both balance methods failed:', fallbackError)
          balanceAda = '0.00'
        }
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

    try {
      // Koiosを使用して安全に残高を取得（APIキー不要）
      let balanceAda = '0.00'
      try {
        const { initLucidWithKoios } = await import('@/lib/cardano-koios')
        const lucid = await initLucidWithKoios()
        lucid.selectWallet(wallet.api)
        
        console.log('Refreshing UTXOs from Lucid wallet...')
        const utxos = await lucid.wallet.getUtxos()
        console.log('UTXOs received for refresh:', utxos.length, 'utxos')
        
        if (utxos && utxos.length > 0) {
          const totalLovelace = utxos.reduce((sum: bigint, utxo: any) => {
            const assets = utxo.assets
            let lovelace: bigint = 0n
            
            if (assets && assets[""]) {
              try {
                lovelace = BigInt(assets[""])
              } catch (e) {
                console.warn('Error converting lovelace to BigInt during refresh:', assets[""], e)
              }
            } else if (assets && assets.lovelace) {
              try {
                lovelace = BigInt(assets.lovelace)
              } catch (e) {
                console.warn('Error converting lovelace to BigInt during refresh:', assets.lovelace, e)
              }
            }
            
            return sum + lovelace
          }, 0n)
          
          if (totalLovelace > 0n) {
            const adaAmount = Number(totalLovelace) / 1_000_000
            balanceAda = adaAmount.toFixed(2)
            console.log('Refreshed ADA balance:', balanceAda)
          }
        } else {
          console.log('No UTXOs found during refresh')
          // UTXOが見つからない場合、ウォレットAPIから直接試行
          try {
            const directBalance = await wallet.api.getBalance()
            console.log('Direct balance refresh attempt:', directBalance)
            balanceAda = parseCardanoBalance(directBalance)
          } catch (directError) {
            console.warn('Direct balance refresh also failed:', directError)
          }
        }
      } catch (error) {
        console.warn('Failed to refresh balance via Lucid, falling back to wallet API:', error)
        try {
          const balance = await wallet.api.getBalance()
          console.log('Refresh fallback: Raw balance from wallet API:', balance)
          balanceAda = parseCardanoBalance(balance)
          console.log('Refresh fallback: Parsed balance:', balanceAda)
        } catch (fallbackError) {
          console.error('Both refresh balance methods failed:', fallbackError)
          balanceAda = '0.00'
        }
      }
      
      setWallet(prev => ({ ...prev, balance: balanceAda }))
    } catch (error) {
      console.error('Error refreshing balance:', error)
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