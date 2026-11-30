"""Durable, customer-scoped n8n memory resets after Admin history deletion."""
import re
import threading
import time


class ChatMemoryReset:
    def __init__(self, bridge, request):
        self.bridge, self.request = bridge, request
        self.lock = threading.RLock()
        bridge.query('CREATE TABLE IF NOT EXISTS memory_sessions (session_key TEXT PRIMARY KEY, phone TEXT, cutoff INTEGER, retired_at REAL DEFAULT 0, next_at REAL DEFAULT 0, attempts INTEGER DEFAULT 0)')
        bridge.query('CREATE TABLE IF NOT EXISTS memory_deletions (phone TEXT PRIMARY KEY, cutoff INTEGER)')

    @staticmethod
    def key(phone, cutoff=0):
        if not isinstance(phone, str) or not re.fullmatch(r'\+[1-9]\d{6,14}', phone):
            raise ValueError('Invalid memory customer')
        if not isinstance(cutoff, int) or isinstance(cutoff, bool) or cutoff < 0:
            raise ValueError('Invalid memory cutoff')
        return phone[1:] + '@c.us' + ('::deleted:' + str(cutoff) if cutoff else '')

    def bind(self, phone, context):
        cutoff = context.get('memoryResetAt', 0)
        key = self.key(phone, cutoff)
        if context.get('memorySessionKey', key) != key:
            raise ValueError('Inconsistent memory session')
        with self.lock:
            rows = self.bridge.query('SELECT cutoff FROM memory_deletions WHERE phone=?', (phone,))
            if rows and rows[0][0] > cutoff:
                return None  # Stale poll captured before the deletion.
            self.bridge.query('INSERT OR IGNORE INTO memory_sessions(session_key,phone,cutoff) VALUES (?,?,?)', (key, phone, cutoff))
        return key

    def observe(self, rows):
        with self.lock:
            for row in rows:
                phone, cutoff = row.get('phone'), row.get('deletedAt')
                legacy = self.key(phone, cutoff=0)
                self.key(phone, cutoff)  # Validate before touching any session.
                if not cutoff or cutoff > int(time.time() * 1000) + 300000:
                    continue
                prior = self.bridge.query('SELECT cutoff FROM memory_deletions WHERE phone=?', (phone,))
                if prior and prior[0][0] >= cutoff:
                    continue
                now = time.time()
                # Pre-deployment sessions use the bare WhatsApp address. All
                # newer keys are registered before dispatch, so no chat is lost
                # if the connector misses several deletions while offline.
                self.bridge.query('INSERT OR IGNORE INTO memory_sessions(session_key,phone,cutoff) VALUES (?,?,0)', (legacy, phone))
                self.bridge.query('UPDATE memory_sessions SET retired_at=?,next_at=0,attempts=0 WHERE phone=? AND cutoff<?', (now, phone, cutoff))
                self.bridge.query('INSERT INTO memory_deletions(phone,cutoff) VALUES (?,?) ON CONFLICT(phone) DO UPDATE SET cutoff=excluded.cutoff', (phone, cutoff))

    def tick(self):
        url = self.bridge.c.get('n8n_memory_reset_url')
        header = self.bridge.c.get('n8n_memory_reset_header')
        token = self.bridge.c.get('n8n_memory_reset_token')
        if not url or not header or not token:
            return
        now = time.time()
        # Retry after failures, and clear again after in-flight AI executions
        # could have written their final response. Old keys can never be reused
        # because the next conversation receives a different deletion cutoff.
        due = self.bridge.query('SELECT session_key,retired_at,attempts FROM memory_sessions WHERE retired_at>0 AND next_at<=? ORDER BY next_at LIMIT 3', (now,))
        for key, retired, attempts in due:
            try:
                response = self.request(url, {'sessionKey': key}, {header: token}, timeout=12)
                if response != {'success': True}:
                    raise ValueError('Memory reset acknowledgement missing')
                # Initial clear, late-write sweep, then a final sweep after the
                # relay's one-hour generation lifetime / n8n memory expiry.
                next_at = retired + 60 if attempts == 0 else retired + 3660
                if now >= retired + 3660:
                    next_at = 9e15
                self.bridge.query('UPDATE memory_sessions SET next_at=?,attempts=attempts+1 WHERE session_key=?', (max(now + 1, next_at), key))
            except Exception as error:
                self.bridge.query('UPDATE memory_sessions SET next_at=? WHERE session_key=?', (now + 30, key))
                self.bridge.last_error = 'Chat memory reset: ' + type(error).__name__

    def run(self):
        # Reset retries must not delay manual sends or incoming chat polling.
        while True:
            try:
                if self.bridge.enabled:
                    self.tick()
            except Exception as error:
                self.bridge.last_error = 'Chat memory reset: ' + type(error).__name__
            time.sleep(5)

