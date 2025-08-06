'use client'

import { useState } from 'react'
import { useWallet } from '@/hooks/useWallet'
import { useMint, MintNFTData } from '@/hooks/useMint'
import ImageUploader from './ImageUploader'
import { formatAda } from '@/lib/utils'
import { MAX_BATCH_SIZE } from '@/lib/constants'
import { toast } from 'react-hot-toast'

interface BatchNFTData extends MintNFTData {
  id: string
}

export default function BatchMinter() {
  const { wallet } = useWallet()
  const { state, mintBatchNFTs, estimateFee } = useMint()
  
  const [nfts, setNfts] = useState<BatchNFTData[]>([
    { id: '1', name: '', description: '', image: undefined as any, traits: {} }
  ])

  const addNFT = () => {
    if (nfts.length >= MAX_BATCH_SIZE) {
      toast.error(`Maximum ${MAX_BATCH_SIZE} NFTs allowed per batch`)
      return
    }
    
    const newId = (nfts.length + 1).toString()
    setNfts(prev => [...prev, { id: newId, name: '', description: '', image: undefined as any, traits: {} }])
  }

  const removeNFT = (id: string) => {
    if (nfts.length <= 1) {
      toast.error('At least one NFT is required')
      return
    }
    setNfts(prev => prev.filter(nft => nft.id !== id))
  }

  const updateNFT = (id: string, field: keyof MintNFTData, value: any) => {
    setNfts(prev => prev.map(nft => 
      nft.id === id ? { ...nft, [field]: value } : nft
    ))
  }

  const addTrait = (id: string, key: string, value: string) => {
    if (!key || !value) return
    
    setNfts(prev => prev.map(nft => 
      nft.id === id ? {
        ...nft,
        traits: { ...nft.traits, [key]: value }
      } : nft
    ))
  }

  const removeTrait = (id: string, key: string) => {
    setNfts(prev => prev.map(nft => {
      if (nft.id === id) {
        const newTraits = { ...nft.traits }
        delete newTraits[key]
        return { ...nft, traits: newTraits }
      }
      return nft
    }))
  }

  const handleEstimateFee = async () => {
    if (!wallet.api) {
      toast.error('Please connect your wallet first')
      return
    }

    const validNfts = nfts.filter(nft => nft.name && nft.description && nft.image)
    if (validNfts.length === 0) {
      toast.error('Please complete at least one NFT')
      return
    }

    try {
      await estimateFee(wallet.api, validNfts.length)
    } catch (error) {
      toast.error('Failed to estimate fee')
    }
  }

  const handleBatchMint = async () => {
    if (!wallet.api) {
      toast.error('Please connect your wallet first')
      return
    }

    const validNfts = nfts.filter(nft => nft.name && nft.description && nft.image)
    if (validNfts.length === 0) {
      toast.error('Please complete at least one NFT')
      return
    }

    try {
      const result = await mintBatchNFTs(wallet.api, validNfts)
      toast.success(`${validNfts.length} NFTs minted successfully! TX: ${result.txHash}`)
      
      setNfts([{ id: '1', name: '', description: '', image: undefined as any, traits: {} }])
    } catch (error) {
      toast.error(`Batch minting failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  const validNftCount = nfts.filter(nft => nft.name && nft.description && nft.image).length

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-gray-900">Batch Mint NFTs</h2>
        <div className="text-sm text-gray-600">
          {nfts.length} / {MAX_BATCH_SIZE} NFTs
        </div>
      </div>

      <div className="space-y-8">
        {nfts.map((nft, index) => (
          <NFTCard
            key={nft.id}
            nft={nft}
            index={index}
            onUpdate={updateNFT}
            onRemove={removeNFT}
            onAddTrait={addTrait}
            onRemoveTrait={removeTrait}
            canRemove={nfts.length > 1}
          />
        ))}

        <div className="flex justify-center">
          <button
            onClick={addNFT}
            disabled={nfts.length >= MAX_BATCH_SIZE}
            className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Add Another NFT
          </button>
        </div>

        <div className="border-t pt-6">
          <div className="flex justify-between items-center mb-4">
            <span className="text-sm font-medium text-gray-700">
              Estimated Fee ({validNftCount} NFTs):
            </span>
            <span className="font-medium">
              {state.estimatedFee ? formatAda(state.estimatedFee) : 'Not calculated'}
            </span>
          </div>
          
          <div className="flex gap-3">
            <button
              onClick={handleEstimateFee}
              disabled={!wallet.connected || state.estimating || validNftCount === 0}
              className="flex-1 bg-gray-600 text-white py-2 px-4 rounded-md hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {state.estimating ? 'Estimating...' : 'Estimate Fee'}
            </button>
            
            <button
              onClick={handleBatchMint}
              disabled={!wallet.connected || state.minting || state.uploading || validNftCount === 0}
              className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {state.minting ? 'Minting...' : state.uploading ? 'Uploading...' : `Mint ${validNftCount} NFTs`}
            </button>
          </div>
        </div>

        {state.error && (
          <div className="bg-red-50 border border-red-200 rounded-md p-3">
            <p className="text-red-600 text-sm">{state.error}</p>
          </div>
        )}

        {state.result && (
          <div className="bg-green-50 border border-green-200 rounded-md p-3">
            <p className="text-green-600 text-sm">
              Batch mint successful! Transaction: {state.result.txHash}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

interface NFTCardProps {
  nft: BatchNFTData
  index: number
  onUpdate: (id: string, field: keyof MintNFTData, value: any) => void
  onRemove: (id: string) => void
  onAddTrait: (id: string, key: string, value: string) => void
  onRemoveTrait: (id: string, key: string) => void
  canRemove: boolean
}

function NFTCard({ nft, index, onUpdate, onRemove, onAddTrait, onRemoveTrait, canRemove }: NFTCardProps) {
  const [newTrait, setNewTrait] = useState({ key: '', value: '' })

  const handleAddTrait = () => {
    if (newTrait.key && newTrait.value) {
      onAddTrait(nft.id, newTrait.key, newTrait.value)
      setNewTrait({ key: '', value: '' })
    }
  }

  return (
    <div className="border border-gray-200 rounded-lg p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold">NFT #{index + 1}</h3>
        {canRemove && (
          <button
            onClick={() => onRemove(nft.id)}
            className="text-red-600 hover:text-red-800 text-sm"
          >
            Remove
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-4">
          <ImageUploader
            onImageSelect={(file) => onUpdate(nft.id, 'image', file)}
            selectedImage={nft.image}
          />
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Name *
            </label>
            <input
              type="text"
              value={nft.name}
              onChange={(e) => onUpdate(nft.id, 'name', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter NFT name"
              maxLength={64}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description *
            </label>
            <textarea
              value={nft.description}
              onChange={(e) => onUpdate(nft.id, 'description', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter NFT description"
              rows={3}
              maxLength={500}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Traits
            </label>
            
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={newTrait.key}
                onChange={(e) => setNewTrait(prev => ({ ...prev, key: e.target.value }))}
                className="flex-1 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                placeholder="Trait name"
              />
              <input
                type="text"
                value={newTrait.value}
                onChange={(e) => setNewTrait(prev => ({ ...prev, value: e.target.value }))}
                className="flex-1 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                placeholder="Trait value"
              />
              <button
                onClick={handleAddTrait}
                disabled={!newTrait.key || !newTrait.value}
                className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
              >
                Add
              </button>
            </div>

            {nft.traits && Object.keys(nft.traits).length > 0 && (
              <div className="space-y-1">
                {Object.entries(nft.traits).map(([key, value]) => (
                  <div key={key} className="flex justify-between items-center bg-gray-50 px-2 py-1 rounded text-sm">
                    <span><strong>{key}:</strong> {value}</span>
                    <button
                      onClick={() => onRemoveTrait(nft.id, key)}
                      className="text-red-600 hover:text-red-800 text-xs"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}