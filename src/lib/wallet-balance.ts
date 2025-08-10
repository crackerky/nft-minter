/**
 * 信頼性の高いウォレット残高取得ユーティリティ
 * Koiosに依存せず、CIP-30標準APIを直接使用
 */

export interface BalanceResult {
  balance: string
  success: boolean
  method: string
}

/**
 * CIP-30準拠のウォレットAPIから残高を取得
 */
export async function getWalletBalance(walletApi: any): Promise<BalanceResult> {
  console.log('Starting reliable balance retrieval...')

  // Method 1: Direct getBalance() API
  try {
    console.log('Method 1: Using direct getBalance() API')
    const rawBalance = await walletApi.getBalance()
    console.log('Raw balance received:', rawBalance, typeof rawBalance)

    if (rawBalance) {
      // Handle different balance response formats
      if (typeof rawBalance === 'string') {
        // Check if it's a simple number string
        if (/^\d+$/.test(rawBalance)) {
          const lovelace = parseInt(rawBalance, 10)
          const ada = (lovelace / 1_000_000).toFixed(6)
          console.log('Method 1 success:', ada, 'ADA')
          return { balance: ada, success: true, method: 'getBalance-string' }
        }
        
        // Handle hex CBOR - attempt basic parsing
        if (/^[0-9a-fA-F]+$/.test(rawBalance) && rawBalance.length > 10) {
          console.log('CBOR hex detected, trying alternate methods...')
          // Don't try to parse CBOR directly, fall through to other methods
        }
      } else if (typeof rawBalance === 'number') {
        const ada = (rawBalance / 1_000_000).toFixed(6)
        console.log('Method 1 success:', ada, 'ADA')
        return { balance: ada, success: true, method: 'getBalance-number' }
      }
    }
  } catch (error) {
    console.warn('Method 1 failed:', error)
  }

  // Method 2: getUtxos() approach
  try {
    console.log('Method 2: Using getUtxos() API')
    const utxos = await walletApi.getUtxos()
    console.log('UTXOs received:', utxos?.length || 0)

    if (utxos && utxos.length > 0) {
      let totalLovelace = 0

      for (const utxo of utxos) {
        console.log('Processing UTXO:', utxo)
        
        // Try different UTXO structure possibilities
        if (utxo.amount) {
          if (typeof utxo.amount === 'string') {
            const amount = parseInt(utxo.amount, 10)
            if (!isNaN(amount)) {
              totalLovelace += amount
            }
          } else if (typeof utxo.amount === 'number') {
            totalLovelace += utxo.amount
          } else if (utxo.amount.coin) {
            totalLovelace += parseInt(utxo.amount.coin, 10) || 0
          }
        }
        
        // Alternative structure
        if (utxo.output && utxo.output.amount) {
          const amount = parseInt(utxo.output.amount, 10)
          if (!isNaN(amount)) {
            totalLovelace += amount
          }
        }
      }

      if (totalLovelace > 0) {
        const ada = (totalLovelace / 1_000_000).toFixed(6)
        console.log('Method 2 success:', ada, 'ADA')
        return { balance: ada, success: true, method: 'getUtxos' }
      }
    }
  } catch (error) {
    console.warn('Method 2 failed:', error)
  }

  // Method 3: getChangeAddress + getUtxos with address filtering
  try {
    console.log('Method 3: Using address-filtered approach')
    const changeAddress = await walletApi.getChangeAddress()
    const usedAddresses = await walletApi.getUsedAddresses()
    
    console.log('Addresses obtained:', { changeAddress: !!changeAddress, usedAddresses: usedAddresses?.length || 0 })
    
    // This is a more complex method that would require address parsing
    // For now, return a placeholder that indicates we need manual refresh
    return { balance: '更新が必要', success: false, method: 'address-filtered' }
  } catch (error) {
    console.warn('Method 3 failed:', error)
  }

  console.log('All balance methods failed')
  return { balance: '残高取得失敗', success: false, method: 'none' }
}

/**
 * Parse CBOR balance data (simplified approach)
 */
export function parseCborBalance(cborHex: string): string | null {
  try {
    // Very basic approach - try to find patterns
    // This is not a full CBOR parser, just pattern matching
    console.log('Attempting basic CBOR parsing for:', cborHex.substring(0, 20) + '...')
    
    // Look for common patterns in Cardano CBOR
    // This is a simplified heuristic approach
    const hexNum = parseInt(cborHex.substring(cborHex.length - 12), 16)
    if (!isNaN(hexNum) && hexNum > 1000000) { // At least 1 ADA
      const ada = (hexNum / 1_000_000).toFixed(6)
      console.log('CBOR parsing heuristic result:', ada, 'ADA')
      return ada
    }
    
    return null
  } catch (error) {
    console.warn('CBOR parsing failed:', error)
    return null
  }
}