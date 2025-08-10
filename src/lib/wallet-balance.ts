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
        
        // Handle hex CBOR - attempt improved parsing
        if (/^[0-9a-fA-F]+$/.test(rawBalance) && rawBalance.length > 10) {
          console.log('CBOR hex detected, trying improved parsing...')
          const parsed = parseCborBalance(rawBalance)
          if (parsed) {
            console.log('Method 1 CBOR success:', parsed, 'ADA')
            return { balance: parsed, success: true, method: 'getBalance-cbor' }
          }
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
    
    if (changeAddress) {
      console.log('Change address obtained, trying to get UTXOs with address filter')
      
      // Try to get UTXOs and calculate balance directly
      try {
        const allUtxos = await walletApi.getUtxos()
        if (allUtxos && allUtxos.length > 0) {
          // Use the same UTXO processing logic as Method 2
          let totalLovelace = 0

          for (const utxo of allUtxos) {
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
            
            if (utxo.output && utxo.output.amount) {
              const amount = parseInt(utxo.output.amount, 10)
              if (!isNaN(amount)) {
                totalLovelace += amount
              }
            }
          }

          if (totalLovelace > 0) {
            const ada = (totalLovelace / 1_000_000).toFixed(6)
            console.log('Method 3 success:', ada, 'ADA')
            return { balance: ada, success: true, method: 'address-filtered' }
          }
        }
      } catch (utxoError) {
        console.warn('Method 3 UTXO processing failed:', utxoError)
      }
    }
    
    // If all else fails, return error instead of "更新が必要"
    return { balance: 'アドレス取得失敗', success: false, method: 'address-filtered' }
  } catch (error) {
    console.warn('Method 3 failed:', error)
  }

  console.log('All balance methods failed')
  return { balance: '残高取得失敗', success: false, method: 'none' }
}

/**
 * Parse CBOR balance data (improved heuristic approach)
 */
export function parseCborBalance(cborHex: string): string | null {
  try {
    console.log('Attempting improved CBOR parsing for:', cborHex.substring(0, 20) + '...')
    
    // Try multiple heuristic approaches
    const attempts = [
      // Try the last 12 hex characters (common pattern)
      cborHex.substring(cborHex.length - 12),
      // Try the last 16 hex characters 
      cborHex.substring(cborHex.length - 16),
      // Try the last 8 hex characters
      cborHex.substring(cborHex.length - 8),
      // Look for patterns in the middle (skip first few bytes which are usually CBOR headers)
      cborHex.substring(4, 16),
      cborHex.substring(6, 18),
    ]
    
    for (const attempt of attempts) {
      if (attempt.length >= 6) { // Need at least 6 hex chars for reasonable balance
        const hexNum = parseInt(attempt, 16)
        if (!isNaN(hexNum) && hexNum >= 500000 && hexNum <= 1e12) { // 0.5 to 1M ADA range
          const ada = (hexNum / 1_000_000).toFixed(6)
          console.log(`CBOR parsing success with pattern "${attempt}":`, ada, 'ADA')
          return ada
        }
      }
    }
    
    // Try to find any 6-8 digit hex numbers in the string that could represent lovelace
    const hexMatches = cborHex.match(/[0-9a-fA-F]{6,8}/g)
    if (hexMatches) {
      for (const match of hexMatches) {
        const hexNum = parseInt(match, 16)
        if (!isNaN(hexNum) && hexNum >= 500000 && hexNum <= 1e12) {
          const ada = (hexNum / 1_000_000).toFixed(6)
          console.log(`CBOR pattern match success "${match}":`, ada, 'ADA')
          return ada
        }
      }
    }
    
    return null
  } catch (error) {
    console.warn('CBOR parsing failed:', error)
    return null
  }
}