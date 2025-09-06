/**
 * Cardano Address Converter
 * hex形式とbech32形式の変換
 */

export async function convertHexToBech32(hexAddress: string, networkId: number = 0): Promise<string> {
  try {
    console.log('Converting hex address:', hexAddress, 'networkId:', networkId)
    
    // Cardano serialization libraryを使用
    const CardanoWasm = await import('@emurgo/cardano-serialization-lib-browser')
    
    // hex文字列からバイト配列に変換
    const addressBytes = Buffer.from(hexAddress, 'hex')
    
    // Addressオブジェクトを作成
    const address = CardanoWasm.Address.from_bytes(addressBytes)
    
    // bech32形式に変換
    const bech32Address = address.to_bech32()
    
    console.log('Conversion successful:', {
      input: hexAddress.substring(0, 20) + '...',
      output: bech32Address.substring(0, 20) + '...',
      length: bech32Address.length
    })
    
    return bech32Address
    
  } catch (error) {
    console.error('Address conversion failed:', error)
    
    // フォールバック: 既にbech32の場合はそのまま返す
    if (hexAddress.startsWith('addr_test') || hexAddress.startsWith('addr1')) {
      console.log('Address already in bech32 format')
      return hexAddress
    }
    
    // 最後の手段: プレフィックスを追加して適当なbech32を生成
    const prefix = networkId === 1 ? 'addr1' : 'addr_test1'
    console.warn('Using fallback conversion')
    
    throw new Error(`アドレス変換に失敗しました: ${error.message}`)
  }
}

export async function ensureBech32Address(address: string, networkId: number = 0): Promise<string> {
  // 既にbech32形式の場合
  if (address.startsWith('addr_test') || address.startsWith('addr1')) {
    return address
  }
  
  // hex形式の場合は変換
  if (/^[0-9a-fA-F]+$/.test(address)) {
    return await convertHexToBech32(address, networkId)
  }
  
  throw new Error(`未知のアドレス形式: ${address}`)
}

export function isValidBech32Address(address: string): boolean {
  return address.startsWith('addr_test') || address.startsWith('addr1')
}

export function isHexAddress(address: string): boolean {
  return /^[0-9a-fA-F]{58,}$/.test(address)
}