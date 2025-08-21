'use client'

import { useState } from 'react'
import { useWallet } from '@/hooks/useWallet'
import { useMint, MintNFTData } from '@/hooks/useMint'
import ImageUploader from './ImageUploader'
import { formatAda } from '@/lib/utils'
import { toast } from 'react-hot-toast'

export default function MintForm() {
  const { wallet } = useWallet()
  const { state, mintNFT, estimateFee } = useMint()
  
  const [formData, setFormData] = useState<Partial<MintNFTData>>({
    name: '',
    description: '',
    traits: {}
  })
  
  const [manualIPFS, setManualIPFS] = useState<string>('')
  const [newTrait, setNewTrait] = useState({ key: '', value: '' })
  const [useMesh, setUseMesh] = useState(true) // Default to using Mesh.js

  const handleInputChange = (field: keyof MintNFTData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleImageSelect = (file: File) => {
    setFormData(prev => ({ ...prev, image: file }))
    setManualIPFS('')
  }

  const handleManualIPFS = (url: string) => {
    setManualIPFS(url)
    setFormData(prev => ({ ...prev, image: undefined }))
  }

  const addTrait = () => {
    if (newTrait.key && newTrait.value) {
      setFormData(prev => ({
        ...prev,
        traits: {
          ...prev.traits,
          [newTrait.key]: newTrait.value
        }
      }))
      setNewTrait({ key: '', value: '' })
    }
  }

  const removeTrait = (key: string) => {
    setFormData(prev => {
      const newTraits = { ...prev.traits }
      delete newTraits[key]
      return { ...prev, traits: newTraits }
    })
  }

  const handleEstimateFee = async () => {
    if (!wallet.api) {
      toast.error('Please connect your wallet first')
      return
    }

    try {
      await estimateFee(wallet.api, 1)
    } catch (error) {
      toast.error('Failed to estimate fee')
    }
  }

  const handleMint = async () => {
    if (!wallet.api) {
      toast.error('Please connect your wallet first')
      return
    }

    if (!formData.name || !formData.description || (!formData.image && !manualIPFS)) {
      toast.error('Please fill in all required fields and provide an image or IPFS URL')
      return
    }

    try {
      let mintData = { ...formData } as MintNFTData
      if (manualIPFS) {
        // Create a dummy file object for IPFS URL
        mintData.image = { 
          name: 'ipfs-image', 
          type: 'image/jpeg',
          size: 0,
          ipfsUrl: manualIPFS 
        } as any
      }
      
      const result = await mintNFT(
        wallet.api, 
        mintData, 
        process.env.NEXT_PUBLIC_IPFS_API_KEY || 'ipfsmiJuddiQG93uUEql1V032mEoX6LHoSZG',
        useMesh // Pass the Mesh.js flag
      )
      
      if (result.success) {
        toast.success(`NFT minted successfully! TX: ${result.txHash}`)
        
        // Clear form on success
        setFormData({
          name: '',
          description: '',
          traits: {}
        })
        setManualIPFS('')
      } else {
        throw new Error(result.message || 'Minting failed')
      }
    } catch (error) {
      toast.error(`Minting failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  const isFormValid = formData.name && formData.description && (formData.image || manualIPFS)

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-xl font-bold text-gray-900 mb-6">Mint Single NFT</h2>
      
      <div className="space-y-6">
        <ImageUploader
          onImageSelect={handleImageSelect}
          onManualIPFS={handleManualIPFS}
          selectedImage={formData.image}
          selectedIPFS={manualIPFS}
        />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            NFT Name *
          </label>
          <input
            type="text"
            value={formData.name || ''}
            onChange={(e) => handleInputChange('name', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Enter NFT name"
            maxLength={64}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Description *
          </label>
          <textarea
            value={formData.description || ''}
            onChange={(e) => handleInputChange('description', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Enter NFT description"
            rows={3}
            maxLength={500}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Minting Method
          </label>
          <div className="flex gap-4 mb-4">
            <label className="flex items-center">
              <input
                type="radio"
                checked={useMesh}
                onChange={() => setUseMesh(true)}
                className="mr-2"
              />
              Mesh.js（推奨・実際のミント）
            </label>
            <label className="flex items-center">
              <input
                type="radio"
                checked={!useMesh}
                onChange={() => setUseMesh(false)}
                className="mr-2"
              />
              API版（テストのみ）
            </label>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Traits (Optional)
          </label>
          
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={newTrait.key}
              onChange={(e) => setNewTrait(prev => ({ ...prev, key: e.target.value }))}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Trait name"
            />
            <input
              type="text"
              value={newTrait.value}
              onChange={(e) => setNewTrait(prev => ({ ...prev, value: e.target.value }))}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Trait value"
            />
            <button
              onClick={addTrait}
              disabled={!newTrait.key || !newTrait.value}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Add
            </button>
          </div>

          {formData.traits && Object.keys(formData.traits).length > 0 && (
            <div className="space-y-2">
              {Object.entries(formData.traits).map(([key, value]) => (
                <div key={key} className="flex justify-between items-center bg-gray-50 px-3 py-2 rounded-md">
                  <span className="text-sm">
                    <strong>{key}:</strong> {value}
                  </span>
                  <button
                    onClick={() => removeTrait(key)}
                    className="text-red-600 hover:text-red-800 text-sm"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t pt-6">
          <div className="flex justify-between items-center mb-4">
            <span className="text-sm font-medium text-gray-700">Estimated Fee:</span>
            <span className="font-medium">
              {state.estimatedFee ? formatAda(state.estimatedFee) : 'Not calculated'}
            </span>
          </div>
          
          <div className="flex gap-3">
            <button
              onClick={handleEstimateFee}
              disabled={!wallet.connected || state.estimating}
              className="flex-1 bg-gray-600 text-white py-2 px-4 rounded-md hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {state.estimating ? 'Estimating...' : 'Estimate Fee'}
            </button>
            
            <button
              onClick={handleMint}
              disabled={!isFormValid || !wallet.connected || state.minting || state.uploading}
              className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {state.minting ? 'Minting...' : state.uploading ? 'Uploading...' : 'Mint NFT'}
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
              NFT minted successfully! Transaction: {state.result.txHash}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}