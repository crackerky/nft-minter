import { useState, useCallback } from 'react'
// Koiosを使用（APIキー不要）
import { mintSingleNFT, estimateTransactionFee, NFTMetadata, MintResult } from '@/lib/cardano-koios'
// 旧バージョンも残しておく（将来的に切り替え可能）
// import { mintSingleNFT, mintBatchNFTs, estimateTransactionFee, NFTMetadata, MintResult } from '@/lib/cardano-client'
import { uploadToIPFS, pinIPFSHash } from '@/lib/blockfrost'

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
      const fee = await estimateTransactionFee(walletApi, nftCount)
      setState(prev => ({ ...prev, estimatedFee: fee, estimating: false }))
      return fee
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to estimate fee'
      setState(prev => ({ ...prev, error: errorMessage, estimating: false }))
      throw error
    }
  }, [])

  const mintNFT = useCallback(async (
    walletApi: any, 
    nftData: MintNFTData,
    ipfsApiKey: string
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

      const assetName = nftData.name.replace(/[^a-zA-Z0-9]/g, '')
      // Koios版は APIキー不要
      const result = await mintSingleNFT(walletApi, assetName, metadata)
      
      setState(prev => ({ ...prev, result, minting: false }))
      return result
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
    clearState
  }
}