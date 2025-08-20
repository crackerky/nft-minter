// Netlify Function for wallet balance using Koios API
const KOIOS_BASE_URL = 'https://api.koios.rest/api/v1'

exports.handler = async (event, context) => {
  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' })
    }
  }

  try {
    const { walletAddress } = JSON.parse(event.body)

    if (!walletAddress || typeof walletAddress !== 'string') {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Wallet address is required' })
      }
    }

    console.log('Received wallet address:', walletAddress)

    // ウォレットアドレスがhex形式の場合、bech32に変換が必要
    let processedAddress = walletAddress
    
    // Hex形式（長い文字列）かbech32形式（addr1で始まる）かを判定
    if (walletAddress.length > 100 && !walletAddress.startsWith('addr1')) {
      console.log('Address appears to be in hex format, needs conversion to bech32')
      // 実際のCardano address decodingが必要だが、まずは直接APIに送ってテスト
    } else if (walletAddress.startsWith('addr1')) {
      console.log('Address is already in bech32 format')
    } else {
      console.log('Address format unknown, trying as-is')
    }

    // Koios API でウォレット残高を取得
    console.log('Calling Koios API with address:', processedAddress)
    
    const requestBody = {
      _addresses: [processedAddress]
    }
    
    console.log('Request body:', JSON.stringify(requestBody))
    
    const balanceResponse = await fetch(`${KOIOS_BASE_URL}/address_info`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(requestBody)
    })

    console.log('Koios API response status:', balanceResponse.status)

    if (!balanceResponse.ok) {
      const errorText = await balanceResponse.text()
      console.error('Koios API error response:', errorText)
      throw new Error(`Koios API error: ${balanceResponse.status} - ${errorText}`)
    }

    const balanceData = await balanceResponse.json()
    console.log('Koios API response data:', balanceData)
    
    if (!balanceData || balanceData.length === 0) {
      console.warn('No address data returned from Koios')
      return {
        statusCode: 404,
        body: JSON.stringify({ error: 'Address not found' })
      }
    }

    const addressInfo = balanceData[0]
    console.log('Address info from Koios:', addressInfo)
    
    // Koios APIのレスポンス形式に基づいて残高を取得
    const balanceLovelace = addressInfo.balance || addressInfo.value || '0'
    const balanceAda = (parseInt(balanceLovelace) / 1000000).toFixed(6)
    
    console.log('Parsed balance:', { balanceLovelace, balanceAda })
    
    // UTxO形式での残高確認（フォールバック）
    let utxoBasedBalance = '0'
    if (addressInfo.utxo_set && Array.isArray(addressInfo.utxo_set)) {
      const totalFromUtxos = addressInfo.utxo_set.reduce((sum, utxo) => {
        const utxoValue = parseInt(utxo.value || '0')
        return sum + utxoValue
      }, 0)
      utxoBasedBalance = (totalFromUtxos / 1000000).toFixed(6)
      console.log('UTxO-based balance:', utxoBasedBalance)
    }

    // UTxOs の取得
    let utxos = []
    try {
      const utxoResponse = await fetch(`${KOIOS_BASE_URL}/address_utxos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          _addresses: [processedAddress]
        })
      })

      if (utxoResponse.ok) {
        const utxoData = await utxoResponse.json()
        utxos = utxoData || []
      }
    } catch (utxoError) {
      console.error('Failed to fetch UTxOs:', utxoError)
    }

    // より信頼性の高い残高を選択
    const finalBalance = balanceAda !== '0.000000' ? balanceAda : utxoBasedBalance
    const finalBalanceLovelace = balanceAda !== '0.000000' ? balanceLovelace : (parseFloat(utxoBasedBalance) * 1000000).toString()
    
    console.log('Final balance selected:', { finalBalance, source: balanceAda !== '0.000000' ? 'balance_field' : 'utxo_calculation' })

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type'
      },
      body: JSON.stringify({
        success: true,
        address: processedAddress,
        balance: finalBalance,
        balanceLovelace: finalBalanceLovelace,
        utxos,
        utxoBasedBalance,
        directBalance: balanceAda,
        source: 'koios'
      })
    }

  } catch (error) {
    console.error('Koios API failed, trying alternative methods:', error)
    
    // Koios APIが失敗した場合の代替手段
    try {
      // Alternative: try address_utxos endpoint directly
      console.log('Attempting alternative UTxO-based balance calculation...')
      
      const { walletAddress } = JSON.parse(event.body)
      const processedAddress = walletAddress
      
      const utxoResponse = await fetch(`${KOIOS_BASE_URL}/address_utxos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          _addresses: [processedAddress]
        })
      })
      
      if (utxoResponse.ok) {
        const utxoData = await utxoResponse.json()
        console.log('Alternative UTxO data:', utxoData)
        
        let totalLovelace = 0
        if (Array.isArray(utxoData)) {
          totalLovelace = utxoData.reduce((sum, utxo) => {
            const value = parseInt(utxo.value || utxo.amount || '0')
            return sum + value
          }, 0)
        }
        
        const balanceAda = (totalLovelace / 1000000).toFixed(6)
        console.log('Alternative balance calculated:', balanceAda, 'ADA')
        
        return {
          statusCode: 200,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type'
          },
          body: JSON.stringify({
            success: true,
            address: processedAddress,
            balance: balanceAda,
            balanceLovelace: totalLovelace.toString(),
            utxos: utxoData,
            source: 'koios_utxo_fallback',
            warning: 'Used fallback method due to address_info failure'
          })
        }
      }
    } catch (fallbackError) {
      console.error('Fallback method also failed:', fallbackError)
    }
    
    // All methods failed
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        error: 'Failed to get wallet balance',
        message: error.message || 'Unknown error',
        details: 'Both address_info and address_utxos methods failed'
      })
    }
  }
}