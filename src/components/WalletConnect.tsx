'use client'

import { useState } from 'react'
import { useWallet } from '@/hooks/useWallet'
import { truncateAddress } from '@/lib/utils'
import { toast } from 'react-hot-toast'
import Tooltip from './Tooltip'
import { 
  WalletIcon, 
  ArrowPathIcon, 
  ClipboardIcon, 
  ArrowTopRightOnSquareIcon, 
  ExclamationCircleIcon, 
  CheckCircleIcon, 
  ChevronRightIcon 
} from '@heroicons/react/24/outline'

export default function WalletConnect() {
  const { 
    wallet, 
    availableWallets, 
    connectWallet, 
    connectManualWallet,
    checkCustomWallet,
    disconnectWallet, 
    refreshBalance 
  } = useWallet()
  const [showWalletModal, setShowWalletModal] = useState(false)
  const [showManualConnect, setShowManualConnect] = useState(false)
  const [customWalletName, setCustomWalletName] = useState('')
  const [customWalletStatus, setCustomWalletStatus] = useState<{exists: boolean, enabled?: boolean, error?: string} | null>(null)
  const [checkingCustomWallet, setCheckingCustomWallet] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleConnect = async (walletName: string) => {
    try {
      await connectWallet(walletName)
      setShowWalletModal(false)
      toast.success(`${walletName}ウォレットに接続しました`)
    } catch (error) {
      toast.error(`接続に失敗しました: ${error instanceof Error ? error.message : '不明なエラー'}`)
    }
  }

  const handleDisconnect = () => {
    disconnectWallet()
    toast.success('ウォレットを切断しました')
  }

  const handleManualConnect = async () => {
    try {
      await connectManualWallet(customWalletName)
      setShowWalletModal(false)
      setShowManualConnect(false)
      setCustomWalletName('')
      setCustomWalletStatus(null)
      toast.success(`カスタムウォレット「${customWalletName}」に接続しました`)
    } catch (error) {
      toast.error(`手動接続に失敗: ${error instanceof Error ? error.message : '不明なエラー'}`)
    }
  }

  const handleCheckCustomWallet = async () => {
    if (!customWalletName.trim()) {
      setCustomWalletStatus({ exists: false, error: 'ウォレット名を入力してください' })
      return
    }

    setCheckingCustomWallet(true)
    try {
      const status = await checkCustomWallet(customWalletName)
      setCustomWalletStatus(status)
    } catch (error) {
      setCustomWalletStatus({ 
        exists: false, 
        error: error instanceof Error ? error.message : 'チェック中にエラーが発生しました' 
      })
    }
    setCheckingCustomWallet(false)
  }

  const copyAddress = async () => {
    if (wallet.address) {
      try {
        await navigator.clipboard.writeText(wallet.address)
        setCopied(true)
        toast.success('アドレスをコピーしました')
        setTimeout(() => setCopied(false), 2000)
      } catch (error) {
        toast.error('コピーに失敗しました')
      }
    }
  }

  const formatWalletName = (name: string) => {
    return name.charAt(0).toUpperCase() + name.slice(1)
  }

  if (wallet.connected) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6 animate-fade-in">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            <CheckCircleIcon className="w-5 h-5 text-green-600" />
            <h3 className="text-lg font-semibold text-gray-900">ウォレット接続済み</h3>
          </div>
          <button
            onClick={handleDisconnect}
            className="text-red-600 hover:text-red-800 text-sm font-medium transition-colors"
          >
            切断
          </button>
        </div>
        
        <div className="space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm text-gray-500">ウォレット:</span>
              <Tooltip content="現在接続されているCardanoウォレットです">
                <WalletIcon className="w-4 h-4 text-gray-400" />
              </Tooltip>
            </div>
            <p className="font-medium">{formatWalletName(wallet.walletName!)}</p>
          </div>
          
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-sm text-gray-500">アドレス:</span>
              <Tooltip content="あなたのCardanoウォレットアドレスです。NFTはこのアドレスに送られます">
                <ExclamationCircleIcon className="w-4 h-4 text-gray-400" />
              </Tooltip>
            </div>
            <div className="flex items-center gap-2">
              <p className="font-mono text-sm bg-gray-50 px-2 py-1 rounded">
                {truncateAddress(wallet.address!)}
              </p>
              <button
                onClick={copyAddress}
                className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
                title="アドレスをコピー"
              >
                {copied ? <CheckCircleIcon className="w-4 h-4 text-green-600" /> : <ClipboardIcon className="w-4 h-4" />}
              </button>
            </div>
          </div>
          
          <div>
            <div className="flex justify-between items-center mb-1">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">残高:</span>
                <Tooltip content="ウォレット内のADA残高です。NFTミントには少額のADAが必要です">
                  <ExclamationCircleIcon className="w-4 h-4 text-gray-400" />
                </Tooltip>
              </div>
              <button
                onClick={refreshBalance}
                className="p-1 text-blue-600 hover:text-blue-800 transition-colors"
                title="残高を更新"
              >
                <ArrowPathIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <p className={`font-medium text-lg ${
                wallet.balance?.includes('読み込み') || wallet.balance?.includes('連携') 
                  ? 'text-blue-600' 
                  : wallet.balance?.includes('エラー') || wallet.balance?.includes('失敗')
                  ? 'text-red-600'
                  : 'text-green-600'
              }`}>
                {wallet.balance} ADA
              </p>
              {(wallet.balance === '読み込み中...' || wallet.balance === '連携中...') && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
              )}
            </div>
          </div>

          {/* 残高に基づく状態メッセージ */}
          {wallet.balance?.includes('エラー') || wallet.balance?.includes('失敗') ? (
            <div className="bg-red-50 border border-red-200 rounded-md p-3 flex items-start gap-2">
              <ExclamationCircleIcon className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-red-800 text-sm font-medium">残高取得エラー</p>
                <p className="text-red-700 text-xs mt-1">
                  残高の取得に失敗しました。更新ボタンをクリックして再試行してください
                </p>
              </div>
            </div>
          ) : wallet.balance?.includes('読み込み') || wallet.balance?.includes('連携') ? (
            <div className="bg-blue-50 border border-blue-200 rounded-md p-3 flex items-start gap-2">
              <ExclamationCircleIcon className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-blue-800 text-sm font-medium">残高を取得中</p>
                <p className="text-blue-700 text-xs mt-1">
                  ウォレットとの通信中です。しばらくお待ちください
                </p>
              </div>
            </div>
          ) : wallet.balance && !isNaN(parseFloat(wallet.balance)) && parseFloat(wallet.balance) < 2 ? (
            <div className="bg-red-50 border border-red-200 rounded-md p-3 flex items-start gap-2">
              <ExclamationCircleIcon className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-red-800 text-sm font-medium">残高不足</p>
                <p className="text-red-700 text-xs mt-1">
                  NFTをミントするには最低2 ADA以上の残高が必要です
                </p>
              </div>
            </div>
          ) : wallet.balance && !isNaN(parseFloat(wallet.balance)) && parseFloat(wallet.balance) < 5 ? (
            <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3 flex items-start gap-2">
              <ExclamationCircleIcon className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-yellow-800 text-sm font-medium">残高が少なくなっています</p>
                <p className="text-yellow-700 text-xs mt-1">
                  NFTをミントするには5 ADA程度の残高が推奨されます
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="bg-white rounded-lg shadow-md p-6 animate-fade-in">
        <div className="flex items-center gap-2 mb-4">
          <WalletIcon className="w-5 h-5 text-gray-600" />
          <h3 className="text-lg font-semibold text-gray-900">ウォレットを接続</h3>
          <Tooltip content="CardanoウォレットはNFTを保管し、取引を承認するために必要です">
            <ExclamationCircleIcon className="w-4 h-4 text-gray-400" />
          </Tooltip>
        </div>
        
        <div className="mb-4">
          <p className="text-gray-600 text-sm mb-2">
            NFTをミントするには、まずCardanoウォレットを接続してください
          </p>
          <div className="bg-blue-50 p-3 rounded-lg">
            <p className="text-blue-800 text-xs font-medium mb-1">対応ウォレット:</p>
            <ul className="text-blue-700 text-xs space-y-1">
              <li>• Lace - IOG公式の次世代ウォレット（推奨）</li>
              <li>• Nami - 使いやすい軽量ウォレット</li>
              <li>• Eternl - 高機能なマルチ通貨ウォレット</li>
              <li>• Yoroi - Emurgo公式ウォレット</li>
              <li>• その他 - Begin、NuFi、Flintなど</li>
            </ul>
          </div>
        </div>
        
        <button
          onClick={() => setShowWalletModal(true)}
          disabled={wallet.connecting || availableWallets.length === 0}
          className="w-full bg-blue-600 text-white py-3 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium btn-primary"
        >
          {wallet.connecting ? (
            <div className="flex items-center justify-center gap-2">
              <ArrowPathIcon className="w-4 h-4 animate-spin" />
              接続中...
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2">
              <WalletIcon className="w-4 h-4" />
              ウォレットを接続
            </div>
          )}
        </button>
        
        {availableWallets.length === 0 && (
          <div className="bg-red-50 border border-red-200 rounded-md p-3 mt-3 flex items-start gap-2">
            <ExclamationCircleIcon className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-red-800 text-sm font-medium">対応ウォレットが見つかりません</p>
              <p className="text-red-700 text-xs mt-1">
                Nami、Eternl、Yoroi、またはFlintウォレットをインストールしてください
              </p>
              <div className="mt-2 space-y-1">
                <a
                  href="https://namiwallet.io/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800"
                >
                  Namiをダウンロード
                  <ArrowTopRightOnSquareIcon className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        )}
      </div>

      {showWalletModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4 animate-slide-in-up">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2">
                <WalletIcon className="w-5 h-5 text-gray-600" />
                <h3 className="text-lg font-semibold">ウォレットを選択</h3>
              </div>
              <button
                onClick={() => setShowWalletModal(false)}
                className="text-gray-500 hover:text-gray-700 p-1"
              >
                ✕
              </button>
            </div>
            
            <div className="mb-4 text-sm text-gray-600">
              接続したいウォレットを選択してください
            </div>
            
            {!showManualConnect ? (
              <>
                <div className="space-y-3">
                  {availableWallets.map((walletName) => (
                    <button
                      key={walletName}
                      onClick={() => handleConnect(walletName)}
                      className="w-full p-4 border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-blue-300 transition-all text-left group"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium text-gray-900 group-hover:text-blue-600">
                            {formatWalletName(walletName)}
                          </div>
                          <div className="text-sm text-gray-500">
                            {walletName === 'nami' && '軽量で使いやすいウォレット'}
                            {walletName === 'eternl' && '高機能なマルチ通貨ウォレット'}
                            {walletName === 'yoroi' && 'Emurgo公式ウォレット'}
                            {walletName === 'flint' && 'モバイル対応ウォレット'}
                            {walletName === 'lace' && 'IOG公式の次世代ウォレット'}
                            {walletName === 'begin' && 'シンプルで美しいウォレット'}
                            {walletName === 'nufi' && 'DeFi機能を重視したウォレット'}
                            {!['nami', 'eternl', 'yoroi', 'flint', 'lace', 'begin', 'nufi'].includes(walletName) && `${formatWalletName(walletName)}ウォレット`}
                          </div>
                        </div>
                        <ChevronRightIcon className="w-5 h-5 text-gray-400 group-hover:text-blue-600" />
                      </div>
                    </button>
                  ))}
                </div>

                <div className="mt-4 pt-4 border-t border-gray-200">
                  <button
                    onClick={() => setShowManualConnect(true)}
                    className="w-full p-3 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-400 hover:bg-blue-50 transition-all text-center"
                  >
                    <div className="text-gray-600 hover:text-blue-600">
                      <div className="font-medium">カスタムウォレット</div>
                      <div className="text-xs mt-1">未対応のウォレットを手動で接続</div>
                    </div>
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-gray-900">カスタムウォレット接続</h4>
                  <button
                    onClick={() => {
                      setShowManualConnect(false)
                      setCustomWalletName('')
                      setCustomWalletStatus(null)
                    }}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    ← 戻る
                  </button>
                </div>

                <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
                  <p className="text-yellow-800 text-sm">
                    <strong>注意:</strong> カスタムウォレット接続は上級者向けです。正しいウォレット名を入力してください。
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    ウォレット名
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customWalletName}
                      onChange={(e) => {
                        setCustomWalletName(e.target.value)
                        setCustomWalletStatus(null)
                      }}
                      placeholder="例: typhon, gerowallet"
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      onClick={handleCheckCustomWallet}
                      disabled={checkingCustomWallet || !customWalletName.trim()}
                      className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {checkingCustomWallet ? '確認中...' : '確認'}
                    </button>
                  </div>
                </div>

                {customWalletStatus && (
                  <div className={`p-3 rounded-md ${
                    customWalletStatus.exists 
                      ? 'bg-green-50 border border-green-200' 
                      : 'bg-red-50 border border-red-200'
                  }`}>
                    {customWalletStatus.exists ? (
                      <div>
                        <p className="text-green-800 text-sm font-medium">
                          ✅ ウォレットが見つかりました
                        </p>
                        {customWalletStatus.enabled !== undefined && (
                          <p className="text-green-700 text-xs mt-1">
                            状態: {customWalletStatus.enabled ? 'すでに許可済み' : '接続許可が必要'}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-red-800 text-sm">
                        ❌ {customWalletStatus.error}
                      </p>
                    )}
                  </div>
                )}

                {customWalletStatus?.exists && (
                  <button
                    onClick={handleManualConnect}
                    className="w-full bg-blue-600 text-white py-3 px-4 rounded-md hover:bg-blue-700 transition-colors font-medium"
                  >
                    「{customWalletName}」に接続
                  </button>
                )}
              </div>
            )}

            <div className="mt-4 p-3 bg-blue-50 rounded-lg">
              <p className="text-blue-800 text-xs">
                <strong>注意:</strong> ウォレットが見つからない場合は、ブラウザ拡張機能がインストールされ、有効になっていることを確認してください。
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}