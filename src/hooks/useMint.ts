import { useState, useCallback } from 'react'
import { uploadToIPFS, pinIPFSHash } from '@/lib/blockfrost'
import { useWallet } from './useWallet'
import { useMintWithMeshTxBuilder } from './useMintWithMeshTxBuilder'

// Updated types for new API approach
export interface NFTMetadata {
  name: string
  description: string
  image: string
  traits?: { [key: string]: string | number }
  mediaType?: string
}

export interface MintResult {
  success: boolean
  txHash?: string
  message: string
  explorerUrl?: string
  nftDetails?: NFTMetadata
}

export interface MintState {
  minting: boolean
  uploading: boolean
  estimating: boolean
  result: MintResult | null
  error: string | null
  estimatedFee: number | null
  ipfsApiKey: string
}

export interface MintNFTData {
  name: string
  description: string
  image: File
  traits?: { [key: string]: string | number }
}

export function useMint() {
  const [state, setState] = useState<MintState>({
    minting: false,
    uploading: false,
    estimating: false,
    result: null,
    error: null,
    estimatedFee: null,
    ipfsApiKey: ''
  })
  
  const meshMint = useMintWithMeshTxBuilder()

  const uploadImage = useCallback(async (file: File, ipfsApiKey: string): Promise<string> => {
    // Check if file has an IPFS URL (manual input)
    if ((file as any).ipfsUrl) {
      return (file as any).ipfsUrl
    }
    
    if (!ipfsApiKey) {
      throw new Error('IPFS API key is required for image upload')
    }
    
    setState(prev => ({ ...prev, uploading: true, error: null }))
    
    try {
      const uploadResult = await uploadToIPFS(file, ipfsApiKey)
      await pinIPFSHash(uploadResult.ipfs_hash, ipfsApiKey)
      return `ipfs://${uploadResult.ipfs_hash}`
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to upload image'
      setState(prev => ({ ...prev, error: errorMessage, uploading: false }))
      throw error
    } finally {
      setState(prev => ({ ...prev, uploading: false }))
    }
  }, [])

  const estimateFee = useCallback(async (walletApi: any, nftCount: number) => {
    setState(prev => ({ ...prev, estimating: true, error: null }))
    
    try {
      // NFT mint fee estimation via API
      const changeAddress = await walletApi.getChangeAddress()
      
      // Use API route for both dev and production
      const apiUrl = process.env.NODE_ENV === 'production' 
        ? '/.netlify/functions/mint-nft'
        : '/api/mint-nft'
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          walletAddress: changeAddress,
          nftMetadata: {
            name: 'EstimateTest',
            description: 'Fee estimation',
            image: 'ipfs://test'
          }
        })
      })
      
      if (!response.ok) {
        throw new Error(`Fee estimation failed: ${response.status}`)
      }
      
      const data = await response.json()
      const estimatedFeeAda = data.transactionData?.estimatedFee?.ada || 0.7
      
      setState(prev => ({ ...prev, estimatedFee: estimatedFeeAda, estimating: false }))
      return estimatedFeeAda
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to estimate fee'
      setState(prev => ({ ...prev, error: errorMessage, estimating: false }))
      throw error
    }
  }, [])

  const mintNFT = useCallback(async (
    walletApi: any, 
    nftData: MintNFTData,
    ipfsApiKey: string,
    useMesh: boolean = false
  ): Promise<MintResult> => {
    setState(prev => ({ ...prev, minting: true, error: null, result: null }))
    
    try {
      const imageUrl = await uploadImage(nftData.image, ipfsApiKey)
      
      const metadata: NFTMetadata = {
        name: nftData.name,
        description: nftData.description,
        image: imageUrl,
        traits: nftData.traits,
        mediaType: nftData.image.type
      }
      
      // Use Mesh.js if requested
      if (useMesh) {
        console.log('Using Mesh.js for NFT minting...')
        const meshResult = await meshMint.mintNFT(walletApi, metadata)
        
        const result: MintResult = {
          success: meshResult.success,
          txHash: meshResult.txHash,
          message: meshResult.message,
          explorerUrl: meshResult.txHash ? 
            `https://cardanoscan.io/transaction/${meshResult.txHash}` : undefined,
          nftDetails: metadata
        }
        
        setState(prev => ({ ...prev, result, minting: false }))
        return result
      }

      // Step 1: Build transaction via API
      const changeAddress = await walletApi.getChangeAddress()
      
      // Use API route for both dev and production
      const apiUrl = process.env.NODE_ENV === 'production' 
        ? '/.netlify/functions/mint-nft'
        : '/api/mint-nft'
      
      const buildResponse = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          walletAddress: changeAddress,
          nftMetadata: metadata
        })
      })
      
      if (!buildResponse.ok) {
        throw new Error(`Transaction building failed: ${buildResponse.status}`)
      }
      
      const buildData = await buildResponse.json()
      
      if (!buildData.success) {
        throw new Error(buildData.error || 'Transaction building failed')
      }
      
      console.log('Transaction built successfully, processing...')
      
      // Step 2: Check if this is a placeholder transaction
      let signedTxHex = ''
      
      try {
        // Decode the base64 response
        const decodedData = atob(buildData.transactionData.cbor || '')
        const txData = JSON.parse(decodedData)
        
        if (txData.type === 'MINT_NFT_PLACEHOLDER') {
          console.log('Received transaction placeholder, wallet needs to build actual transaction')
          
          // For now, we'll create a simple alert to inform the user
          // In a real implementation, we'd use the wallet's transaction building capabilities
          alert('NFTミント機能は現在開発中です。\n\nトランザクション構築のプレースホルダーを受信しました。\n実際のミントには、ウォレットのトランザクション構築機能が必要です。')
          
          // Return a mock success for now
          const mockResult: MintResult = {
            success: true,
            txHash: 'mock_tx_' + Date.now(),
            message: 'テストトランザクション（実際のミントではありません）',
            explorerUrl: '#',
            nftDetails: metadata
          }
          
          setState(prev => ({ ...prev, result: mockResult, minting: false }))
          return mockResult
        }
      } catch (parseError) {
        console.log('Not a placeholder, attempting to sign as CBOR')
      }
      
      // If not a placeholder, try to sign as regular CBOR (this will likely fail for now)
      try {
        signedTxHex = await walletApi.signTx(buildData.transactionData.cbor || '', true)
      } catch (signError) {
        console.error('Wallet signing failed:', signError)
        throw new Error('ウォレットでの署名に失敗しました。トランザクション形式が正しくありません。')
      }
      
      // Step 3: Submit signed transaction
      const submitResponse = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          signedTransaction: signedTxHex
        })
      })
      
      if (!submitResponse.ok) {
        throw new Error(`Transaction submission failed: ${submitResponse.status}`)
      }
      
      const result = await submitResponse.json()
      
      if (!result.success) {
        throw new Error(result.error || 'Transaction submission failed')
      }
      
      const mintResult: MintResult = {
        success: true,
        txHash: result.txHash,
        message: result.message,
        explorerUrl: result.explorerUrl,
        nftDetails: metadata
      }
      
      setState(prev => ({ ...prev, result: mintResult, minting: false }))
      return mintResult
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to mint NFT'
      setState(prev => ({ ...prev, error: errorMessage, minting: false }))
      throw error
    }
  }, [uploadImage])

  const mintBatchNFTsFunc = useCallback(async (
    walletApi: any,
    nftDataArray: MintNFTData[],
    ipfsApiKey: string
  ): Promise<MintResult> => {
    setState(prev => ({ ...prev, minting: true, error: null, result: null }))
    
    try {
      const nftsWithMetadata = await Promise.all(
        nftDataArray.map(async (nftData, index) => {
          const imageUrl = await uploadImage(nftData.image, ipfsApiKey)
          
          const metadata: NFTMetadata = {
            name: nftData.name,
            description: nftData.description,
            image: imageUrl,
            traits: nftData.traits,
            mediaType: nftData.image.type
          }

          const assetName = `${nftData.name.replace(/[^a-zA-Z0-9]/g, '')}_${index + 1}`
          
          return { assetName, metadata }
        })
      )

      // Note: Batch minting not implemented in Koios version yet
      throw new Error('Batch minting not available with Koios integration')
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to mint batch NFTs'
      setState(prev => ({ ...prev, error: errorMessage, minting: false }))
      throw error
    }
  }, [uploadImage])

  const setIpfsApiKey = useCallback((apiKey: string) => {
    setState(prev => ({ ...prev, ipfsApiKey: apiKey }))
  }, [])

  const clearState = useCallback(() => {
    setState({
      minting: false,
      uploading: false,
      estimating: false,
      result: null,
      error: null,
      estimatedFee: null,
      ipfsApiKey: ''
    })
  }, [])

  return {
    state,
    mintNFT,
    mintBatchNFTs: mintBatchNFTsFunc,
    estimateFee,
    uploadImage,
    setIpfsApiKey,
    clearState,
    meshMint // Export Mesh.js mint functionality
  }
}