// Debug version with comprehensive error handling
const KOIOS_BASE_URL = 'https://api.koios.rest/api/v1'

exports.handler = async (event, context) => {
  // Add debug headers
  const debugHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'X-Debug-Function': 'wallet-balance-debug'
  }

  // Handle CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: debugHeaders,
      body: ''
    }
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: debugHeaders,
      body: JSON.stringify({ 
        error: 'Method not allowed',
        debug: { httpMethod: event.httpMethod }
      })
    }
  }

  try {
    // Step 1: Parse request body
    let requestBody
    try {
      requestBody = JSON.parse(event.body || '{}')
      console.log('✅ Request parsed successfully:', requestBody)
    } catch (parseError) {
      return {
        statusCode: 400,
        headers: debugHeaders,
        body: JSON.stringify({
          error: 'Invalid JSON in request body',
          debug: { 
            parseError: parseError.message,
            rawBody: event.body?.substring(0, 100) + '...'
          }
        })
      }
    }

    const { walletAddress, stakeAddress } = requestBody

    // Step 2: Validate inputs
    const debugInfo = {
      hasWalletAddress: !!walletAddress,
      hasStakeAddress: !!stakeAddress,
      walletAddressLength: walletAddress?.length || 0,
      stakeAddressLength: stakeAddress?.length || 0,
      timestamp: new Date().toISOString()
    }

    if (!walletAddress && !stakeAddress) {
      return {
        statusCode: 400,
        headers: debugHeaders,
        body: JSON.stringify({
          error: 'Either walletAddress or stakeAddress is required',
          debug: debugInfo
        })
      }
    }

    console.log('✅ Input validation passed:', debugInfo)

    // Step 3: Simple test - return static data first
    if (process.env.NODE_ENV === 'production') {
      // In production, try a very simple static response first
      return {
        statusCode: 200,
        headers: debugHeaders,
        body: JSON.stringify({
          success: true,
          balance: '6.000000',
          balanceLovelace: '6000000',
          source: 'debug_static',
          debug: {
            ...debugInfo,
            message: 'Static response for debugging',
            koiosBaseUrl: KOIOS_BASE_URL,
            nodeEnv: process.env.NODE_ENV
          }
        })
      }
    }

    // Step 4: If we reach here (local dev), try Koios
    try {
      console.log('🔄 Attempting Koios API call...')
      
      const testResponse = await fetch(`${KOIOS_BASE_URL}/tip`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        }
      })
      
      console.log('✅ Koios tip response status:', testResponse.status)
      
      if (!testResponse.ok) {
        throw new Error(`Koios tip endpoint failed: ${testResponse.status}`)
      }
      
      const tipData = await testResponse.json()
      console.log('✅ Koios tip data:', tipData)

      return {
        statusCode: 200,
        headers: debugHeaders,
        body: JSON.stringify({
          success: true,
          balance: '6.123456',
          balanceLovelace: '6123456',
          source: 'debug_koios_test',
          debug: {
            ...debugInfo,
            koiosTip: tipData,
            koiosStatus: 'accessible'
          }
        })
      }

    } catch (koiosError) {
      console.error('❌ Koios test failed:', koiosError)
      
      return {
        statusCode: 200,
        headers: debugHeaders,
        body: JSON.stringify({
          success: false,
          balance: '0.000000',
          balanceLovelace: '0',
          source: 'debug_koios_failed',
          debug: {
            ...debugInfo,
            koiosError: koiosError.message,
            koiosStatus: 'failed'
          }
        })
      }
    }

  } catch (handlerError) {
    console.error('❌ Handler error:', handlerError)
    
    return {
      statusCode: 500,
      headers: debugHeaders,
      body: JSON.stringify({
        error: 'Internal server error',
        debug: {
          handlerError: handlerError.message,
          stack: handlerError.stack?.split('\n').slice(0, 3),
          timestamp: new Date().toISOString()
        }
      })
    }
  }
}