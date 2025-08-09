'use client'

import { 
  CheckCircleIcon, 
  ArrowUpTrayIcon, 
  ArrowPathIcon, 
  DocumentTextIcon, 
  PaperAirplaneIcon 
} from '@heroicons/react/24/outline'

interface ProgressStep {
  id: string
  title: string
  description: string
  status: 'pending' | 'active' | 'completed' | 'error'
  icon?: React.ReactNode
}

interface ProgressIndicatorProps {
  steps: ProgressStep[]
  currentStep?: string
}

export default function ProgressIndicator({ steps, currentStep }: ProgressIndicatorProps) {
  const getStepIcon = (step: ProgressStep) => {
    if (step.status === 'completed') {
      return <CheckCircleIcon className="w-5 h-5 text-green-600" />
    }
    
    if (step.status === 'active') {
      return (
        <div className="w-5 h-5 border-2 border-blue-600 rounded-full flex items-center justify-center animate-pulse-glow">
          <ArrowPathIcon className="w-3 h-3 text-blue-600 animate-spin" />
        </div>
      )
    }

    if (step.status === 'error') {
      return (
        <div className="w-5 h-5 bg-red-600 rounded-full flex items-center justify-center">
          <span className="text-white text-xs">✕</span>
        </div>
      )
    }

    // カスタムアイコンがある場合
    if (step.icon) {
      return (
        <div className="w-5 h-5 text-gray-400">
          {step.icon}
        </div>
      )
    }

    // デフォルト（pending）
    return (
      <div className="w-5 h-5 border-2 border-gray-300 rounded-full bg-white" />
    )
  }

  const getConnectorColor = (fromStatus: string, toStatus: string) => {
    if (fromStatus === 'completed') {
      return 'bg-green-600'
    }
    if (fromStatus === 'active' || toStatus === 'active') {
      return 'bg-blue-600'
    }
    if (fromStatus === 'error') {
      return 'bg-red-600'
    }
    return 'bg-gray-300'
  }

  const getTextColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'text-green-800'
      case 'active':
        return 'text-blue-800'
      case 'error':
        return 'text-red-800'
      default:
        return 'text-gray-600'
    }
  }

  const getBackgroundColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-50 border-green-200'
      case 'active':
        return 'bg-blue-50 border-blue-200'
      case 'error':
        return 'bg-red-50 border-red-200'
      default:
        return 'bg-gray-50 border-gray-200'
    }
  }

  return (
    <div className="bg-white rounded-lg border p-4">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">処理状況</h3>
      
      <div className="space-y-4">
        {steps.map((step, index) => (
          <div key={step.id} className="relative">
            <div className={`flex items-start gap-3 p-3 rounded-lg border transition-all ${getBackgroundColor(step.status)}`}>
              <div className="flex-shrink-0 mt-0.5">
                {getStepIcon(step)}
              </div>
              
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h4 className={`font-medium ${getTextColor(step.status)}`}>
                    {step.title}
                  </h4>
                  {step.status === 'active' && (
                    <div className="flex items-center gap-1 text-sm text-blue-600">
                      <ArrowPathIcon className="w-3 h-3 animate-spin" />
                      処理中
                    </div>
                  )}
                  {step.status === 'completed' && (
                    <div className="text-sm text-green-600 font-medium">
                      完了
                    </div>
                  )}
                  {step.status === 'error' && (
                    <div className="text-sm text-red-600 font-medium">
                      エラー
                    </div>
                  )}
                </div>
                <p className={`text-sm mt-1 ${
                  step.status === 'active' ? 'text-blue-700' : 
                  step.status === 'completed' ? 'text-green-700' : 
                  step.status === 'error' ? 'text-red-700' : 
                  'text-gray-500'
                }`}>
                  {step.description}
                </p>
              </div>
            </div>

            {/* コネクター線 */}
            {index < steps.length - 1 && (
              <div 
                className={`absolute left-6 top-14 w-0.5 h-4 transition-colors ${
                  getConnectorColor(step.status, steps[index + 1]?.status)
                }`}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// NFTミント専用のプリセット
export function NFTMintProgress({ 
  uploading = false, 
  minting = false, 
  completed = false, 
  error = null 
}: {
  uploading?: boolean
  minting?: boolean
  completed?: boolean
  error?: string | null
}) {
  const steps: ProgressStep[] = [
    {
      id: 'validate',
      title: '入力内容を確認',
      description: 'NFTの情報と画像を検証しています',
      status: completed || minting || uploading ? 'completed' : 'active',
      icon: <DocumentTextIcon className="w-5 h-5" />
    },
    {
      id: 'upload',
      title: '画像をIPFSにアップロード',
      description: '分散型ストレージに画像を保存しています',
      status: error ? 'error' : 
             completed || minting ? 'completed' : 
             uploading ? 'active' : 'pending',
      icon: <ArrowUpTrayIcon className="w-5 h-5" />
    },
    {
      id: 'mint',
      title: 'NFTをミント',
      description: 'Cardanoブロックチェーンに取引を送信しています',
      status: error ? 'error' : 
             completed ? 'completed' : 
             minting ? 'active' : 'pending',
      icon: <PaperAirplaneIcon className="w-5 h-5" />
    }
  ]

  if (error) {
    // エラーが発生したステップを特定
    if (error.toLowerCase().includes('upload') || error.toLowerCase().includes('ipfs')) {
      steps[1].status = 'error'
      steps[1].description = 'IPFSへのアップロードでエラーが発生しました'
    } else if (error.toLowerCase().includes('mint') || error.toLowerCase().includes('transaction')) {
      steps[2].status = 'error'
      steps[2].description = 'NFTミント中にエラーが発生しました'
    }
  }

  return <ProgressIndicator steps={steps} />
}