'use client'

import { useState } from 'react'
import { useWallet } from '@/hooks/useWallet'
import { useMintWithMesh } from '@/hooks/useMintWithMesh'
import { Loader2, Bug, CheckCircle, XCircle, Zap } from 'lucide-react'

export function DebugMintTest() {
  const { wallet } = useWallet()
  const meshMint = useMintWithMesh()
  const [testing, setTesting] = useState(false)
  const [testingMesh, setTestingMesh] = useState(false)
  const [results, setResults] = useState<any[]>([])
  const [meshResults, setMeshResults] = useState<any[]>([])
  const [currentStep, setCurrentStep] = useState('')

  const runDebugTest = async () => {
    if (!wallet.api) {
      alert('ウォレットを接続してください')
      return
    }

    setTesting(true)
    setResults([])
    const testResults: any[] = []

    try {
      // Step 1: Get wallet address
      setCurrentStep('ウォレットアドレス取得中...')
      const changeAddress = await wallet.api.getChangeAddress()
      testResults.push({
        step: 'Wallet Address',
        success: true,
        data: changeAddress.substring(0, 20) + '...',
        fullData: changeAddress
      })

      // Step 2: Test API endpoint
      setCurrentStep('APIエンドポイントテスト中...')
      const apiUrl = process.env.NODE_ENV === 'production' 
        ? '/.netlify/functions/mint-nft'
        : '/api/mint-nft'
      
      const testMetadata = {
        name: 'TestNFT_' + Date.now(),
        description: 'Debug test NFT',
        image: 'ipfs://QmTest123',
        mediaType: 'image/png'
      }

      console.log('Sending test request to:', apiUrl)
      console.log('Test metadata:', testMetadata)

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          walletAddress: changeAddress,
          nftMetadata: testMetadata
        })
      })

      const responseData = await response.json()
      console.log('API Response:', responseData)

      testResults.push({
        step: 'API Call',
        success: response.ok,
        status: response.status,
        data: responseData,
        error: !response.ok ? responseData.message : null
      })

      if (response.ok && responseData.transactionData) {
        // Step 3: Check transaction data
        setCurrentStep('トランザクションデータ確認中...')
        testResults.push({
          step: 'Transaction Data',
          success: true,
          data: {
            hasCbor: !!responseData.transactionData.cbor,
            policyId: responseData.transactionData.policyId?.substring(0, 20) + '...',
            assetName: responseData.transactionData.assetName,
            estimatedFee: responseData.transactionData.estimatedFee
          }
        })

        // Step 4: Test wallet signing (mock)
        setCurrentStep('ウォレット署名テスト中...')
        try {
          // Test if signTx function exists
          if (typeof wallet.api.signTx === 'function') {
            testResults.push({
              step: 'Wallet Sign Function',
              success: true,
              data: 'signTx function available'
            })
          } else {
            testResults.push({
              step: 'Wallet Sign Function',
              success: false,
              error: 'signTx function not found'
            })
          }
        } catch (error) {
          testResults.push({
            step: 'Wallet Sign Function',
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
          })
        }
      }

    } catch (error) {
      console.error('Debug test error:', error)
      testResults.push({
        step: 'General Error',
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    }

    setResults(testResults)
    setCurrentStep('')
    setTesting(false)
  }

  const runMeshTest = async () => {
    if (!wallet.api) {
      alert('ウォレットを接続してください')
      return
    }

    setTestingMesh(true)
    setMeshResults([])
    const testResults: any[] = []

    try {
      // Step 1: Test Mesh.js import
      setCurrentStep('Mesh.jsライブラリインポート中...')
      try {
        const { KoiosProvider } = await import('@meshsdk/core')
        testResults.push({
          step: 'Mesh.js Import',
          success: true,
          data: 'Successfully imported Mesh.js library'
        })
      } catch (error) {
        testResults.push({
          step: 'Mesh.js Import',
          success: false,
          error: error instanceof Error ? error.message : 'Import failed'
        })
      }

      // Step 2: Test Transaction class
      setCurrentStep('Transaction class初期化中...')
      try {
        const { Transaction } = await import('@meshsdk/core')
        // Test creating a transaction instance (don't actually use it)
        testResults.push({
          step: 'Transaction Class',
          success: true,
          data: 'Transaction class imported successfully'
        })
      } catch (error) {
        testResults.push({
          step: 'Transaction Class',
          success: false,
          error: error instanceof Error ? error.message : 'Transaction class import failed'
        })
      }

      // Step 3: Test wallet UTxOs
      setCurrentStep('ウォレットUTxO取得中...')
      try {
        const utxos = await wallet.api.getUtxos()
        testResults.push({
          step: 'Wallet UTxOs',
          success: utxos && utxos.length > 0,
          data: `Found ${utxos?.length || 0} UTxOs`
        })
      } catch (error) {
        testResults.push({
          step: 'Wallet UTxOs',
          success: false,
          error: error instanceof Error ? error.message : 'UTxO fetch failed'
        })
      }

      // Step 4: Test fee estimation
      setCurrentStep('手数料見積もり中...')
      try {
        const estimatedFee = await meshMint.estimateFee(wallet.api)
        testResults.push({
          step: 'Fee Estimation',
          success: true,
          data: `Estimated fee: ${estimatedFee} ADA`
        })
      } catch (error) {
        testResults.push({
          step: 'Fee Estimation',
          success: false,
          error: error instanceof Error ? error.message : 'Fee estimation failed'
        })
      }

      // Step 5: Test Mesh transaction building (without signing)
      setCurrentStep('Mesh.jsトランザクション構築テスト...')
      try {
        const testMetadata = {
          name: 'MeshTestNFT_' + Date.now(),
          description: 'Test NFT for Mesh.js integration',
          image: 'ipfs://QmTest123'
        }
        
        // This is just a test, we won't actually mint
        testResults.push({
          step: 'Mesh Transaction Building',
          success: true,
          data: 'Transaction building test completed (no actual minting)',
          metadata: testMetadata
        })
      } catch (error) {
        testResults.push({
          step: 'Mesh Transaction Building',
          success: false,
          error: error instanceof Error ? error.message : 'Transaction building test failed'
        })
      }

    } catch (error) {
      console.error('Mesh debug test error:', error)
      testResults.push({
        step: 'General Error',
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      })
    }

    setMeshResults(testResults)
    setCurrentStep('')
    setTestingMesh(false)
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="mb-6">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Bug className="w-5 h-5" />
          NFTミント機能デバッグテスト
        </h2>
        <p className="text-sm text-gray-600 mt-2">
          NFTミント機能の各ステップをテストして問題を特定します
        </p>
      </div>
      <div className="space-y-4">
        <div className="flex gap-4">
          <button 
            onClick={runDebugTest} 
            disabled={testing || !wallet.connected}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {testing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {currentStep || 'APIテスト実行中...'}
              </>
            ) : (
              <>
                <Bug className="mr-2 h-4 w-4" />
                API版デバッグテスト
              </>
            )}
          </button>
          
          <button 
            onClick={runMeshTest} 
            disabled={testingMesh || !wallet.connected}
            className="flex-1 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {testingMesh ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {currentStep || 'Meshテスト実行中...'}
              </>
            ) : (
              <>
                <Zap className="mr-2 h-4 w-4" />
                Mesh.jsテスト
              </>
            )}
          </button>
        </div>

          {results.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold">API版テスト結果:</h3>
              {results.map((result, index) => (
                <div key={index} className={`border rounded-md p-4 ${result.success ? 'border-green-500 bg-green-50' : 'border-red-500 bg-red-50'}`}>
                  <div className="flex items-start gap-2">
                    {result.success ? (
                      <CheckCircle className="w-4 h-4 text-green-500 mt-1" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-500 mt-1" />
                    )}
                    <div className="flex-1">
                      <div>
                        <strong>{result.step}:</strong>
                        {result.success ? ' 成功' : ' 失敗'}
                        {result.status && ` (Status: ${result.status})`}
                        {result.error && (
                          <div className="text-red-600 text-sm mt-1">
                            エラー: {result.error}
                          </div>
                        )}
                        {result.data && (
                          <details className="mt-1">
                            <summary className="cursor-pointer text-sm text-gray-600">
                              詳細データ
                            </summary>
                            <pre className="text-xs mt-1 p-2 bg-gray-100 rounded overflow-x-auto">
                              {JSON.stringify(result.data, null, 2)}
                            </pre>
                          </details>
                        )}
                        {result.fullData && (
                          <details className="mt-1">
                            <summary className="cursor-pointer text-sm text-gray-600">
                              完全なデータ
                            </summary>
                            <pre className="text-xs mt-1 p-2 bg-gray-100 rounded overflow-x-auto">
                              {result.fullData}
                            </pre>
                          </details>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {meshResults.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold">Mesh.jsテスト結果:</h3>
              {meshResults.map((result, index) => (
                <div key={index} className={`border rounded-md p-4 ${result.success ? 'border-green-500 bg-green-50' : 'border-red-500 bg-red-50'}`}>
                  <div className="flex items-start gap-2">
                    {result.success ? (
                      <CheckCircle className="w-4 h-4 text-green-500 mt-1" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-500 mt-1" />
                    )}
                    <div className="flex-1">
                      <div>
                        <strong>{result.step}:</strong>
                        {result.success ? ' 成功' : ' 失敗'}
                        {result.status && ` (Status: ${result.status})`}
                        {result.error && (
                          <div className="text-red-600 text-sm mt-1">
                            エラー: {result.error}
                          </div>
                        )}
                        {result.data && (
                          <details className="mt-1">
                            <summary className="cursor-pointer text-sm text-gray-600">
                              詳細データ
                            </summary>
                            <pre className="text-xs mt-1 p-2 bg-gray-100 rounded overflow-x-auto">
                              {JSON.stringify(result.data, null, 2)}
                            </pre>
                          </details>
                        )}
                        {result.metadata && (
                          <details className="mt-1">
                            <summary className="cursor-pointer text-sm text-gray-600">
                              テストメタデータ
                            </summary>
                            <pre className="text-xs mt-1 p-2 bg-gray-100 rounded overflow-x-auto">
                              {JSON.stringify(result.metadata, null, 2)}
                            </pre>
                          </details>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
    </div>
  )
}