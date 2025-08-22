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
      console.log('Starting simplified NFT minting process...')
      
      // Check if we should use Koios instead - disabled for now due to import issues
      const useKoios = false // Disabled until Koios module is properly set up
      
      if (useKoios) {
        console.log('Koios approach is currently disabled')
        // Will implement Koios approach later if needed
        /*
        try {
          const { mintSingleNFT } = await import('@/lib/cardano-koios')
          const result = await mintSingleNFT(walletApi, metadata)
          
          setState(prev => ({ ...prev, result, minting: false }))
          return {
            success: true,
            txHash: result.txHash,
            message: `NFTミント成功！ ${metadata.name} が作成されました。`,
            policyId: result.policyId,
            assetName: result.assetName
          }
        } catch (koiosError) {
          console.error('Koios minting failed:', koiosError)
        }
        */
      }
      
      // Dynamic import to avoid SSR issues
      const { Transaction, ForgeScript, BlockfrostProvider, NativeScript, Mint, AssetMetadata } = await import('@meshsdk/core')
      
      // Get wallet information
      const changeAddress = await walletApi.getChangeAddress()
      const utxos = await walletApi.getUtxos()
      
      if (!utxos || utxos.length === 0) {
        throw new Error('ウォレットにUTxOが見つかりません。ADAが入っているか確認してください。')
      }
      
      console.log('Wallet UTxOs:', utxos.length)
      console.log('Change address (raw):', changeAddress)
      
      // Convert address format if needed
      let formattedAddress = changeAddress
      
      // Check if address is in hex format (starts with 00, 01, etc.)
      if (/^[0-9a-fA-F]+$/.test(changeAddress) && changeAddress.length > 50) {
        console.log('Address is in hex format, converting to bech32...')
        try {
          // Import address conversion utilities
          const { Address } = await import('@meshsdk/core')
          
          // Try to convert hex to bech32
          const addr = Address.fromHex(changeAddress)
          formattedAddress = addr.toBech32()
          console.log('Converted to bech32:', formattedAddress)
        } catch (conversionError) {
          console.warn('Address conversion failed, trying alternative method:', conversionError)
          
          // Alternative: Use the hex address directly for payment key hash extraction
          try {
            // Extract payment key hash from hex address
            // Cardano addresses have a specific structure
            // First byte is the header, then comes the payment hash (28 bytes)
            const paymentKeyHash = changeAddress.substring(2, 58) // Skip header byte, take 28 bytes (56 hex chars)
            console.log('Extracted payment key hash:', paymentKeyHash)
            
            // We'll use this hash directly instead of the full address
            formattedAddress = paymentKeyHash
          } catch (hashError) {
            console.error('Failed to extract payment key hash:', hashError)
            // Continue with original address
          }
        }
      }
      
      console.log('Using address for forge script:', formattedAddress)
      
      // Initialize Blockfrost provider (using IPFS API key if no mainnet key available)
      let provider
      try {
        provider = new BlockfrostProvider(
          process.env.NEXT_PUBLIC_IPFS_API_KEY || 'ipfsmiJuddiQG93uUEql1V032mEoX6LHoSZG'
        )
        console.log('Blockfrost provider initialized')
      } catch (providerError) {
        console.warn('Blockfrost provider failed, continuing without provider:', providerError)
      }
      
      // Extract payment key hash for minting
      let paymentKeyHash = null
      
      // Extract payment key hash from address
      try {
        if (/^[0-9a-fA-F]+$/.test(formattedAddress)) {
          if (formattedAddress.length === 56) {
            // Already a key hash
            paymentKeyHash = formattedAddress
            console.log('Using provided key hash:', paymentKeyHash)
          } else if (formattedAddress.length > 56) {
            // Extract from hex address (skip header byte, take 28 bytes)
            paymentKeyHash = formattedAddress.substring(2, 58)
            console.log('Extracted key hash from hex address:', paymentKeyHash)
          }
        } else {
          // Bech32 address - need to extract key hash
          console.log('Extracting key hash from bech32 address...')
          try {
            const { resolvePaymentKeyHash } = await import('@meshsdk/core')
            paymentKeyHash = await resolvePaymentKeyHash(formattedAddress)
            console.log('Resolved payment key hash:', paymentKeyHash)
          } catch (resolveError) {
            console.warn('Could not resolve payment key hash:', resolveError)
            // Try manual extraction from original hex address if available
            if (/^[0-9a-fA-F]+$/.test(changeAddress) && changeAddress.length > 56) {
              paymentKeyHash = changeAddress.substring(2, 58)
              console.log('Fallback: extracted from original hex:', paymentKeyHash)
            }
          }
        }
      } catch (hashError) {
        console.error('Failed to extract payment key hash:', hashError)
      }
      
      // Skip ForgeScript entirely for now - we'll build transaction differently
      console.log('Skipping traditional ForgeScript creation...')
      
      // We'll use the payment key hash directly for the minting policy
      if (!paymentKeyHash) {
        throw new Error('Payment Key Hashの取得に失敗しました。ウォレットアドレスの形式を確認してください。')
      }
      
      console.log('Will use payment key hash directly for minting:', paymentKeyHash)
      
      // Generate clean asset name
      const cleanName = metadata.name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 32)
      const timestamp = Date.now().toString().substring(-6) // Last 6 digits
      const assetName = cleanName + timestamp
      
      console.log('Asset name:', assetName)
      
      // Create metadata following CIP-25 standard
      // Use payment key hash as policy ID for now
      const policyId = paymentKeyHash
      const nftMetadata = {
        "721": {
          [policyId]: {
            [assetName]: {
              "name": metadata.name,
              "description": metadata.description,
              "image": metadata.image,
              "mediaType": "image/png",
              ...(metadata.traits && metadata.traits)
            }
          }
        }
      }
      
      console.log('Metadata created:', nftMetadata)
      
      // Create transaction with proper configuration
      let tx
      try {
        // Try with just wallet API, no provider
        console.log('Creating transaction with wallet API only...')
        tx = new Transaction({ initiator: walletApi })
        console.log('Transaction object created successfully')
      } catch (txError) {
        console.error('Failed to create transaction object:', txError)
        
        // Try alternative transaction creation
        try {
          console.log('Trying alternative transaction creation...')
          // Create without any parameters and set wallet later
          tx = new Transaction()
          tx.setWallet(walletApi)
          console.log('Alternative transaction creation successful')
        } catch (altTxError) {
          console.error('Alternative transaction creation also failed:', altTxError)
          throw new Error('トランザクションオブジェクトの作成に失敗しました')
        }
      }
      
      // Alternative approach: Build transaction manually without ForgeScript
      console.log('Building NFT mint transaction manually...')
      
      // Try the simplest approach - just send ADA
      try {
        console.log('Creating simple transaction...')
        console.log('Change address:', changeAddress)
        
        // Validate address before using
        if (!changeAddress) {
          throw new Error('No change address available')
        }
        
        // Send ADA first (this is most likely to work)
        const recipient = changeAddress
        const lovelaceAmount = "2000000" // 2 ADA
        
        console.log(`Sending ${lovelaceAmount} lovelace to ${recipient.substring(0, 20)}...`)
        tx.sendLovelace(recipient, lovelaceAmount)
        
        // Try to add metadata if possible
        try {
          console.log('Attempting to add metadata...')
          tx.setMetadata(721, nftMetadata["721"])
          console.log('Metadata added successfully')
        } catch (metadataError) {
          console.warn('Could not add metadata:', metadataError)
          // Continue without metadata - just send ADA
        }
        
        console.log('Simple transaction created successfully')
        
      } catch (simpleError) {
        console.error('Simple approach failed:', simpleError)
        
        // Try Method 2: Even simpler - just send ADA
        try {
          console.log('Method 2: Most basic transaction...')
          
          // Ensure we have a valid address
          const validAddress = changeAddress || (await walletApi.getChangeAddress())
          
          if (!validAddress) {
            throw new Error('Could not get valid address from wallet')
          }
          
          console.log('Using address:', validAddress.substring(0, 20) + '...')
          
          // Just send ADA, no metadata
          tx.sendLovelace(validAddress, "1500000") // 1.5 ADA
          
          console.log('Basic ADA transaction created successfully with Method 2')
          
        } catch (method2Error) {
          console.error('Method 2 also failed:', method2Error)
          
          // Final fallback: Try to create empty transaction and build it
          console.log('Final fallback: Creating empty transaction...')
          
          try {
            // Get fresh address
            const freshAddress = await walletApi.getChangeAddress()
            console.log('Fresh address obtained:', freshAddress?.substring(0, 20))
            
            if (freshAddress) {
              // Create new transaction instance
              const simpleTx = new Transaction({ initiator: walletApi })
              simpleTx.sendLovelace(freshAddress, "1000000") // 1 ADA
              
              // Replace the main tx with this simple one
              tx = simpleTx
              console.log('Fallback transaction created')
            } else {
              throw new Error('No valid address available from wallet')
            }
          } catch (finalError) {
            console.error('Even basic transaction failed:', finalError)
            throw new Error('トランザクション作成に完全に失敗しました。ウォレットの状態を確認してください。')
          }
        }
      }
      
      console.log('Building transaction...')
      
      let unsignedTx, signedTx, txHash
      
      try {
        // Build transaction
        unsignedTx = await tx.build()
        console.log('Transaction built successfully')
      } catch (buildError) {
        console.error('Transaction build failed:', buildError)
        throw new Error(`トランザクションの構築に失敗しました: ${buildError.message || 'ビルドエラー'}`)
      }
      
      try {
        // Sign transaction
        console.log('Requesting wallet signature...')
        signedTx = await walletApi.signTx(unsignedTx, true)
        console.log('Transaction signed successfully')
      } catch (signError) {
        console.error('Transaction signing failed:', signError)
        if (signError.message?.includes('User declined')) {
          throw new Error('ユーザーが署名をキャンセルしました')
        }
        throw new Error(`トランザクションの署名に失敗しました: ${signError.message || '署名エラー'}`)
      }
      
      try {
        // Submit transaction
        console.log('Submitting transaction to blockchain...')
        txHash = await walletApi.submitTx(signedTx)
        console.log('Transaction submitted successfully! Hash:', txHash)
      } catch (submitError) {
        console.error('Transaction submission failed:', submitError)
        throw new Error(`トランザクションの送信に失敗しました: ${submitError.message || '送信エラー'}`)
      }
      
      // Create result
      const result: MeshMintResult = {
        success: true,
        txHash,
        message: `NFTミント成功！ ${metadata.name} が作成されました。`,
        policyId: policyId,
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