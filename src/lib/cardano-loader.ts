/**
 * Cardano Serialization Library Singleton Loader
 *
 * This loader ensures that the WASM module is properly initialized
 * before any Cardano operations are performed.
 *
 * Usage:
 * ```typescript
 * await CardanoLoader.load();
 * const CSL = CardanoLoader.Cardano;
 * const address = CSL.Address.from_bytes(addressBytes);
 * ```
 */

type CardanoWasm = typeof import("@emurgo/cardano-serialization-lib-browser/cardano_serialization_lib");

class CardanoLoader {
  private static wasm: CardanoWasm | undefined = undefined;
  private static loadingPromise: Promise<void> | null = null;

  /**
   * Load the Cardano Serialization Library WASM module
   * This method is idempotent - calling it multiple times is safe
   */
  static async load(): Promise<void> {
    // Already loaded
    if (this.wasm !== undefined) {
      return;
    }

    // Loading in progress - wait for it
    if (this.loadingPromise !== null) {
      return this.loadingPromise;
    }

    // Start loading
    this.loadingPromise = (async () => {
      try {
        console.log('🔄 Loading Cardano Serialization Library...');

        // Import the WASM module with proper initialization
        this.wasm = await import(
          "@emurgo/cardano-serialization-lib-browser/cardano_serialization_lib"
        );

        console.log('✅ Cardano Serialization Library loaded successfully');
      } catch (error) {
        console.error('❌ Failed to load Cardano Serialization Library:', error);
        this.loadingPromise = null; // Allow retry
        throw new Error(`Failed to load Cardano WASM: ${error instanceof Error ? error.message : String(error)}`);
      }
    })();

    return this.loadingPromise;
  }

  /**
   * Get the loaded Cardano Serialization Library instance
   * @throws Error if the library is not loaded yet
   */
  static get Cardano(): CardanoWasm {
    if (!this.wasm) {
      throw new Error(
        'Cardano Serialization Library not initialized. Call CardanoLoader.load() first.'
      );
    }
    return this.wasm;
  }

  /**
   * Check if the library is loaded
   */
  static isLoaded(): boolean {
    return this.wasm !== undefined;
  }

  /**
   * Reset the loader state (mainly for testing)
   */
  static reset(): void {
    this.wasm = undefined;
    this.loadingPromise = null;
  }
}

export default CardanoLoader;
