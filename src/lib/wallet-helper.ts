/**
 * Wallet Helper Functions
 * Yoroiなどのウォレットとの通信を安定化するヘルパー関数
 */

/**
 * タイムアウト付きでPromiseを実行
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  errorMessage: string = 'Operation timed out'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(errorMessage)), timeoutMs)
    ),
  ]);
}

/**
 * リトライ付きでウォレット操作を実行
 */
export async function retryWalletOperation<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  delayMs: number = 1000,
  operationName: string = 'Wallet operation'
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`${operationName} - Attempt ${attempt}/${maxRetries}`);
      return await operation();
    } catch (error: any) {
      lastError = error;
      console.warn(`${operationName} failed (attempt ${attempt}/${maxRetries}):`, error.message);

      // 最後の試行でなければ待機
      if (attempt < maxRetries) {
        console.log(`Waiting ${delayMs}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
        // バックオフ戦略: 次の試行では待機時間を増やす
        delayMs *= 1.5;
      }
    }
  }

  throw new Error(
    `${operationName} failed after ${maxRetries} attempts: ${lastError?.message || 'Unknown error'}`
  );
}

/**
 * ウォレットが応答可能な状態か確認
 */
export async function checkWalletReadiness(walletApi: any): Promise<boolean> {
  try {
    // タイムアウト5秒でアドレス取得を試みる
    await withTimeout(
      walletApi.getUsedAddresses(),
      5000,
      'Wallet not responding'
    );
    return true;
  } catch (error) {
    console.error('Wallet readiness check failed:', error);
    return false;
  }
}

/**
 * Yoroi特有の問題を検出してユーザーフレンドリーなエラーメッセージを返す
 */
export function parseWalletError(error: any): string {
  const errorMsg = error?.message || String(error);

  if (errorMsg.includes('message channel closed')) {
    return 'ウォレットとの通信が切断されました。Yoroiウォレットが開いているか確認し、ページを再読み込みしてください。';
  }

  if (errorMsg.includes('timeout') || errorMsg.includes('timed out')) {
    return 'ウォレットの応答がタイムアウトしました。ウォレットがロックされていないか確認し、もう一度お試しください。';
  }

  if (errorMsg.includes('User declined')) {
    return 'トランザクションが拒否されました。';
  }

  if (errorMsg.includes('Insufficient')) {
    return 'ADAの残高が不足しています。手数料とミント費用をカバーするのに十分なADAが必要です。';
  }

  if (errorMsg.includes('UTxO Balance Insufficient')) {
    return 'UTxOの残高が不足しています。ウォレットに十分なADAがあることを確認してください。';
  }

  return errorMsg;
}

/**
 * トランザクション署名と送信を安全に実行
 */
export async function signAndSubmitTransaction(
  tx: any,
  operationName: string = 'Transaction'
): Promise<string> {
  try {
    console.log(`${operationName}: Signing transaction...`);
    
    // 署名を30秒のタイムアウトで実行
    const signedTx = await withTimeout(
      tx.sign().complete(),
      30000,
      'Transaction signing timed out. Please check if your wallet is locked.'
    );

    console.log(`${operationName}: Transaction signed successfully`);
    console.log(`${operationName}: Submitting transaction to blockchain...`);

    // 送信を60秒のタイムアウトで実行（ネットワーク遅延を考慮）
    const txHash = await withTimeout(
      signedTx.submit(),
      60000,
      'Transaction submission timed out. The network might be congested.'
    );

    console.log(`${operationName}: Transaction submitted successfully! Hash: ${txHash}`);
    return txHash;

  } catch (error: any) {
    console.error(`${operationName}: Failed:`, error);
    throw new Error(parseWalletError(error));
  }
}
