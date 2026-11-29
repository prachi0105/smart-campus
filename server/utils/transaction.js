import mongoose from 'mongoose';

/**
 * Execute multi-document operations inside a MongoDB transaction when supported
 * (replica set / mongos), falling back cleanly on standalone MongoDB instances.
 */
export async function runInTransaction(workFn) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return { result, usedTransaction: true };
  } catch (err) {
    const msg = String(err?.message || '');
    const isStandaloneUnsupported =
      err?.code === 20 ||
      msg.includes('Transaction numbers are only allowed on a replica set member') ||
      msg.includes('sessions are not supported');

    if (isStandaloneUnsupported) {
      const result = await workFn(null);
      return { result, usedTransaction: false };
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
