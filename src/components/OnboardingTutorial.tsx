'use client'

import { useState, useEffect } from 'react'
import { 
  XMarkIcon, 
  ChevronRightIcon, 
  ChevronLeftIcon, 
  WalletIcon, 
  ArrowUpTrayIcon, 
  PencilIcon, 
  PaperAirplaneIcon, 
  CheckCircleIcon 
} from '@heroicons/react/24/outline'

interface TutorialStep {
  title: string
  description: string
  icon: React.ReactNode
  highlight?: string
}

const tutorialSteps: TutorialStep[] = [
  {
    title: 'ウォレットを接続',
    description: 'まず最初に、Cardanoウォレット（Nami、Eternl、Flintなど）を接続します。ウォレットがない場合は、無料でダウンロードできます。',
    icon: <WalletIcon className="w-8 h-8" />,
    highlight: 'wallet-connect'
  },
  {
    title: '画像をアップロード',
    description: 'NFTにしたい画像をドラッグ＆ドロップするか、クリックして選択します。JPG、PNG、GIF形式に対応しています。',
    icon: <ArrowUpTrayIcon className="w-8 h-8" />,
    highlight: 'image-upload'
  },
  {
    title: 'NFT情報を入力',
    description: 'NFTの名前と説明を入力します。特性（Traits）は任意ですが、NFTの特徴を追加できます。',
    icon: <PencilIcon className="w-8 h-8" />,
    highlight: 'nft-form'
  },
  {
    title: '手数料を確認',
    description: 'ミント前に「手数料を見積もる」ボタンで費用を確認できます。通常0.02-0.03 ADA程度です。',
    icon: <PaperAirplaneIcon className="w-8 h-8" />,
    highlight: 'fee-estimate'
  },
  {
    title: 'NFTをミント',
    description: '準備ができたら「NFTをミント」ボタンをクリック！ウォレットで承認すると、NFTが作成されます。',
    icon: <CheckCircleIcon className="w-8 h-8" />,
    highlight: 'mint-button'
  }
]

export default function OnboardingTutorial() {
  const [isOpen, setIsOpen] = useState(false)
  const [currentStep, setCurrentStep] = useState(0)
  const [hasSeenTutorial, setHasSeenTutorial] = useState(false)

  useEffect(() => {
    const seen = localStorage.getItem('hasSeenNFTTutorial')
    if (!seen) {
      setIsOpen(true)
    } else {
      setHasSeenTutorial(true)
    }
  }, [])

  const handleClose = () => {
    setIsOpen(false)
    localStorage.setItem('hasSeenNFTTutorial', 'true')
    setHasSeenTutorial(true)
  }

  const handleNext = () => {
    if (currentStep < tutorialSteps.length - 1) {
      setCurrentStep(currentStep + 1)
    } else {
      handleClose()
    }
  }

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleSkip = () => {
    handleClose()
  }

  if (!isOpen) {
    return hasSeenTutorial ? (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 bg-blue-600 text-white px-4 py-2 rounded-full shadow-lg hover:bg-blue-700 transition-colors flex items-center gap-2 z-50"
      >
        <span className="text-lg">?</span>
        <span className="text-sm">使い方ガイド</span>
      </button>
    ) : null
  }

  const currentTutorial = tutorialSteps[currentStep]

  return (
    <>
      {/* オーバーレイ */}
      <div className="fixed inset-0 bg-black bg-opacity-50 z-40" onClick={handleSkip} />
      
      {/* チュートリアルモーダル */}
      <div className="fixed inset-x-4 top-1/2 -translate-y-1/2 max-w-lg mx-auto bg-white rounded-xl shadow-2xl z-50 p-6 animate-fade-in">
        <div className="flex justify-between items-start mb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-100 rounded-lg text-blue-600">
              {currentTutorial.icon}
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">
                ステップ {currentStep + 1} / {tutorialSteps.length}
              </h3>
              <h2 className="text-xl font-bold text-gray-900 mt-1">
                {currentTutorial.title}
              </h2>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        <p className="text-gray-600 mb-6 leading-relaxed">
          {currentTutorial.description}
        </p>

        {/* プログレスバー */}
        <div className="flex gap-1 mb-6">
          {tutorialSteps.map((_, index) => (
            <div
              key={index}
              className={`flex-1 h-1 rounded-full transition-colors ${
                index <= currentStep ? 'bg-blue-600' : 'bg-gray-200'
              }`}
            />
          ))}
        </div>

        <div className="flex justify-between items-center">
          <button
            onClick={handleSkip}
            className="text-gray-500 hover:text-gray-700 text-sm transition-colors"
          >
            スキップ
          </button>
          
          <div className="flex gap-2">
            <button
              onClick={handlePrev}
              disabled={currentStep === 0}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
            >
              <ChevronLeftIcon className="w-4 h-4" />
              前へ
            </button>
            <button
              onClick={handleNext}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1"
            >
              {currentStep === tutorialSteps.length - 1 ? '始める' : '次へ'}
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  )
}