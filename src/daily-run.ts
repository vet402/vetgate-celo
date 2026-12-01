/**
 * Operator day order.
 * The x402 purchase takes VetGate's permit and checks it before signing.
 * That step finishes before daily_small_use, so a free nonce spent by the
 * guarded 0.01 USDC transfer cannot turn today's purchase into HTTP 402
 * or into a second paid permit.
 */
export async function runOperatorDay(steps: {
  purchase: () => Promise<number>;
  dailySmallUse: () => Promise<number>;
}): Promise<number> {
  const buyStatus = await steps.purchase();
  const payStatus = await steps.dailySmallUse();
  return buyStatus !== 0 ? buyStatus : payStatus;
}
