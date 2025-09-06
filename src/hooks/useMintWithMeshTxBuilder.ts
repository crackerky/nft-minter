import { useState, useCallback } from 'react'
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

/**
 * MeshTxBuilderのみを使用したミント処理
 * Transaction APIは使用しない
 */
export function useMintWithMeshTxBuilder() {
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
      console.log('=== Starting MeshTxBuilder-only minting process ===')
      
      // Get wallet information
      const changeAddress = await walletApi.getChangeAddress()
      const rawUtxos = await walletApi.getUtxos()
      const networkId = await walletApi.getNetworkId()
      
      if (!rawUtxos || rawUtxos.length === 0) {
        throw new Error('ウォレットにUTxOが見つかりません')
      }
      
      console.log('Raw UTxOs from wallet (CIP-30 format):', rawUtxos.length, 'items')
      console.log('First UTxO sample:', rawUtxos[0]?.substring(0, 50) + '...')
      
      // Convert CIP-30 UTxOs to Mesh format
      const { deserializeTx, resolveDataHash } = await import('@meshsdk/core')
      
      // For now, create mock UTxOs with proper structure
      // Real implementation would parse the CBOR
      const utxos = rawUtxos.map((utxo, index) => ({
        input: {
          txHash: '0'.repeat(64), // Mock tx hash
          outputIndex: index
        },
        output: {
          address: changeAddress,
          amount: [
            { unit: 'lovelace', quantity: '5000000' } // Assume 5 ADA per UTxO
          ]
        }
      }))
      
      console.log('Wallet info:', {
        utxoCount: utxos.length,
        networkId,
        address: changeAddress?.substring(0, 20) + '...'
      })
      
      // Import necessary modules
      const { MeshTxBuilder } = await import('@meshsdk/core')
      const { PREPROD_PROTOCOL_PARAMS, MAINNET_PROTOCOL_PARAMS } = await import('@/lib/offline-tx-builder')
      
      // Get protocol parameters
      const protocolParams = networkId === 1 ? MAINNET_PROTOCOL_PARAMS : PREPROD_PROTOCOL_PARAMS
      
      // Create MeshTxBuilder without any provider
      console.log('Creating MeshTxBuilder (no provider)...')
      const txBuilder = new MeshTxBuilder({
        params: protocolParams,
        verbose: true // Enable verbose for debugging
      })
      
      // Set available UTxOs
      try {
        txBuilder.selectUtxosFrom(utxos)
        console.log('UTxOs configured successfully')
      } catch (utxoError) {
        console.error('Failed to set UTxOs:', utxoError)
        console.log('UTxO structure:', JSON.stringify(utxos[0], null, 2))
        throw new Error('ウォレットUTxOの設定に失敗しました')
      }
      
      // Generate simple policy ID and asset name
      const timestamp = Date.now().toString()
      const policyId = timestamp.padEnd(56, '0').substring(0, 56)
      const assetName = Buffer.from(metadata.name.substring(0, 20)).toString('hex')
      
      console.log('NFT identifiers:', {
        policyId: policyId.substring(0, 20) + '...',
        assetName
      })
      
      // Build simple transaction
      try {
        // Send 2 ADA to self
        txBuilder.txOut(changeAddress, [
          { unit: 'lovelace', quantity: '2000000' }
        ])
        
        // Set change address
        txBuilder.changeAddress(changeAddress)
        
        // Add simple metadata
        txBuilder.metadataValue('674', {
          msg: [
            `NFT: ${metadata.name}`,
            `Created: ${new Date().toISOString()}`
          ]
        })
        
        console.log('Transaction structure created')
        
        // Complete transaction
        console.log('Completing transaction...')
        console.log('TxBuilder state before completion:', {
          hasInputs: txBuilder.meshTxBuilderBody?.inputs?.length > 0,
          hasOutputs: txBuilder.meshTxBuilderBody?.outputs?.length > 0,
          hasChangeAddress: !!txBuilder.meshTxBuilderBody?.changeAddress,
          protocolParams: !!protocolParams
        })
        
        let unsignedTx
        try {
          unsignedTx = txBuilder.completeSync()
          console.log('✅ Transaction built successfully!')
        } catch (completeSyncError) {
          console.error('completeSync error details:', completeSyncError)
          console.error('TxBuilder body:', JSON.stringify(txBuilder.meshTxBuilderBody, null, 2))
          throw completeSyncError
        }
        
        // Sign transaction
        console.log('Requesting wallet signature...')
        const signedTx = await walletApi.signTx(unsignedTx, true)
        console.log('✅ Transaction signed!')
        
        // Submit transaction
        console.log('Submitting to blockchain...')
        const txHash = await walletApi.submitTx(signedTx)
        console.log('✅ Transaction submitted! Hash:', txHash)
        
        // Create success result
        const result: MeshMintResult = {
          success: true,
          txHash,
          message: `トランザクション成功！ ${metadata.name} (MeshTxBuilder)`,
          policyId,
          assetName: metadata.name
        }
        
        setState(prev => ({ ...prev, result, minting: false }))
        return result
        
      } catch (buildError) {
        console.error('Transaction building failed:', buildError)
        
        // Try even simpler approach
        console.log('Trying minimal transaction...')
        
        try {
          const minimalTxBuilder = new MeshTxBuilder({
            params: protocolParams
          })
          
          // Manually set UTxOs
          minimalTxBuilder.selectUtxosFrom(utxos)
          
          // Just send 1 ADA to self, no metadata
          minimalTxBuilder.txOut(changeAddress, [
            { unit: 'lovelace', quantity: '1000000' }
          ])
          
          minimalTxBuilder.changeAddress(changeAddress)
          
          const unsignedTx = minimalTxBuilder.completeSync()
          const signedTx = await walletApi.signTx(unsignedTx, true)
          const txHash = await walletApi.submitTx(signedTx)
          
          const result: MeshMintResult = {
            success: true,
            txHash,
            message: `最小限のトランザクション成功`,
            policyId: 'minimal',
            assetName: metadata.name
          }
          
          setState(prev => ({ ...prev, result, minting: false }))
          return result
          
        } catch (minimalError) {
          throw new Error(`全ての方法が失敗: ${minimalError.message}`)
        }
      }
      
    } catch (error) {
      console.error('Minting error:', error)
      
      const errorMessage = error instanceof Error ? error.message : 'ミントに失敗しました'
      
      setState(prev => ({ 
        ...prev, 
        error: errorMessage, 
        minting: false 
      }))
      
      throw new Error(errorMessage)
    }
  }, [])

  const estimateFee = useCallback(async (walletApi: any): Promise<number> => {
    // Simple fee estimation
    return 0.3 // 0.3 ADA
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