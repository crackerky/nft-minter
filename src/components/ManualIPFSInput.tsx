'use client'

import { useState } from 'react'
import { isValidIPFSHash } from '@/lib/utils'

interface ManualIPFSInputProps {
  onIPFSUrlSubmit: (url: string) => void
  className?: string
}

export default function ManualIPFSInput({ onIPFSUrlSubmit, className = '' }: ManualIPFSInputProps) {
  const [ipfsInput, setIpfsInput] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = () => {
    if (!ipfsInput.trim()) {
      setError('IPFS URL or hash is required')
      return
    }

    let ipfsUrl = ipfsInput.trim()

    // Check if it's just a hash (without ipfs:// prefix)
    if (isValidIPFSHash(ipfsUrl)) {
      ipfsUrl = `ipfs://${ipfsUrl}`
    }

    // Check if it's a valid IPFS URL
    if (!ipfsUrl.startsWith('ipfs://')) {
      setError('Please enter a valid IPFS URL (ipfs://) or hash')
      return
    }

    setError('')
    onIPFSUrlSubmit(ipfsUrl)
  }

  return (
    <div className={className}>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        IPFS URL or Hash (Manual Input)
      </label>
      
      <div className="space-y-2">
        <div className="flex gap-2">
          <input
            type="text"
            value={ipfsInput}
            onChange={(e) => setIpfsInput(e.target.value)}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="ipfs://QmHash... or QmHash..."
          />
          <button
            onClick={handleSubmit}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            Use IPFS URL
          </button>
        </div>

        {error && (
          <p className="text-red-600 text-sm">{error}</p>
        )}

        <div className="text-xs text-gray-500">
          <p>You can use:</p>
          <ul className="list-disc list-inside ml-2">
            <li>Full IPFS URL: ipfs://QmYourHashHere</li>
            <li>Just the hash: QmYourHashHere</li>
          </ul>
        </div>
      </div>
    </div>
  )
}