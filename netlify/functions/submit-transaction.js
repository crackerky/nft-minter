// Netlify Function for submitting transactions using Koios API
const KOIOS_BASE_URL = 'https://api.koios.rest/api/v1'

exports.handler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' })
    }
  }

  try {
    const { signedTransaction } = JSON.parse(event.body)

    if (!signedTransaction || typeof signedTransaction !== 'string') {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Signed transaction is required' })
      }
    }

    // Koios API でトランザクション送信
    const submitResponse = await fetch(`${KOIOS_BASE_URL}/submittx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/cbor',
        'Accept': 'application/json'
      },
      body: signedTransaction
    })

    if (!submitResponse.ok) {
      const errorText = await submitResponse.text()
      throw new Error(`Transaction submission failed: ${submitResponse.status} - ${errorText}`)
    }

    const result = await submitResponse.json()
    
    // Koios は通常 txHash を返すはず
    const txHash = result.tx_hash || result.txHash || result

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type'
      },
      body: JSON.stringify({
        success: true,
        txHash,
        message: 'Transaction submitted successfully',
        explorer: `https://cardanoscan.io/transaction/${txHash}`
      })
    }

  } catch (error) {
    console.error('Submit transaction error:', error)
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({ 
        error: 'Failed to submit transaction',
        message: error.message || 'Unknown error'
      })
    }
  }
}