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
      const balance = await api.getBalance()
      
      const address = changeAddress
      const balanceAda = parseCardanoBalance(balance)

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
      const balance = await wallet.api.getBalance()
      const balanceAda = parseCardanoBalance(balance)
      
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