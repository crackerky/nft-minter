// Redirect to improved version
exports.handler = async (event, context) => {
  // Simply pass through to v2
  const walletBalanceV2 = require('./wallet-balance-v2')
  return walletBalanceV2.handler(event, context)
}