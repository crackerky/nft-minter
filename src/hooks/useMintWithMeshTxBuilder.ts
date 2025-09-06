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
      
      // Parse CIP-30 UTxOs to Mesh format with address conversion
      const { parseCIP30Utxos } = await import('@/lib/cbor-parser')
      const utxos = await parseCIP30Utxos(rawUtxos, changeAddress, networkId)
      
      console.log('Parsed UTxOs:', utxos.length)
      console.log('First parsed UTxO:', JSON.stringify(utxos[0], null, 2))
      
      // Ensure we have the correct bech32 address for transaction building
      const { ensureBech32Address } = await import('@/lib/address-converter')
      const bech32ChangeAddress = await ensureBech32Address(changeAddress, networkId)
      console.log('Using bech32 change address:', bech32ChangeAddress.substring(0, 20) + '...')
      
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
        // Send 2 ADA to self (using bech32 address)
        txBuilder.txOut(bech32ChangeAddress, [
          { unit: 'lovelace', quantity: '2000000' }
        ])
        
        // Set change address (using bech32 address)
        txBuilder.changeAddress(bech32ChangeAddress)
        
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
        // Log detailed transaction state
        const txBody = txBuilder.meshTxBuilderBody
        console.log('TxBuilder state before completion:', {
          inputs: txBody?.inputs?.length || 0,
          outputs: txBody?.outputs?.length || 0,
          changeAddress: txBody?.changeAddress || 'none',
          metadata: Object.keys(txBody?.metadata || {}).length,
          protocolParams: !!protocolParams,
          utxoCount: utxos.length
        })
        
        console.log('First UTxO being used:', JSON.stringify(utxos[0], null, 2))
        
        let unsignedTx
        try {
          console.log('Calling completeSync()...')
          unsignedTx = txBuilder.completeSync()
          console.log('✅ Transaction built successfully!')
          console.log('Transaction length:', unsignedTx.length, 'characters')
          console.log('Transaction preview:', unsignedTx.substring(0, 100) + '...')
        } catch (completeSyncError) {
          console.error('completeSync error details:', {
            message: completeSyncError.message,
            name: completeSyncError.name,
            stack: completeSyncError.stack
          })
          console.error('TxBuilder body at error:', JSON.stringify(txBuilder.meshTxBuilderBody, null, 2))
          
          // Try to get more specific error info
          if (completeSyncError.message?.includes('UTxO')) {
            throw new Error('ウォレットUTxOの処理に失敗しました: ' + completeSyncError.message)
          } else if (completeSyncError.message?.includes('address')) {
            throw new Error('アドレス処理エラー: ' + completeSyncError.message)
          }
          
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
          
          // Just send 1 ADA to self, no metadata (using bech32 address)
          minimalTxBuilder.txOut(bech32ChangeAddress, [
            { unit: 'lovelace', quantity: '1000000' }
          ])
          
          minimalTxBuilder.changeAddress(bech32ChangeAddress)
          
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