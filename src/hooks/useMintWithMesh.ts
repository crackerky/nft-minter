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
      console.log('Starting REAL Mesh.js NFT minting process...')
      
      // Dynamic import to avoid SSR issues
      const { Transaction, ForgeScript, BlockfrostProvider, NativeScript } = await import('@meshsdk/core')
      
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
      
      // Create ForgeScript for minting policy - MUST be Native script for NFT minting
      let forgeScript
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
      
      // Create Native script with the key hash
      if (paymentKeyHash) {
        try {
          console.log('Creating Native ForgeScript with key hash...')
          
          // Use the simplest approach - withOneSignature with the key hash
          // This should create a Native script, not Plutus
          forgeScript = ForgeScript.withOneSignature(paymentKeyHash)
          console.log('ForgeScript created with withOneSignature')
          
          // Ensure it's marked as Native type
          if (!forgeScript.type || forgeScript.type !== "Native") {
            console.log('Explicitly setting script type to Native')
            forgeScript.type = "Native"
          }
          
        } catch (scriptError) {
          console.error('ForgeScript creation failed:', scriptError)
          
          // Fallback: Create a basic Native script manually
          try {
            console.log('Creating basic Native script manually...')
            
            // Create the most basic Native script
            const nativeScript = NativeScript.fromCore({
              type: "sig",
              keyHash: paymentKeyHash
            })
            
            // Wrap it in ForgeScript
            forgeScript = new ForgeScript(nativeScript, "Native")
            console.log('Manual Native ForgeScript created')
            
          } catch (manualError) {
            console.error('Manual creation also failed:', manualError)
            
            // Last resort: Create minimal forge script object
            console.log('Using minimal forge script approach...')
            forgeScript = {
              type: "Native",
              script: paymentKeyHash,
              hash: paymentKeyHash // Policy ID will be derived from this
            }
          }
        }
      } else {
        throw new Error('Payment Key Hashの取得に失敗しました。ウォレットアドレスの形式を確認してください。')
      }
      
      console.log('ForgeScript successfully created as Native script')
      
      // Generate clean asset name
      const cleanName = metadata.name.replace(/[^a-zA-Z0-9]/g, '').substring(0, 32)
      const timestamp = Date.now().toString().substring(-6) // Last 6 digits
      const assetName = cleanName + timestamp
      
      console.log('Asset name:', assetName)
      
      // Create metadata following CIP-25 standard
      const nftMetadata = {
        "721": {
          [forgeScript.script]: {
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
      
      // Create transaction
      const tx = new Transaction({ initiator: walletApi })
      
      if (provider) {
        // Add provider if available
        console.log('Adding provider to transaction')
      }
      
      // Add the minting operation
      console.log('Adding mint asset to transaction...')
      console.log('ForgeScript type:', forgeScript.type || 'unknown')
      
      // For Native scripts, we don't need redeemer
      // Simplified mint asset call for Native script
      tx.mintAsset(
        forgeScript,
        {
          assetName: assetName,
          assetQuantity: "1",
          metadata: nftMetadata,
          label: "721",
          recipient: changeAddress // Use original address from wallet
        }
      )
      
      // Set collateral for the transaction (required for script transactions)
      try {
        const collateralUtxos = await walletApi.getCollateral()
        if (collateralUtxos && collateralUtxos.length > 0) {
          console.log('Setting collateral UTxOs:', collateralUtxos.length)
          tx.setCollateral(collateralUtxos)
        }
      } catch (collateralError) {
        console.warn('Could not set collateral:', collateralError)
        // Continue without collateral (not strictly required for Native scripts)
      }
      
      console.log('Building transaction...')
      
      // Build transaction
      const unsignedTx = await tx.build()
      console.log('Transaction built successfully, requesting signature...')
      
      // Sign transaction
      const signedTx = await walletApi.signTx(unsignedTx, true)
      console.log('Transaction signed successfully')
      
      // Submit transaction
      console.log('Submitting transaction to blockchain...')
      const txHash = await walletApi.submitTx(signedTx)
      console.log('Transaction submitted successfully! Hash:', txHash)
      
      // Create result
      const result: MeshMintResult = {
        success: true,
        txHash,
        message: `NFTミント成功！ ${metadata.name} が作成されました。`,
        policyId: forgeScript.script,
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