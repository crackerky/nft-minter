/**
 * Mock Wallet API for testing
 * 実際のウォレットなしでテストするため
 */

export function createMockWallet() {
  const mockAddress = 'addr_test1qz2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgs68faae'
  
  // Mock UTxO in CIP-30 format (simplified CBOR)
  const mockUtxoCbor = '82825820' + '1'.repeat(64) + '00825839' + '00'.repeat(29) + '1a006acfc0'
  
  return {
    getChangeAddress: async () => mockAddress,
    getUsedAddresses: async () => [mockAddress],
    getBalance: async () => '0x5f5e100', // 100 ADA in hex
    getNetworkId: async () => 0, // Testnet
    getUtxos: async () => [mockUtxoCbor, mockUtxoCbor], // 2 mock UTxOs
    signTx: async (tx: string, partialSign = false) => {
      console.log('Mock signing transaction:', tx.substring(0, 50) + '...')
      // Return mock signed transaction
      return tx + 'a1008182582000000000000000000000000000000000000000000000000000000000000000005840mock_signature'
    },
    submitTx: async (signedTx: string) => {
      console.log('Mock submitting transaction:', signedTx.substring(0, 50) + '...')
      // Return mock transaction hash
      const mockTxHash = 'a'.repeat(64)
      console.log('Mock transaction submitted! Hash:', mockTxHash)
      return mockTxHash
    }
  }
}