import json
import sqlite3
import unittest
from unittest.mock import patch
from chat_memory_reset import ChatMemoryReset


class FakeBridge:
    def __init__(self):
        self.db = sqlite3.connect(':memory:')
        self.c = {'n8n_memory_reset_url': 'http://test/reset', 'n8n_memory_reset_header': 'x-test', 'n8n_memory_reset_token': 'test'}
        self.last_error = ''

    def query(self, sql, params=()):
        rows = self.db.execute(sql, params).fetchall()
        self.db.commit()
        return rows


class ResetTest(unittest.TestCase):
    def setUp(self):
        self.b = FakeBridge()
        self.calls = []
        self.fail = False
        def request(url, body, headers, **kwargs):
            if self.fail:
                raise TimeoutError()
            self.calls.append(body['sessionKey'])
            return {'success': True}
        self.r = ChatMemoryReset(self.b, request)
        self.a, self.other = '+6289999999991', '+6289999999992'

    @patch('chat_memory_reset.time.time', return_value=2000)
    def test_delete_clears_only_customer_and_new_session_is_isolated(self, clock):
        old = self.r.bind(self.a, {})
        other = self.r.bind(self.other, {})
        self.r.observe([{'phone': self.a, 'deletedAt': 1999000}])
        self.r.tick()
        self.assertEqual(self.calls, [old])
        self.assertNotIn(other, self.calls)
        self.assertIsNone(self.r.bind(self.a, {}))
        new = self.r.bind(self.a, {'memoryResetAt': 1999000})
        self.assertNotEqual(new, old)
        self.r.observe([{'phone': self.a, 'deletedAt': 1999000}])
        self.r.tick()
        self.assertEqual(self.calls, [old])  # Repeated polls do not reset again.
        clock.return_value = 2061
        self.r.tick()
        self.assertEqual(self.calls, [old, old])  # Late in-flight write sweep.
        self.assertNotIn(new, self.calls)

    @patch('chat_memory_reset.time.time', return_value=2000)
    def test_retry_restart_and_multiple_deletions(self, clock):
        first = self.r.bind(self.a, {})
        self.r.observe([{'phone': self.a, 'deletedAt': 1999000}])
        self.fail = True
        self.r.tick()
        self.assertEqual(self.calls, [])
        self.fail = False
        clock.return_value = 2031
        self.r.tick()
        current = self.r.bind(self.a, {'memoryResetAt': 1999000})
        # The worker can restart without forgetting pending resets or keys.
        restarted = ChatMemoryReset(self.b, self.r.request)
        restarted.observe([{'phone': self.a, 'deletedAt': 2030000}])
        restarted.tick()
        self.assertIn(first, self.calls)
        self.assertIn(current, self.calls)
        self.assertIsNone(restarted.bind(self.a, {'memoryResetAt': 1999000}))
        newest = restarted.bind(self.a, {'memoryResetAt': 2030000})
        clock.return_value = 6000
        restarted.tick()
        self.assertNotIn(newest, self.calls)
        self.assertEqual(self.b.query('SELECT COUNT(*) FROM memory_sessions WHERE retired_at>0 AND next_at<1e10')[0][0], 0)

    def test_invalid_or_cross_customer_key_is_rejected(self):
        with self.assertRaises(ValueError):
            self.r.bind(self.a, {'memorySessionKey': self.r.key(self.other)})
        with self.assertRaises(ValueError):
            self.r.observe([{'phone': 'invalid', 'deletedAt': 1}])


if __name__ == '__main__':
    unittest.main()
