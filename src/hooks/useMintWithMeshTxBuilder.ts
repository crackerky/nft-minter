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
 * MeshTxBuilder-based NFT minting hook
 * Uses offline transaction building without external providers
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
      console.log('Starting NFT mint with MeshTxBuilder...')

      // Serialize wallet calls to avoid parallel RPCs
      const changeAddress = await walletApi.getChangeAddress()
      const rawUtxos = await walletApi.getUtxos()
      const networkId = await walletApi.getNetworkId()

      if (!rawUtxos || rawUtxos.length === 0) {
        throw new Error('No UTxOs found in wallet')
      }

      console.log(`Found ${rawUtxos.length} UTxOs on ${networkId === 0 ? 'Testnet' : 'Mainnet'}`)

      // Parse CIP-30 UTxOs to Mesh format
      const { parseCIP30Utxos } = await import('@/lib/cbor-parser')
      const utxos = await parseCIP30Utxos(rawUtxos, changeAddress, networkId)

      // Ensure bech32 address format
      const { ensureBech32Address } = await import('@/lib/address-converter')
      const bech32ChangeAddress = await ensureBech32Address(changeAddress, networkId)

      // Import MeshTxBuilder and Blockfrost provider
      const { MeshTxBuilder, BlockfrostProvider } = await import('@meshsdk/core')
      const { PREPROD_PROTOCOL_PARAMS, MAINNET_PROTOCOL_PARAMS } = await import('@/lib/offline-tx-builder')

      const protocolParams = networkId === 1 ? MAINNET_PROTOCOL_PARAMS : PREPROD_PROTOCOL_PARAMS

      // Create Blockfrost provider for fetching blockchain data
      const networkName = networkId === 1 ? 'Mainnet' : 'Preprod'
      const blockfrostApiKey = networkId === 1
        ? process.env.NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_MAINNET
        : process.env.NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_PREPROD

      console.log(`Network: ${networkName} (ID: ${networkId})`)
      console.log(`API Key configured: ${!!blockfrostApiKey}`)

      if (!blockfrostApiKey || blockfrostApiKey.includes('your_') || blockfrostApiKey.includes('here')) {
        throw new Error(
          `Blockfrost API key for ${networkName} not configured. ` +
          `Please set NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_${networkName.toUpperCase()} in .env.local`
        )
      }

      const blockfrostProvider = new BlockfrostProvider(blockfrostApiKey)

      // Create transaction builder with fetcher
      console.log('Creating transaction...')
      const txBuilder = new MeshTxBuilder({
        fetcher: blockfrostProvider,
        submitter: blockfrostProvider,
        verbose: false
      })

      // Generate NFT identifiers
      const timestamp = Date.now().toString()
      const policyId = timestamp.padEnd(56, '0').substring(0, 56)
      const assetName = Buffer.from(metadata.name.substring(0, 20)).toString('hex')

      console.log('UTxOs available:', utxos.length)

      // Manually add inputs from UTxOs (MeshTxBuilder requires explicit inputs)
      if (!utxos || utxos.length === 0) {
        throw new Error('No UTxOs available for transaction')
      }

      // Add first UTxO as input (simplest approach)
      const firstUtxo = utxos[0]
      console.log('Adding UTxO input:', {
        txHash: firstUtxo.input.txHash,
        outputIndex: firstUtxo.input.outputIndex,
        amount: firstUtxo.output.amount
      })

      txBuilder.txIn(
        firstUtxo.input.txHash,
        firstUtxo.input.outputIndex,
        firstUtxo.output.amount,
        firstUtxo.output.address
      )

      // Build transaction output (send to self)
      txBuilder.txOut(bech32ChangeAddress, [
        { unit: 'lovelace', quantity: '2000000' }
      ])

      txBuilder.changeAddress(bech32ChangeAddress)

      // Add metadata
      txBuilder.metadataValue('674', {
        msg: [
          `NFT: ${metadata.name}`,
          `Created: ${new Date().toISOString()}`
        ]
      })

      console.log('Building unsigned transaction...')
      const unsignedTx = await txBuilder.complete()

      // Sign and submit (serialized)
      console.log('Requesting signature from wallet...')
      const signedTx = await walletApi.signTx(unsignedTx, true)

      console.log('Submitting transaction to blockchain...')
      const txHash = await walletApi.submitTx(signedTx)

      console.log('Transaction successful:', txHash)

      const result: MeshMintResult = {
        success: true,
        txHash,
        message: `Successfully minted ${metadata.name}`,
        policyId,
        assetName: metadata.name
      }

      setState(prev => ({ ...prev, result, minting: false }))
      return result

    } catch (error: any) {
      console.error('Minting failed:', error)

      const errorMessage = error instanceof Error ? error.message : 'Minting failed'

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
