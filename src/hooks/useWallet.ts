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
      
      // Lucid-Cardanoを使用して安全に残高を取得
      let balanceAda = '0.00'
      try {
        const { initLucid } = await import('@/lib/cardano-client')
        const lucid = await initLucid()
        lucid.selectWallet(api)
        
        const utxos = await lucid.wallet.getUtxos()
        if (utxos && utxos.length > 0) {
          // UTXOsから総ADA残高を計算
          const totalLovelace = utxos.reduce((sum: bigint, utxo: any) => {
            const assets = utxo.assets
            // "" (空文字列)キーがADA(lovelace)を表す
            const lovelace = assets[""] || assets.lovelace || 0n
            return sum + BigInt(lovelace)
          }, 0n)
          
          const adaAmount = Number(totalLovelace) / 1_000_000
          balanceAda = adaAmount.toFixed(2)
        }
      } catch (error) {
        console.warn('Failed to get balance via Lucid, falling back to wallet API:', error)
        try {
          const balance = await api.getBalance()
          balanceAda = parseCardanoBalance(balance)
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
      // Lucid-Cardanoを使用して安全に残高を取得
      let balanceAda = '0.00'
      try {
        const { initLucid } = await import('@/lib/cardano-client')
        const lucid = await initLucid()
        lucid.selectWallet(wallet.api)
        
        const utxos = await lucid.wallet.getUtxos()
        if (utxos && utxos.length > 0) {
          const totalLovelace = utxos.reduce((sum: bigint, utxo: any) => {
            const assets = utxo.assets
            const lovelace = assets[""] || assets.lovelace || 0n
            return sum + BigInt(lovelace)
          }, 0n)
          
          const adaAmount = Number(totalLovelace) / 1_000_000
          balanceAda = adaAmount.toFixed(2)
        }
      } catch (error) {
        console.warn('Failed to refresh balance via Lucid, falling back to wallet API:', error)
        const balance = await wallet.api.getBalance()
        balanceAda = parseCardanoBalance(balance)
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