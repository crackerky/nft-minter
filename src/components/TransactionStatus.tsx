'use client'

import { useState, useEffect } from 'react'
import { NETWORK } from '@/lib/constants'

interface TransactionStatusProps {
  txHash: string | null
  onClose: () => void
}

export default function TransactionStatus({ txHash, onClose }: TransactionStatusProps) {
  const [status, setStatus] = useState<'pending' | 'confirmed' | 'failed'>('pending')
  const [confirmations, setConfirmations] = useState(0)

  useEffect(() => {
    if (!txHash) return

    const checkStatus = async () => {
      try {
        const response = await fetch(`/api/transaction-status?txHash=${txHash}`)
        const data = await response.json()
        
        if (data.confirmed) {
          setStatus('confirmed')
          setConfirmations(data.confirmations || 0)
        } else if (data.failed) {
          setStatus('failed')
        }
      } catch (error) {
        console.error('Error checking transaction status:', error)
      }
    }

    const interval = setInterval(checkStatus, 10000) // Check every 10 seconds
    checkStatus() // Initial check

    return () => clearInterval(interval)
  }, [txHash])

  if (!txHash) return null

  const explorerUrl = NETWORK === 'mainnet' 
    ? `https://cardanoscan.io/transaction/${txHash}`
    : `https://preprod.cardanoscan.io/transaction/${txHash}`

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Transaction Status</h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <span className="text-sm text-gray-500">Transaction Hash:</span>
            <p className="font-mono text-sm break-all">{txHash}</p>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-500">Status:</span>
            <div className="flex items-center space-x-2">
              {status === 'pending' && (
                <>
                  <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-yellow-600 font-medium">Pending</span>
                </>
              )}
              {status === 'confirmed' && (
                <>
                  <div className="w-4 h-4 bg-green-600 rounded-full flex items-center justify-center">
                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <span className="text-green-600 font-medium">Confirmed</span>
                </>
              )}
              {status === 'failed' && (
                <>
                  <div className="w-4 h-4 bg-red-600 rounded-full flex items-center justify-center">
                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <span className="text-red-600 font-medium">Failed</span>
                </>
              )}
            </div>
          </div>

          {status === 'confirmed' && (
            <div>
              <span className="text-sm text-gray-500">Confirmations:</span>
              <span className="ml-2 font-medium">{confirmations}</span>
            </div>
          )}

          <div className="pt-4 border-t">
            <a
              href={explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-block text-center bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
            >
              View on Explorer
            </a>
          </div>

          {status === 'pending' && (
            <div className="text-sm text-gray-600 text-center">
              This transaction is being processed. It may take a few minutes to confirm.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}