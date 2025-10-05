/**
 * Cardano Environment Diagnostics
 * Helps debug WASM loading and wallet connection issues
 */

import CardanoLoader from './cardano-loader';

export interface DiagnosticResult {
  wasmSupported: boolean;
  cardanoLoaded: boolean;
  loadError: string | null;
  availableWallets: string[];
  networkOnline: boolean;
  userAgent: string;
}

/**
 * Run comprehensive diagnostics on the Cardano environment
 */
export async function diagnoseCardanoEnvironment(): Promise<DiagnosticResult> {
  console.log('🔍 Cardano Environment Diagnostics');
  console.log('================================');

  const result: DiagnosticResult = {
    wasmSupported: false,
    cardanoLoaded: false,
    loadError: null,
    availableWallets: [],
    networkOnline: false,
    userAgent: '',
  };

  // 1. Check WebAssembly support
  result.wasmSupported = typeof WebAssembly !== 'undefined';
  console.log('WebAssembly supported:', result.wasmSupported ? '✅' : '❌');

  if (!result.wasmSupported) {
    console.error('❌ WebAssembly is not supported in this browser');
    return result;
  }

  // 2. Try loading Cardano Serialization Library
  try {
    await CardanoLoader.load();
    result.cardanoLoaded = true;
    console.log('Cardano Serialization Lib loaded:', '✅');

    const CSL = CardanoLoader.Cardano;
    const availableMethods = Object.keys(CSL).slice(0, 10);
    console.log('Available methods:', availableMethods.join(', '), '...');

    // Test basic functionality
    try {
      const testAddress = '019493315cd92eb5d8c4304e67b7e16ae36d61d34502694657811a2c8e337b62cfff6403a06a3acbc34f8c46003c69fe79a3628cefa9c47251';
      const address = CSL.Address.from_bytes(Buffer.from(testAddress, 'hex'));
      const bech32 = address.to_bech32();
      console.log('Address conversion test:', bech32.substring(0, 20) + '... ✅');
    } catch (testError) {
      console.warn('Address conversion test failed:', testError);
    }
  } catch (error) {
    result.cardanoLoaded = false;
    result.loadError = error instanceof Error ? error.message : String(error);
    console.log('Cardano Serialization Lib loaded:', '❌');
    console.error('Load error:', result.loadError);
  }

  // 3. Detect available wallets
  if (typeof window !== 'undefined' && window.cardano) {
    const cardano = (window as any).cardano;
    const walletNames = ['yoroi', 'nami', 'flint', 'eternl', 'lace', 'typhon'];

    result.availableWallets = walletNames.filter(name => {
      const exists = cardano[name] && typeof cardano[name].enable === 'function';
      console.log(`  ${name}: ${exists ? '✅' : '❌'}`);
      return exists;
    });

    if (result.availableWallets.length === 0) {
      console.warn('⚠️  No Cardano wallets detected');
    }
  } else {
    console.log('  Window.cardano not available (likely SSR)');
  }

  // 4. Network configuration
  if (typeof navigator !== 'undefined') {
    result.networkOnline = navigator.onLine;
    result.userAgent = navigator.userAgent;
    console.log('\nNetwork configuration:');
    console.log('  Online:', result.networkOnline ? '✅' : '❌');
    console.log('  User agent:', result.userAgent.substring(0, 50) + '...');
  }

  console.log('================================');
  console.log('Diagnostics complete');

  return result;
}

/**
 * Quick diagnostic check (returns true if environment is ready)
 */
export async function isCardanoReady(): Promise<boolean> {
  try {
    await CardanoLoader.load();
    return CardanoLoader.isLoaded();
  } catch {
    return false;
  }
}

/**
 * Wait for Cardano to be ready with timeout
 */
export async function waitForCardano(timeoutMs: number = 10000): Promise<boolean> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    if (await isCardanoReady()) {
      return true;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  return false;
}

/**
 * Log system information for debugging
 */
export function logSystemInfo(): void {
  if (typeof window === 'undefined') {
    console.log('Running in SSR mode');
    return;
  }

  console.log('🖥️  System Information:');
  console.log('  Browser:', navigator.userAgent);
  console.log('  Language:', navigator.language);
  console.log('  Platform:', navigator.platform);
  console.log('  Cookies enabled:', navigator.cookieEnabled);
  console.log('  Online:', navigator.onLine);

  if ('connection' in navigator) {
    const conn = (navigator as any).connection;
    console.log('  Connection type:', conn?.effectiveType || 'unknown');
    console.log('  Downlink:', conn?.downlink, 'Mbps');
  }
}
