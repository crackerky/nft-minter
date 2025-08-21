'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { Toaster } from 'react-hot-toast'
import { NETWORK } from '@/lib/constants'
import ErrorBoundary from '@/components/ErrorBoundary'

// Dynamic imports with no SSR to avoid WASM issues during build
const WalletConnect = dynamic(() => import('@/components/WalletConnect'), { 
  ssr: false,
  loading: () => <div className="animate-pulse bg-gray-200 h-32 rounded-lg"></div>
})
const MintForm = dynamic(() => import('@/components/MintForm'), { 
  ssr: false,
  loading: () => <div className="animate-pulse bg-gray-200 h-64 rounded-lg"></div>
})
const MintWizard = dynamic(() => import('@/components/MintWizard'), { 
  ssr: false,
  loading: () => <div className="animate-pulse bg-gray-200 h-64 rounded-lg"></div>
})
const BatchMinter = dynamic(() => import('@/components/BatchMinter'), { 
  ssr: false,
  loading: () => <div className="animate-pulse bg-gray-200 h-64 rounded-lg"></div>
})
const TransactionStatus = dynamic(() => import('@/components/TransactionStatus'), { ssr: false })
const OnboardingTutorial = dynamic(() => import('@/components/OnboardingTutorial'), { ssr: false })
const DebugMintTest = dynamic(() => import('@/components/DebugMintTest').then(mod => ({ default: mod.DebugMintTest })), { 
  ssr: false,
  loading: () => <div className="animate-pulse bg-gray-200 h-64 rounded-lg"></div>
})

export default function Home() {
  const [activeTab, setActiveTab] = useState<'wizard' | 'single' | 'batch' | 'debug'>('wizard')
  const [txHash, setTxHash] = useState<string | null>(null)

  return (
    <div className="min-h-screen bg-gray-50">
      <Toaster position="top-right" />
      <ErrorBoundary>
        <OnboardingTutorial />
      </ErrorBoundary>
      
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Cardano NFT Minter</h1>
              <p className="text-sm text-gray-600 mt-1">
                Low-cost NFT minting on {NETWORK === 'mainnet' ? 'Mainnet' : 'Preprod Testnet'}
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                {NETWORK === 'mainnet' ? 'Mainnet' : 'Testnet'}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1">
            <ErrorBoundary>
              <WalletConnect />
            </ErrorBoundary>
            
            <div className="mt-6 bg-white rounded-lg shadow-md p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Minting Benefits</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-center">
                  <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                  Ultra-low fees (0.02-0.03 ADA per NFT)
                </li>
                <li className="flex items-center">
                  <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                  Batch minting up to 25 NFTs
                </li>
                <li className="flex items-center">
                  <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                  IPFS storage included
                </li>
                <li className="flex items-center">
                  <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                  CIP-25 compliant metadata
                </li>
                <li className="flex items-center">
                  <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                  Native Script (no smart contracts)
                </li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-md">
              <div className="border-b border-gray-200">
                <nav className="flex">
                  <button
                    onClick={() => setActiveTab('wizard')}
                    className={`py-4 px-6 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === 'wizard'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    簡単ガイド
                  </button>
                  <button
                    onClick={() => setActiveTab('single')}
                    className={`py-4 px-6 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === 'single'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    単発ミント
                  </button>
                  <button
                    onClick={() => setActiveTab('batch')}
                    className={`py-4 px-6 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === 'batch'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    一括ミント
                  </button>
                  <button
                    onClick={() => setActiveTab('debug')}
                    className={`py-4 px-6 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === 'debug'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    デバッグ
                  </button>
                </nav>
              </div>

              <div className="p-6">
                <ErrorBoundary>
                  {activeTab === 'wizard' ? (
                    <MintWizard />
                  ) : activeTab === 'single' ? (
                    <MintForm />
                  ) : activeTab === 'batch' ? (
                    <BatchMinter />
                  ) : (
                    <DebugMintTest />
                  )}
                </ErrorBoundary>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex justify-between items-center">
            <p className="text-sm text-gray-500">
              Built with Lucid Evolution, Koios API, and Next.js
            </p>
            <div className="flex space-x-4 text-sm text-gray-500">
              <a 
                href="https://docs.cardano.org/" 
                target="_blank" 
                rel="noopener noreferrer"
                className="hover:text-gray-700"
              >
                Cardano Docs
              </a>
              <a 
                href="https://koios.rest/" 
                target="_blank" 
                rel="noopener noreferrer"
                className="hover:text-gray-700"
              >
                Koios API
              </a>
            </div>
          </div>
        </div>
      </footer>

      {txHash && (
        <ErrorBoundary>
          <TransactionStatus 
            txHash={txHash} 
            onClose={() => setTxHash(null)} 
          />
        </ErrorBoundary>
      )}
    </div>
  )
}
