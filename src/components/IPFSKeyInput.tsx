'use client'

import { useState } from 'react'
import { EyeIcon, EyeSlashIcon, KeyIcon, ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline'
import Tooltip from './Tooltip'

interface IPFSKeyInputProps {
  value: string
  onChange: (value: string) => void
  onSave?: (value: string) => void
  error?: string
  placeholder?: string
}

export default function IPFSKeyInput({ 
  value, 
  onChange, 
  onSave, 
  error, 
  placeholder = "ipfs_YOUR_API_KEY" 
}: IPFSKeyInputProps) {
  const [showKey, setShowKey] = useState(false)
  const [rememberKey, setRememberKey] = useState(false)

  const handleSave = () => {
    if (onSave && value.trim()) {
      onSave(value.trim())
    }
  }

  const isValidKey = value.startsWith('ipfs_') && value.length > 10

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <KeyIcon className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-medium text-blue-800 mb-1">Blockfrost IPFS APIキー</h3>
            <p className="text-sm text-blue-700 mb-2">
              NFTの画像をIPFS（分散型ストレージ）に保存するために必要です
            </p>
            <a
              href="https://blockfrost.io/dashboard"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              Blockfrost.ioでAPIキーを取得
              <ArrowTopRightOnSquareIcon className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center gap-2 mb-2">
          <label className="text-sm font-medium text-gray-700">
            IPFS APIキー *
          </label>
          <Tooltip content="Blockfrost.ioで取得したIPFS APIキーを入力してください。'ipfs_'で始まる文字列です。" />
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
                : 'border-gray-300 focus:ring-blue-500'
            }`}
            placeholder={placeholder}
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
      </div>

      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={rememberKey}
            onChange={(e) => setRememberKey(e.target.checked)}
            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span className="text-sm text-gray-700">
            このセッション中はAPIキーを記憶する
          </span>
          <Tooltip content="チェックすると、ブラウザを閉じるまでAPIキーが保存されます。他の人と共有するPCでは推奨しません。" />
        </label>

        {onSave && (
          <button
            onClick={handleSave}
            disabled={!isValidKey}
            className="px-3 py-1 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            保存
          </button>
        )}
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
        <h4 className="text-sm font-medium text-yellow-800 mb-1">📝 APIキー取得手順</h4>
        <ol className="text-xs text-yellow-700 space-y-1">
          <li>1. <a href="https://blockfrost.io" target="_blank" rel="noopener noreferrer" className="underline">Blockfrost.io</a>にアカウント作成</li>
          <li>2. ダッシュボードで「Add new project」をクリック</li>
          <li>3. 「IPFS」を選択してプロジェクトを作成</li>
          <li>4. 作成されたAPIキーをコピー（ipfs_から始まる文字列）</li>
        </ol>
      </div>

      {rememberKey && value && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
          <p className="text-xs text-gray-600">
            <strong>セキュリティ注意:</strong> APIキーはセッション中のみ一時保存され、
            ブラウザを閉じると削除されます。共有PCでの使用時はご注意ください。
          </p>
        </div>
      )}
    </div>
  )
}