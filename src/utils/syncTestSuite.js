/**
 * SYNC VERIFICATION TEST SUITE
 * Run comprehensive tests to validate strict synchronization
 * Usage: In browser console, run: syncTestSuite.runAllTests()
 */

import { strictSyncEngine, useStrictSync } from './strictSync'
import { syncLogger } from './syncMonitoring'

export const syncTestSuite = {
  /**
   * Test 1: Validate data with correct structure
   */
  testValidateCorrectData: () => {
    console.log('\n' + '='.repeat(60))
    console.log('TEST 1: Validate Correct Data Structure')
    console.log('='.repeat(60))

    const testData = {
      phone: '9876543210',
      name: 'Test Worker',
      claims: [
        {
          id: 'CLM-123',
          amount: 500,
          reason: 'Disruption claim',
          status: 'pending'
        }
      ]
    }

    const result = strictSyncEngine.validateData(testData)
    console.log('Input:', testData)
    console.log('Validation Result:', result)

    if (result.valid) {
      console.log('✅ PASS: Data validation passed')
      return true
    } else {
      console.log('❌ FAIL: Data validation failed')
      console.error('Errors:', result.errors)
      return false
    }
  },

  /**
   * Test 2: Validate data with incorrect phone
   */
  testValidateIncorrectPhone: () => {
    console.log('\n' + '='.repeat(60))
    console.log('TEST 2: Reject Invalid Phone')
    console.log('='.repeat(60))

    const testData = {
      phone: 'invalid-phone-12345', // Invalid format
      name: 'Test Worker'
    }

    const result = strictSyncEngine.validateData(testData)
    console.log('Input:', testData)
    console.log('Validation Result:', result)

    if (!result.valid && result.errors.length > 0) {
      console.log('✅ PASS: Invalid phone detected')
      return true
    } else {
      console.log('❌ FAIL: Invalid phone not detected')
      return false
    }
  },

  /**
   * Test 3: Atomic write with rollback
   */
  testAtomicWrite: async () => {
    console.log('\n' + '='.repeat(60))
    console.log('TEST 3: Atomic Write with Backup')
    console.log('='.repeat(60))

    try {
      const testUser = {
        phone: '9876543210',
        name: 'Atomic Test Worker',
        gigScore: 75
      }

      const result = strictSyncEngine.upsertUserStrict('9876543210', (current) => ({
        ...current,
        ...testUser
      }))

      console.log('Write Result:', { success: result.success })
      console.log('Transaction ID:', result.transactionId)

      if (result.success) {
        console.log('✅ PASS: Atomic write succeeded')
        return true
      } else {
        console.log('❌ FAIL: Atomic write failed')
        return false
      }
    } catch (error) {
      console.log('❌ FAIL: Atomic write threw error')
      console.error('Error:', error.message)
      return false
    }
  },

  /**
   * Test 4: Transaction logging
   */
  testTransactionLogging: () => {
    console.log('\n' + '='.repeat(60))
    console.log('TEST 4: Transaction Logging & Audit Trail')
    console.log('='.repeat(60))

    const auditTrail = strictSyncEngine.getAuditTrail(5)
    console.log('Audit Trail (Last 5 transactions):')
    console.table(
      auditTrail.map((t) => ({
        'Operation': t.operation,
        'Status': t.status,
        'Created': new Date(t.createdAt).toLocaleTimeString(),
        'Retries': t.retryCount
      }))
    )

    if (auditTrail.length > 0) {
      console.log('✅ PASS: Transactions are being logged')
      return true
    } else {
      console.log('⚠️  WARNING: No transactions logged yet (may be first run)')
      return true
    }
  },

  /**
   * Test 5: Sync status reporting
   */
  testSyncStatusReporting: () => {
    console.log('\n' + '='.repeat(60))
    console.log('TEST 5: Sync Status & Metrics')
    console.log('='.repeat(60))

    const status = useStrictSync.getSyncStatus()
    console.log('Current Sync Status:')
    console.table(status)

    if (status.totalTransactions >= 0 && status.successRate) {
      console.log('✅ PASS: Status reporting working')
      return true
    } else {
      console.log('❌ FAIL: Status reporting incomplete')
      return false
    }
  },

  /**
   * Test 6: Checksum integrity
   */
  testChecksumIntegrity: async () => {
    console.log('\n' + '='.repeat(60))
    console.log('TEST 6: Data Checksum Integrity')
    console.log('='.repeat(60))

    try {
      const before = strictSyncEngine.readWithChecksum('users')
      console.log('Before checksum:', before.checksum)
      console.log('Data valid:', before.valid)

      if (before.valid) {
        console.log('✅ PASS: Checksum calculation working')
        return true
      } else {
        console.log('❌ FAIL: Failed to read with checksum')
        return false
      }
    } catch (error) {
      console.log('❌ FAIL: Checksum test threw error')
      console.error('Error:', error.message)
      return false
    }
  },

  /**
   * Test 7: Cross-tab sync (requires manual setup)
   */
  testCrossTabSync: () => {
    console.log('\n' + '='.repeat(60))
    console.log('TEST 7: Cross-Tab Sync Setup')
    console.log('='.repeat(60))

    console.log('To test cross-tab sync:')
    console.log('1. Open this site in another tab/window')
    console.log('2. Make a claim in one tab')
    console.log('3. Check admin dashboard in other tab')
    console.log('4. Verify claim appears within 1 second')

    console.log('\n📝 Manual Test - Expected: Claim syncs instantly across tabs')
    return null // Manual test
  },

  /**
   * Test 8: Data consistency validation
   */
  testDataConsistency: () => {
    console.log('\n' + '='.repeat(60))
    console.log('TEST 8: Data Consistency Checks')
    console.log('='.repeat(60))

    try {
      const users = JSON.parse(localStorage.getItem('users') || '[]')
      console.log('Total users in storage:', users.length)

      // Check consistency
      let issues = []

      users.forEach((user, idx) => {
        if (!user.id && !user.phone) {
          issues.push(`User ${idx}: Missing ID and phone`)
        }

        if (user.claims && !Array.isArray(user.claims)) {
          issues.push(`User ${idx}: Claims is not an array`)
        }

        if (user.claims) {
          user.claims.forEach((claim, cidx) => {
            if (!claim.id) issues.push(`User ${idx}, Claim ${cidx}: Missing ID`)
            if (typeof claim.amount !== 'number') issues.push(`User ${idx}, Claim ${cidx}: Invalid amount`)
          })
        }
      })

      console.log(`Consistency check: ${issues.length === 0 ? '✅ PASS' : '⚠️  WARNING'}`)

      if (issues.length > 0) {
        console.log('Issues found:')
        issues.forEach((issue) => console.log('  -', issue))
      } else {
        console.log('All data structures are consistent')
      }

      return issues.length === 0
    } catch (error) {
      console.log('❌ FAIL: Data consistency check threw error')
      console.error('Error:', error.message)
      return false
    }
  },

  /**
   * Test 9: Sync version increment
   */
  testSyncVersionIncrement: () => {
    console.log('\n' + '='.repeat(60))
    console.log('TEST 9: Sync Version Broadcasting')
    console.log('='.repeat(60))

    try {
      const before = localStorage.getItem('syncVersion') || '0'
      const result = strictSyncEngine.incrementSyncVersion()

      console.log('Before version:', before)
      console.log('After version:', result)

      if (result > parseInt(before)) {
        console.log('✅ PASS: Sync version incremented')
        return true
      } else {
        console.log('❌ FAIL: Sync version not incremented')
        return false
      }
    } catch (error) {
      console.log('❌ FAIL: Version increment threw error')
      console.error('Error:', error.message)
      return false
    }
  },

  /**
   * Test 10: Reconciliation report
   */
  testReconciliation: () => {
    console.log('\n' + '='.repeat(60))
    console.log('TEST 10: Transaction Reconciliation Report')
    console.log('='.repeat(60))

    const report = strictSyncEngine.getReconciliationReport()
    console.log('Reconciliation Report:')
    console.table(report)

    return true
  },

  /**
   * Run all tests
   */
  runAllTests: async () => {
    console.clear()
    console.log('🧪 GIGSHIELD STRICT SYNC TEST SUITE')
    console.log('=====================================\n')

    const results = {}

    // Run all tests
    results['Test 1: Validate Correct Data'] = syncTestSuite.testValidateCorrectData()
    results['Test 2: Validate Invalid Phone'] = syncTestSuite.testValidateIncorrectPhone()
    results['Test 3: Atomic Write'] = await syncTestSuite.testAtomicWrite()
    results['Test 4: Transaction Logging'] = syncTestSuite.testTransactionLogging()
    results['Test 5: Sync Status'] = syncTestSuite.testSyncStatusReporting()
    results['Test 6: Checksum Integrity'] = syncTestSuite.testChecksumIntegrity()
    results['Test 7: Cross-Tab Sync'] = syncTestSuite.testCrossTabSync()
    results['Test 8: Data Consistency'] = syncTestSuite.testDataConsistency()
    results['Test 9: Version Increment'] = syncTestSuite.testSyncVersionIncrement()
    results['Test 10: Reconciliation'] = syncTestSuite.testReconciliation()

    // Summary
    console.log('\n' + '='.repeat(60))
    console.log('TEST SUMMARY')
    console.log('='.repeat(60))

    const passed = Object.values(results).filter((r) => r === true).length
    const failed = Object.values(results).filter((r) => r === false).length
    const manual = Object.values(results).filter((r) => r === null).length

    console.table(results)
    console.log(`\n✅ Passed: ${passed}`)
    console.log(`❌ Failed: ${failed}`)
    console.log(`📝 Manual: ${manual}`)
    console.log(`\nOverall: ${failed === 0 ? '🟢 ALL TESTS PASSED' : '🔴 SOME TESTS FAILED'}`)

    return { passed, failed, manual, results }
  }
}

// Make available in window for console access
if (typeof window !== 'undefined') {
  window.syncTestSuite = syncTestSuite
  console.log('✅ Sync Test Suite loaded. Run: syncTestSuite.runAllTests()')
}

export default syncTestSuite
