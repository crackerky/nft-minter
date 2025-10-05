/**
 * Cardano Address Converter
 * Converts between hex and bech32 address formats
 * Uses CardanoLoader for proper WASM initialization
 */

import CardanoLoader from './cardano-loader';

export async function convertHexToBech32(hexAddress: string, networkId: number = 0): Promise<string> {
  try {
    console.log('Converting hex address:', hexAddress.substring(0, 20) + '...', 'networkId:', networkId);

    // Ensure Cardano WASM is loaded
    await CardanoLoader.load();
    const CSL = CardanoLoader.Cardano;

    // Convert hex string to bytes
    const addressBytes = Buffer.from(hexAddress, 'hex');

    // Create Address object
    const address = CSL.Address.from_bytes(addressBytes);

    // Convert to bech32 format
    const bech32Address = address.to_bech32();

    console.log('Conversion successful:', {
      input: hexAddress.substring(0, 20) + '...',
      output: bech32Address.substring(0, 20) + '...',
      length: bech32Address.length
    });

    return bech32Address;

  } catch (error) {
    console.error('Address conversion failed:', error);

    // Fallback: if already in bech32 format, return as is
    if (hexAddress.startsWith('addr_test') || hexAddress.startsWith('addr1')) {
      console.log('Address already in bech32 format');
      return hexAddress;
    }

    throw new Error(`Address conversion failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function ensureBech32Address(address: string, networkId: number = 0): Promise<string> {
  // Already in bech32 format
  if (address.startsWith('addr_test') || address.startsWith('addr1')) {
    return address;
  }

  // Hex format - convert it
  if (/^[0-9a-fA-F]+$/.test(address)) {
    return await convertHexToBech32(address, networkId);
  }

  throw new Error(`Unknown address format: ${address.substring(0, 20)}...`);
}

export function isValidBech32Address(address: string): boolean {
  return address.startsWith('addr_test') || address.startsWith('addr1');
}

export function isHexAddress(address: string): boolean {
  return /^[0-9a-fA-F]{58,}$/.test(address);
}

/**
 * Convert bech32 address to hex format
 */
export async function convertBech32ToHex(bech32Address: string): Promise<string> {
  try {
    await CardanoLoader.load();
    const CSL = CardanoLoader.Cardano;

    const address = CSL.Address.from_bech32(bech32Address);
    const addressBytes = address.to_bytes();
    const hexAddress = Buffer.from(addressBytes).toString('hex');

    return hexAddress;
  } catch (error) {
    throw new Error(`Bech32 to hex conversion failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}
