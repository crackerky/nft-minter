import { useState, useCallback } from 'react'
import { Transaction, KoiosProvider } from '@meshsdk/core'
import { NETWORK } from '@/lib/constants'

export interface MeshMintResult {
  success: boolean
  txHash?: string
  message: string
  policyId?: string
  assetName?: string
}

export interface MeshMintState {
  minting: boolean
  error: string | null
  result: MeshMintResult | null
}

export function useMintWithMesh() {
  const [state, setState] = useState<MeshMintState>({
    minting: false,
    error: null,
    result: null
  })

  const mintNFT = useCallback(async (
    walletApi: any,
    metadata: {
      name: string
      description: string
      image: string
      traits?: { [key: string]: string | number }
    }
  ): Promise<MeshMintResult> => {
    setState(prev => ({ ...prev, minting: true, error: null, result: null }))

    try {
      console.log('Starting Mesh.js NFT minting process...')
      
      // Initialize Koios provider
      const koiosProvider = new KoiosProvider(
        NETWORK === 'mainnet' ? 'api' : 'preprod'
      )
      
      // Get wallet information
      const changeAddress = await walletApi.getChangeAddress()
      const utxos = await walletApi.getUtxos()
      
      if (!utxos || utxos.length === 0) {
        throw new Error('ウォレットにUTxOが見つかりません')
      }
      
      console.log('Wallet UTxOs:', utxos.length)
      
      // Create minting policy (time-locked)
      const currentSlot = await koiosProvider.fetchCurrentSlot()
      const invalidAfter = currentSlot + 7200 // 2 hours from now
      
      // Generate unique policy ID and asset name
      const timestamp = Date.now()
      const assetName = metadata.name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 20) + timestamp
      
      // Create CIP-25 compliant metadata
      const cip25Metadata = {
        [assetName]: {
          name: metadata.name,
          description: metadata.description,
          image: metadata.image,
          mediaType: 'image/png',
          ...(metadata.traits && { attributes: metadata.traits })
        }
      }
      
      // Build transaction using Mesh.js
      console.log('Building transaction with Mesh.js...')
      
      const tx = new Transaction({ initiator: walletApi })
        .setNetwork(NETWORK === 'mainnet' ? 'mainnet' : 'preprod')
      
      // Add mint operation
      tx.mintAsset({
        assetName: assetName,
        assetQuantity: '1',
        metadata: cip25Metadata,
        label: '721', // CIP-25 NFT label
        recipient: changeAddress
      })
      
      // Set time to live
      tx.setTimeToLive(invalidAfter.toString())
      
      // Build the transaction
      const unsignedTx = await tx.build()
      console.log('Transaction built successfully')
      
      // Sign transaction with wallet
      console.log('Requesting wallet signature...')
      const signedTx = await walletApi.signTx(unsignedTx, true)
      console.log('Transaction signed successfully')
      
      // Submit transaction
      console.log('Submitting transaction to blockchain...')
      const txHash = await walletApi.submitTx(signedTx)
      console.log('Transaction submitted:', txHash)
      
      const result: MeshMintResult = {
        success: true,
        txHash,
        message: 'NFTが正常にミントされました！',
        assetName
      }
      
      setState(prev => ({ ...prev, result, minting: false }))
      return result
      
    } catch (error) {
      console.error('Mesh.js minting error:', error)
      
      let errorMessage = 'NFTミントに失敗しました'
      
      if (error instanceof Error) {
        if (error.message.includes('UTxO')) {
          errorMessage = 'ウォレットにUTxOが見つかりません'
        } else if (error.message.includes('insufficient')) {
          errorMessage = 'ADA残高が不足しています'
        } else if (error.message.includes('User declined')) {
          errorMessage = 'ユーザーが署名をキャンセルしました'
        } else {
          errorMessage = error.message
        }
      }
      
      setState(prev => ({ 
        ...prev, 
        error: errorMessage, 
        minting: false 
      }))
      
      throw new Error(errorMessage)
    }
  }, [])

  const estimateFee = useCallback(async (walletApi: any): Promise<number> => {
    try {
      // Mesh.js doesn't have direct fee estimation, so we'll use a default
      // Based on typical NFT minting costs
      const baseFee = 0.2 // ADA
      const metadataFee = 0.05 // ADA for metadata
      const mintingFee = 0.05 // ADA for minting
      
      return baseFee + metadataFee + mintingFee // Total: ~0.3 ADA
    } catch (error) {
      console.error('Fee estimation error:', error)
      return 0.3 // Default fee
    }
  }, [])

  const reset = useCallback(() => {
    setState({
      minting: false,
      error: null,
      result: null
    })
  }, [])

  return {
    ...state,
    mintNFT,
    estimateFee,
    reset
  }
}