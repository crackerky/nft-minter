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
 * Cardanoのbalance値を安全にADAに変換する
 * @param balance - ウォレットから取得したbalance値（通常は16進数文字列）
 * @returns ADA単位の数値文字列
 */
export function parseCardanoBalance(balance: any): string {
  try {
    console.log('Parsing balance:', { balance, type: typeof balance })
    
    if (!balance) return '0.00'
    
    let balanceValue: number
    
    // balance値の型を確認して適切に処理
    if (typeof balance === 'string') {
      // 16進数文字列の場合
      if (balance.startsWith('0x') || /^[0-9a-fA-F]+$/.test(balance)) {
        balanceValue = parseInt(balance, 16)
      } else {
        // 10進数文字列の場合
        balanceValue = parseInt(balance, 10)
      }
    } else if (typeof balance === 'number') {
      balanceValue = balance
    } else if (typeof balance === 'bigint') {
      balanceValue = Number(balance)
    } else {
      console.warn('Unknown balance type:', typeof balance, balance)
      return '0.00'
    }
    
    // NaNやInfinityをチェック
    if (isNaN(balanceValue) || !isFinite(balanceValue)) {
      console.warn('Invalid balance value:', balance, 'parsed as:', balanceValue)
      return '0.00'
    }
    
    // lovelace から ADA に変換 (1 ADA = 1,000,000 lovelace)
    const adaBalance = balanceValue / 1_000_000
    
    return adaBalance.toFixed(2)
  } catch (error) {
    console.error('Error parsing Cardano balance:', error, 'balance:', balance)
    return '0.00'
  }
}