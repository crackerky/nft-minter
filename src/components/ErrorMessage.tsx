'use client'

import { ExclamationCircleIcon, XCircleIcon, ArrowPathIcon } from '@heroicons/react/24/outline'

interface ErrorMessageProps {
  error: string
  type?: 'error' | 'warning' | 'info'
  onRetry?: () => void
  retrying?: boolean
}

export default function ErrorMessage({ 
  error, 
  type = 'error', 
  onRetry, 
  retrying = false 
}: ErrorMessageProps) {
  const getErrorMessage = (originalError: string) => {
    // よくあるエラーを日本語で分かりやすく説明
    const errorMap: { [key: string]: { message: string, suggestion: string } } = {
      'Failed to connect': {
        message: 'ウォレットへの接続に失敗しました',
        suggestion: 'ウォレットが起動しており、ロックが解除されていることを確認してください'
      },
      'User rejected': {
        message: '操作がキャンセルされました',
        suggestion: 'ウォレットで取引を承認する必要があります'
      },
      'Insufficient funds': {
        message: '残高が不足しています',
        suggestion: 'ウォレットにミント手数料分のADAがあることを確認してください'
      },
      'Network error': {
        message: 'ネットワークエラーが発生しました',
        suggestion: 'インターネット接続を確認し、しばらく待ってから再試行してください'
      },
      'File too large': {
        message: 'ファイルサイズが大きすぎます',
        suggestion: '10MB以下の画像ファイルを選択してください'
      },
      'Unsupported file': {
        message: 'サポートされていないファイル形式です',
        suggestion: 'JPG、PNG、またはGIF形式の画像を選択してください'
      },
      'IPFS upload failed': {
        message: '画像のアップロードに失敗しました',
        suggestion: 'インターネット接続を確認し、再度お試しください'
      },
      'Transaction failed': {
        message: '取引の実行に失敗しました',
        suggestion: 'ガス料金が不足している可能性があります。残高を確認してください'
      },
      'Metadata error': {
        message: 'NFTメタデータの作成でエラーが発生しました',
        suggestion: '入力内容を確認し、特殊文字が含まれていないか確認してください'
      }
    }

    // エラーメッセージから該当するものを探す
    for (const [key, value] of Object.entries(errorMap)) {
      if (originalError.toLowerCase().includes(key.toLowerCase())) {
        return value
      }
    }

    // マッチしない場合はそのまま返す
    return {
      message: originalError,
      suggestion: '問題が続く場合は、ページを更新するか、別のブラウザでお試しください'
    }
  }

  const { message, suggestion } = getErrorMessage(error)

  const getIcon = () => {
    switch (type) {
      case 'error':
        return <XCircleIcon className="w-5 h-5 text-red-600" />
      case 'warning':
        return <ExclamationCircleIcon className="w-5 h-5 text-yellow-600" />
      case 'info':
        return <ExclamationCircleIcon className="w-5 h-5 text-blue-600" />
      default:
        return <XCircleIcon className="w-5 h-5 text-red-600" />
    }
  }

  const getBackgroundColor = () => {
    switch (type) {
      case 'error':
        return 'bg-red-50 border-red-200'
      case 'warning':
        return 'bg-yellow-50 border-yellow-200'
      case 'info':
        return 'bg-blue-50 border-blue-200'
      default:
        return 'bg-red-50 border-red-200'
    }
  }

  const getTextColor = () => {
    switch (type) {
      case 'error':
        return 'text-red-800'
      case 'warning':
        return 'text-yellow-800'
      case 'info':
        return 'text-blue-800'
      default:
        return 'text-red-800'
    }
  }

  const getSuggestionTextColor = () => {
    switch (type) {
      case 'error':
        return 'text-red-700'
      case 'warning':
        return 'text-yellow-700'
      case 'info':
        return 'text-blue-700'
      default:
        return 'text-red-700'
    }
  }

  return (
    <div className={`border rounded-lg p-4 animate-fade-in ${getBackgroundColor()}`}>
      <div className="flex items-start gap-3">
        {getIcon()}
        <div className="flex-1">
          <p className={`font-medium ${getTextColor()}`}>
            {message}
          </p>
          <p className={`text-sm mt-1 ${getSuggestionTextColor()}`}>
            {suggestion}
          </p>
          
          {onRetry && (
            <button
              onClick={onRetry}
              disabled={retrying}
              className={`mt-3 inline-flex items-center gap-2 px-3 py-1 text-sm font-medium rounded-md transition-colors ${
                type === 'error'
                  ? 'bg-red-100 text-red-700 hover:bg-red-200 disabled:opacity-50'
                  : type === 'warning'
                  ? 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200 disabled:opacity-50'
                  : 'bg-blue-100 text-blue-700 hover:bg-blue-200 disabled:opacity-50'
              }`}
            >
              {retrying ? (
                <>
                  <ArrowPathIcon className="w-4 h-4 animate-spin" />
                  再試行中...
                </>
              ) : (
                <>
                  <ArrowPathIcon className="w-4 h-4" />
                  再試行
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}