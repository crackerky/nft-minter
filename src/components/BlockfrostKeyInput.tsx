'use client'

import { useState } from 'react'
import { EyeIcon, EyeSlashIcon, KeyIcon, ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline'
import Tooltip from './Tooltip'

interface BlockfrostKeyInputProps {
  value: string
  onChange: (value: string) => void
  onSave?: () => void
  error?: string
  network?: 'mainnet' | 'preprod'
}

export default function BlockfrostKeyInput({ 
  value, 
  onChange, 
  onSave, 
  error,
  network = 'mainnet'
}: BlockfrostKeyInputProps) {
  const [showKey, setShowKey] = useState(false)

  const isValidKey = value && (
    value.startsWith('mainnet') || 
    value.startsWith('preprod') || 
    value.startsWith('preview')
  )

  return (
    <div className="space-y-4">
      <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <KeyIcon className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-medium text-orange-800 mb-1">
              Blockfrost Cardano APIキー（{network === 'mainnet' ? 'メインネット' : 'テストネット'}）
            </h3>
            <p className="text-sm text-orange-700 mb-2">
              ウォレット残高の取得とトランザクション送信に必要です
            </p>
            <div className="space-y-2">
              <a
                href="https://blockfrost.io/dashboard"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-orange-600 hover:text-orange-800 font-medium"
              >
                Blockfrost.ioでAPIキーを取得
                <ArrowTopRightOnSquareIcon className="w-3 h-3" />
              </a>
              <div className="text-xs text-orange-600 space-y-1">
                <p>• 無料プランで1プロジェクト作成可能</p>
                <p>• Cardano {network === 'mainnet' ? 'Mainnet' : 'Preview'}を選択</p>
                <p>• 月間50,000リクエストまで無料</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center gap-2 mb-2">
          <label className="text-sm font-medium text-gray-700">
            Cardano APIキー（オプション）
          </label>
          <Tooltip content="空欄の場合、一部機能が制限されますが、基本的なミント機能は使用可能です" />
        </div>
        
        <div className="relative">
          <input
            type={showKey ? 'text' : 'password'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={`w-full px-3 py-2 pr-10 border rounded-md focus:outline-none focus:ring-2 transition-colors ${
              error 
                ? 'border-red-300 focus:ring-red-500' 
                : isValidKey
                ? 'border-green-300 focus:ring-green-500'
                : 'border-gray-300 focus:ring-orange-500'
            }`}
            placeholder={network === 'mainnet' ? 'mainnetYOUR_API_KEY' : 'previewYOUR_API_KEY'}
          />
          <button
            type="button"
            onClick={() => setShowKey(!showKey)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            {showKey ? (
              <EyeSlashIcon className="w-4 h-4" />
            ) : (
              <EyeIcon className="w-4 h-4" />
            )}
          </button>
        </div>

        {error && (
          <p className="text-red-600 text-xs mt-1">{error}</p>
        )}

        {isValidKey && (
          <p className="text-green-600 text-xs mt-1 flex items-center gap-1">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            有効なAPIキー形式です
          </p>
        )}

        {!value && (
          <p className="text-yellow-600 text-xs mt-1">
            ⚠️ APIキーなしでも基本機能は使用可能ですが、残高表示に制限があります
          </p>
        )}
      </div>

      {onSave && (
        <button
          onClick={onSave}
          className="w-full px-3 py-2 text-sm bg-orange-600 text-white rounded-md hover:bg-orange-700 transition-colors"
        >
          設定を保存
        </button>
      )}

      <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
        <h4 className="text-sm font-medium text-gray-800 mb-2">💡 APIキーがない場合</h4>
        <div className="text-xs text-gray-600 space-y-1">
          <p>• ウォレットAPIから直接残高を取得します</p>
          <p>• 基本的なNFTミント機能は動作します</p>
          <p>• 一部の高度な機能が制限される場合があります</p>
        </div>
      </div>
    </div>
  )
}