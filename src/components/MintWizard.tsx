'use client'

import { useState } from 'react'
import { 
  ChevronRightIcon, 
  ChevronLeftIcon, 
  CheckIcon, 
  ArrowUpTrayIcon, 
  DocumentTextIcon, 
  TagIcon, 
  CreditCardIcon, 
  SparklesIcon, 
  CheckCircleIcon 
} from '@heroicons/react/24/outline'
import { useWallet } from '@/hooks/useWallet'
import { useMint, MintNFTData } from '@/hooks/useMint'
import ImageUploader from './ImageUploader'
import Tooltip from './Tooltip'
import ErrorMessage from './ErrorMessage'
import { NFTMintProgress } from './ProgressIndicator'
import IPFSSetupGuide from './IPFSSetupGuide'
import IPFSKeyInput from './IPFSKeyInput'
import BlockfrostKeyInput from './BlockfrostKeyInput'
import { formatAda } from '@/lib/utils'
import { toast } from 'react-hot-toast'

const WIZARD_STEPS = [
  {
    id: 'image',
    title: '画像をアップロード',
    description: 'NFTにしたい画像を選択してください',
    icon: <ArrowUpTrayIcon className="w-5 h-5" />
  },
  {
    id: 'info',
    title: 'NFT情報',
    description: '名前と説明を入力してください',
    icon: <DocumentTextIcon className="w-5 h-5" />
  },
  {
    id: 'traits',
    title: '特性（任意）',
    description: 'NFTの特徴を追加できます',
    icon: <TagIcon className="w-5 h-5" />
  },
  {
    id: 'review',
    title: '確認・ミント',
    description: '内容を確認してミントしてください',
    icon: <SparklesIcon className="w-5 h-5" />
  }
]

export default function MintWizard() {
  const { wallet } = useWallet()
  const { state, mintNFT, estimateFee } = useMint()
  const [currentStep, setCurrentStep] = useState(0)
  const [formData, setFormData] = useState<Partial<MintNFTData>>({
    name: '',
    description: '',
    traits: {}
  })
  const [manualIPFS, setManualIPFS] = useState<string>('')
  const [newTrait, setNewTrait] = useState({ key: '', value: '' })
  const [showIPFSGuide, setShowIPFSGuide] = useState(false)
  const [ipfsApiKey, setIpfsApiKey] = useState<string>('')
  // デフォルトでメインネットAPIキーを使用（環境変数から）
  const defaultApiKey = process.env.NEXT_PUBLIC_NETWORK === 'mainnet' 
    ? process.env.NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_MAINNET 
    : process.env.NEXT_PUBLIC_BLOCKFROST_PROJECT_ID_PREPROD
  const [blockfrostApiKey, setBlockfrostApiKey] = useState<string>(defaultApiKey || '')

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
      toast.error('ウォレットを接続してください')
      return
    }

    try {
      await estimateFee(wallet.api, 1)
    } catch (error) {
      toast.error('手数料の見積もりに失敗しました')
    }
  }

  const handleMint = async () => {
    if (!wallet.api) {
      toast.error('ウォレットを接続してください')
      return
    }

    if (!isStepValid(0) || !isStepValid(1)) {
      toast.error('必須項目をすべて入力してください')
      return
    }

    if (!ipfsApiKey.trim()) {
      toast.error('IPFS APIキーを入力してください')
      return
    }

    try {
      let mintData = { ...formData } as MintNFTData
      if (manualIPFS) {
        mintData.image = { 
          name: 'ipfs-image', 
          type: 'image/jpeg',
          size: 0,
          ipfsUrl: manualIPFS 
        } as any
      }
      
      const result = await mintNFT(wallet.api, mintData, ipfsApiKey, blockfrostApiKey)
      toast.success(`NFTが正常にミントされました！ TX: ${result.txHash}`)
      
      // フォームをリセット
      setFormData({
        name: '',
        description: '',
        traits: {}
      })
      setManualIPFS('')
      setCurrentStep(0)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '不明なエラー'
      
      // エラーの種類に応じたメッセージ表示
      if (errorMessage.includes('Blockfrost APIキー')) {
        toast.error('Blockfrost APIキーが必要です。下部の入力欄に有効なAPIキーを入力してください。', { duration: 8000 })
      } else if (errorMessage.includes('IPFS API key') || errorMessage.includes('authentication failed')) {
        setShowIPFSGuide(true)
        toast.error('IPFS APIキーに問題があります。設定ガイドをご確認ください。')
      } else {
        toast.error(`ミントに失敗しました: ${errorMessage}`)
      }
    }
  }

  const isStepValid = (stepIndex: number): boolean => {
    switch (stepIndex) {
      case 0: // 画像
        return !!(formData.image || manualIPFS)
      case 1: // NFT情報
        return !!(formData.name && formData.description)
      case 2: // 特性（任意）
        return true
      case 3: // 確認
        return isStepValid(0) && isStepValid(1)
      default:
        return false
    }
  }

  const canGoNext = isStepValid(currentStep)
  const canGoPrev = currentStep > 0

  const nextStep = () => {
    if (canGoNext && currentStep < WIZARD_STEPS.length - 1) {
      setCurrentStep(currentStep + 1)
    }
  }

  const prevStep = () => {
    if (canGoPrev) {
      setCurrentStep(currentStep - 1)
    }
  }

  const goToStep = (stepIndex: number) => {
    // 前のステップが有効な場合のみジャンプを許可
    for (let i = 0; i < stepIndex; i++) {
      if (!isStepValid(i)) return
    }
    setCurrentStep(stepIndex)
  }

  const renderStepContent = () => {
    switch (currentStep) {
      case 0:
        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <ArrowUpTrayIcon className="w-16 h-16 text-blue-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900">画像をアップロードしてください</h3>
              <p className="text-gray-600 mt-2">
                JPG、PNG、GIF形式がサポートされています（最大10MB）
              </p>
            </div>
            
            <ImageUploader
              onImageSelect={handleImageSelect}
              onManualIPFS={handleManualIPFS}
              selectedImage={formData.image}
              selectedIPFS={manualIPFS}
            />
            
            <div className="bg-blue-50 p-4 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>ヒント:</strong> 高品質な画像を使用すると、NFTの価値が向上します。
                推奨サイズは512x512ピクセル以上です。
              </p>
            </div>
          </div>
        )

      case 1:
        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <DocumentTextIcon className="w-16 h-16 text-blue-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900">NFTの基本情報</h3>
              <p className="text-gray-600 mt-2">
                名前と説明を入力してNFTを特別なものにしましょう
              </p>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  NFT名 *
                </label>
                <Tooltip content="NFTの名前は64文字まで入力できます。ユニークで覚えやすい名前をつけましょう。" />
              </div>
              <input
                type="text"
                value={formData.name || ''}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="例: マイアート #001"
                maxLength={64}
              />
              <div className="text-xs text-gray-500 mt-1">
                {(formData.name?.length || 0)}/64 文字
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  説明 *
                </label>
                <Tooltip content="NFTの詳細な説明を書いてください。どのような作品なのか、なぜ特別なのかを説明しましょう。" />
              </div>
              <textarea
                value={formData.description || ''}
                onChange={(e) => handleInputChange('description', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="このNFTについて詳しく説明してください..."
                rows={4}
                maxLength={500}
              />
              <div className="text-xs text-gray-500 mt-1">
                {(formData.description?.length || 0)}/500 文字
              </div>
            </div>

            <div className="bg-green-50 p-4 rounded-lg">
              <p className="text-sm text-green-800">
                <strong>ヒント:</strong> 詳細で魅力的な説明は、NFTの価値を高め、
                購入者の興味を引くことができます。
              </p>
            </div>
          </div>
        )

      case 2:
        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <TagIcon className="w-16 h-16 text-blue-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900">特性を追加（任意）</h3>
              <p className="text-gray-600 mt-2">
                NFTの特徴や属性を追加して、より詳細に説明できます
              </p>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-3">
                <label className="block text-sm font-medium text-gray-700">
                  新しい特性を追加
                </label>
                <Tooltip content="特性は「色: 青」や「レア度: エピック」のような属性です。マーケットプレイスでフィルタリングに使用されます。" />
              </div>
              
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={newTrait.key}
                  onChange={(e) => setNewTrait(prev => ({ ...prev, key: e.target.value }))}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="特性名（例: 色）"
                />
                <input
                  type="text"
                  value={newTrait.value}
                  onChange={(e) => setNewTrait(prev => ({ ...prev, value: e.target.value }))}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="値（例: 青）"
                />
                <button
                  onClick={addTrait}
                  disabled={!newTrait.key || !newTrait.value}
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  追加
                </button>
              </div>
            </div>

            {formData.traits && Object.keys(formData.traits).length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">追加された特性</h4>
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
                        削除
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-yellow-50 p-4 rounded-lg">
              <p className="text-sm text-yellow-800">
                <strong>注意:</strong> 特性は任意ですが、追加すると他のNFTとの差別化に役立ちます。
                一般的な特性には「色」「レア度」「スタイル」などがあります。
              </p>
            </div>
          </div>
        )

      case 3:
        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <SparklesIcon className="w-16 h-16 text-blue-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900">最終確認</h3>
              <p className="text-gray-600 mt-2">
                以下の内容でNFTをミントします
              </p>
            </div>

            {/* プレビュー */}
            <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
              <h4 className="font-medium text-gray-900 mb-3">NFTプレビュー</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  {formData.image ? (
                    <img 
                      src={URL.createObjectURL(formData.image)} 
                      alt="NFT Preview" 
                      className="w-full h-48 object-cover rounded-lg"
                    />
                  ) : manualIPFS ? (
                    <div className="w-full h-48 bg-gray-200 rounded-lg flex items-center justify-center">
                      <span className="text-gray-500">IPFS画像</span>
                    </div>
                  ) : null}
                </div>
                
                <div className="space-y-3">
                  <div>
                    <span className="text-sm font-medium text-gray-700">名前:</span>
                    <p className="text-gray-900">{formData.name}</p>
                  </div>
                  
                  <div>
                    <span className="text-sm font-medium text-gray-700">説明:</span>
                    <p className="text-gray-900 text-sm">{formData.description}</p>
                  </div>
                  
                  {formData.traits && Object.keys(formData.traits).length > 0 && (
                    <div>
                      <span className="text-sm font-medium text-gray-700">特性:</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {Object.entries(formData.traits).map(([key, value]) => (
                          <span key={key} className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
                            {key}: {value}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* IPFS APIキー入力 */}
            <div className="border border-gray-200 rounded-lg p-4 mb-4">
              <IPFSKeyInput
                value={ipfsApiKey}
                onChange={setIpfsApiKey}
                placeholder="ipfsYOUR_BLOCKFROST_API_KEY"
              />
            </div>

            {/* Blockfrost Cardano APIキー入力（オプション） */}
            <div className="border border-gray-200 rounded-lg p-4 mb-4">
              <BlockfrostKeyInput
                value={blockfrostApiKey}
                onChange={setBlockfrostApiKey}
                network={process.env.NEXT_PUBLIC_NETWORK === 'mainnet' ? 'mainnet' : 'preprod'}
              />
            </div>

            {/* 手数料情報 */}
            <div className="border border-gray-200 rounded-lg p-4">
              <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700">見積手数料:</span>
                  <Tooltip content="実際の手数料は、ネットワークの混雑状況により若干変動する場合があります。" />
                </div>
                <span className="font-medium">
                  {state.estimatedFee ? formatAda(state.estimatedFee) : '未計算'}
                </span>
              </div>
              
              <button
                onClick={handleEstimateFee}
                disabled={!wallet.connected || state.estimating}
                className="w-full mb-4 bg-gray-600 text-white py-2 px-4 rounded-md hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {state.estimating ? '見積中...' : '手数料を見積もる'}
              </button>
              
              <button
                onClick={handleMint}
                disabled={!wallet.connected || state.minting || state.uploading || !ipfsApiKey.trim()}
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
              >
                {state.minting ? 'ミント中...' : state.uploading ? 'アップロード中...' : 'NFTをミント'}
              </button>
            </div>

            {(state.uploading || state.minting || state.error || state.result) && (
              <NFTMintProgress
                uploading={state.uploading}
                minting={state.minting}
                completed={!!state.result}
                error={state.error}
              />
            )}

            {state.error && (
              <ErrorMessage
                error={state.error}
                type="error"
                onRetry={() => {
                  // エラーをクリアして再試行
                  handleMint()
                }}
                retrying={state.minting || state.uploading}
              />
            )}

            {state.result && (
              <div className="bg-green-50 border border-green-200 rounded-md p-4 animate-fade-in">
                <div className="flex items-start gap-3">
                  <CheckCircleIcon className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-green-800 font-medium">
                      🎉 NFTが正常にミントされました！
                    </p>
                    <p className="text-green-700 text-sm mt-1">
                      トランザクション: <code className="bg-green-100 px-1 rounded text-xs">{state.result.txHash}</code>
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => {
                          // 新しいNFTを作成
                          setFormData({ name: '', description: '', traits: {} })
                          setManualIPFS('')
                          setCurrentStep(0)
                        }}
                        className="text-sm bg-green-100 text-green-800 px-3 py-1 rounded-md hover:bg-green-200 transition-colors"
                      >
                        新しいNFTを作成
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-md">
      {/* ステップヘッダー */}
      <div className="border-b border-gray-200 px-6 py-4">
        <div className="flex justify-between items-center">
          {WIZARD_STEPS.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <div 
                className={`flex items-center justify-center w-8 h-8 rounded-full border-2 cursor-pointer transition-colors ${
                  index === currentStep
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : index < currentStep
                    ? 'bg-green-600 border-green-600 text-white'
                    : isStepValid(index)
                    ? 'border-blue-300 text-blue-600 hover:bg-blue-50'
                    : 'border-gray-300 text-gray-300'
                }`}
                onClick={() => goToStep(index)}
              >
                {index < currentStep ? (
                  <CheckIcon className="w-4 h-4" />
                ) : (
                  <span className="text-sm font-medium">{index + 1}</span>
                )}
              </div>
              
              {index < WIZARD_STEPS.length - 1 && (
                <div className={`w-12 h-0.5 mx-2 ${
                  index < currentStep ? 'bg-green-600' : 'bg-gray-300'
                }`} />
              )}
            </div>
          ))}
        </div>
        
        <div className="mt-4">
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            {WIZARD_STEPS[currentStep].icon}
            {WIZARD_STEPS[currentStep].title}
          </h2>
          <p className="text-gray-600 text-sm mt-1">
            {WIZARD_STEPS[currentStep].description}
          </p>
        </div>
      </div>

      {/* ステップコンテンツ */}
      <div className="p-6">
        {renderStepContent()}
      </div>

      {/* ナビゲーションボタン */}
      {currentStep < 3 && (
        <div className="border-t border-gray-200 px-6 py-4 flex justify-between">
          <button
            onClick={prevStep}
            disabled={!canGoPrev}
            className="flex items-center gap-1 px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeftIcon className="w-4 h-4" />
            前へ
          </button>
          
          <button
            onClick={nextStep}
            disabled={!canGoNext}
            className="flex items-center gap-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            次へ
            <ChevronRightIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      <IPFSSetupGuide 
        isVisible={showIPFSGuide}
        onClose={() => setShowIPFSGuide(false)}
      />
    </div>
  )
}