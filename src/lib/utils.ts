import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function calculateMintFee(nftCount: number): number {
  if (nftCount === 1) {
    return 0.17
  }
  
  const baseTransactionFee = 0.17
  const utxoFee = 0.3
  const metadataFee = nftCount * 0.02
  
  return baseTransactionFee + utxoFee + metadataFee
}

export function formatAda(amount: number): string {
  return `${amount.toFixed(3)} ADA`
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes'
  
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

export function isValidIPFSHash(hash: string): boolean {
  return /^Qm[1-9A-HJ-NP-Za-km-z]{44}$/.test(hash)
}

export function createNativeScript(validAfter?: number, validBefore?: number) {
  const script: any = {
    type: 'all',
    scripts: []
  }
  
  if (validAfter) {
    script.scripts.push({
      type: 'after',
      slot: validAfter
    })
  }
  
  if (validBefore) {
    script.scripts.push({
      type: 'before',
      slot: validBefore
    })
  }
  
  return script
}

export function generatePolicyId(script: any): string {
  return ''
}

export function truncateAddress(address: string, start = 8, end = 8): string {
  if (address.length <= start + end) return address
  return `${address.slice(0, start)}...${address.slice(-end)}`
}

/**
 * 様々な形式のlovelace値を安全に数値に変換
 * @param value - lovelace値（string, number, bigint等）
 * @returns 数値のlovelace値またはnull
 */
function parseLovelaceValue(value: any): number | null {
  try {
    if (value == null || value === undefined) return null
    
    let numValue: number
    
    if (typeof value === 'string') {
      // 16進数の場合
      if (value.startsWith('0x') || /^[0-9a-fA-F]+$/.test(value)) {
        numValue = parseInt(value, 16)
      } else {
        // 10進数の場合
        numValue = parseInt(value, 10)
      }
    } else if (typeof value === 'number') {
      numValue = value
    } else if (typeof value === 'bigint') {
      numValue = Number(value)
    } else {
      return null
    }
    
    // 有限数かチェック
    if (isNaN(numValue) || !isFinite(numValue)) {
      return null
    }
    
    return numValue
  } catch (error) {
    console.error('Error parsing lovelace value:', error, value)
    return null
  }
}

/**
 * CBORデータからADA残高を解析（サーバーサイドのみ）
 * @param cborHex - CBOR形式の16進数文字列
 * @returns ADA単位の数値文字列
 */
function parseCBORBalance(cborHex: string): string {
  try {
    // Node.js環境でのみCBORを使用
    if (typeof window === 'undefined') {
      const cbor = require('cbor')
      const decoded = cbor.decode(Buffer.from(cborHex, 'hex'))
      console.log('CBOR decoded:', decoded)
      
      // デコード結果から数値を抽出
      if (typeof decoded === 'number') {
        return (decoded / 1_000_000).toFixed(2)
      } else if (Array.isArray(decoded) && decoded.length > 0) {
        const firstValue = parseLovelaceValue(decoded[0])
        if (firstValue !== null) {
          return (firstValue / 1_000_000).toFixed(2)
        }
      }
    }
    
    // ブラウザ環境では安全な処理として0を返す
    console.warn('CBOR parsing not available in browser, returning 0.00')
    return '0.00'
  } catch (error) {
    console.error('CBOR parsing failed:', error)
    return '0.00'
  }
}

/**
 * Cardanoのbalance値を安全にADAに変換する
 * CBOR形式、Lucid Value型、単純な数値すべてに対応
 * @param balance - ウォレットから取得したbalance値
 * @returns ADA単位の数値文字列
 */
export function parseCardanoBalance(balance: any): string {
  try {
    console.log('Parsing balance:', { balance, type: typeof balance })
    
    if (!balance) return '0.00'
    
    // CBOR hex文字列の場合、CBORライブラリでデコードを試行
    if (typeof balance === 'string' && balance.length > 20 && /^[0-9a-fA-F]+$/.test(balance)) {
      console.log('Attempting CBOR decode for hex string:', balance.slice(0, 20) + '...')
      try {
        return parseCBORBalance(balance)
      } catch (cborError) {
        console.warn('CBOR decode failed:', cborError)
        // CBORデコードに失敗した場合は0を返す
        return '0.00'
      }
    }
    
    // Lucid-Cardanoから取得されるValue型オブジェクトの場合
    if (typeof balance === 'object' && balance !== null) {
      // lovelaceキーを探す
      if (typeof balance.lovelace !== 'undefined') {
        const lovelace = parseLovelaceValue(balance.lovelace)
        if (lovelace !== null) {
          return (lovelace / 1_000_000).toFixed(2)
        }
      }
      
      // "" キー（空文字列キー）でlovelaceが格納される場合
      if (typeof balance[""] !== 'undefined') {
        const lovelace = parseLovelaceValue(balance[""])
        if (lovelace !== null) {
          return (lovelace / 1_000_000).toFixed(2)
        }
      }
      
      // 最初のキーの値を試す（通常ADAのlovelace値）
      const keys = Object.keys(balance)
      if (keys.length > 0) {
        const firstValue = balance[keys[0]]
        const lovelace = parseLovelaceValue(firstValue)
        if (lovelace !== null) {
          return (lovelace / 1_000_000).toFixed(2)
        }
      }
    }
    
    // 単純な数値の場合
    const lovelace = parseLovelaceValue(balance)
    if (lovelace !== null) {
      return (lovelace / 1_000_000).toFixed(2)
    }
    
    console.warn('Unable to parse balance, returning 0.00')
    return '0.00'
  } catch (error) {
    console.error('Error parsing Cardano balance:', error, 'balance:', balance)
    return '0.00'
  }
}