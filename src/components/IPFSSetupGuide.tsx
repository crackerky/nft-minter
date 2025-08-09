'use client'

import { useState } from 'react'
import { ExclamationCircleIcon, ArrowTopRightOnSquareIcon, XMarkIcon, DocumentTextIcon } from '@heroicons/react/24/outline'

interface IPFSSetupGuideProps {
  isVisible: boolean
  onClose: () => void
}

export default function IPFSSetupGuide({ isVisible, onClose }: IPFSSetupGuideProps) {
  if (!isVisible) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 animate-fade-in">
      <div className="bg-white rounded-lg p-6 max-w-2xl mx-4 animate-slide-in-up max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start mb-4">
          <div className="flex items-center gap-2">
            <ExclamationCircleIcon className="w-6 h-6 text-orange-600" />
            <h2 className="text-xl font-bold text-gray-900">IPFS設定が必要です</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 p-1"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <p className="text-orange-800 text-sm">
              NFTの画像をIPFS（分散型ストレージ）に保存するために、Blockfrost IPFS APIキーが必要です。
            </p>
          </div>

          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <DocumentTextIcon className="w-5 h-5" />
              設定手順
            </h3>

            <div className="space-y-3">
              <div className="border-l-4 border-blue-500 pl-4">
                <h4 className="font-medium text-gray-900">1. Blockfrostアカウントを作成</h4>
                <p className="text-sm text-gray-600 mt-1">
                  <a 
                    href="https://blockfrost.io" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-800 inline-flex items-center gap-1"
                  >
                    https://blockfrost.io
                    <ArrowTopRightOnSquareIcon className="w-3 h-3" />
                  </a>
                  にアクセスして無料アカウントを作成してください
                </p>
              </div>

              <div className="border-l-4 border-blue-500 pl-4">
                <h4 className="font-medium text-gray-900">2. IPFS APIキーを取得</h4>
                <p className="text-sm text-gray-600 mt-1">
                  ダッシュボードで「Add new project」→「IPFS」を選択してIPFS APIキーを取得
                </p>
              </div>

              <div className="border-l-4 border-blue-500 pl-4">
                <h4 className="font-medium text-gray-900">3. 環境変数を設定</h4>
                <div className="mt-2">
                  <p className="text-sm text-gray-600 mb-2">
                    プロジェクトルートに<code className="bg-gray-100 px-1 rounded">.env.local</code>ファイルを作成し、以下を追加：
                  </p>
                  <div className="bg-gray-100 p-3 rounded-md text-sm font-mono">
                    <div className="text-gray-600"># IPFS設定</div>
                    <div>BLOCKFROST_IPFS_PROJECT_ID=ipfs_YOUR_API_KEY</div>
                  </div>
                </div>
              </div>

              <div className="border-l-4 border-blue-500 pl-4">
                <h4 className="font-medium text-gray-900">4. アプリケーションを再起動</h4>
                <p className="text-sm text-gray-600 mt-1">
                  環境変数を反映させるために、開発サーバーを再起動してください
                </p>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="font-medium text-blue-800 mb-2">💡 ヒント</h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Blockfrost IPFSは月間5GBまで無料で利用可能</li>
              <li>• APIキーは「ipfs_」から始まる文字列です</li>
              <li>• 設定後はブラウザをリフレッシュしてください</li>
            </ul>
          </div>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <h4 className="font-medium text-yellow-800 mb-2">⚠️ セキュリティ注意</h4>
            <p className="text-sm text-yellow-700">
              APIキーは秘匿情報です。GitHubにコミットしたり、他人と共有しないでください。
              <code className="bg-yellow-100 px-1 rounded">.env.local</code>ファイルは
              <code className="bg-yellow-100 px-1 rounded">.gitignore</code>に含まれているため、
              Gitにコミットされません。
            </p>
          </div>

          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              設定完了後に閉じる
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}