import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createSchedulerEngine, normalizeUserId } from './server/schedulerEngine.js'

// Store sync data outside the Vite project directory so saving state NEVER triggers HMR reloads
const CLOUD_DATA_FILE = path.join(os.tmpdir(), 'chene-plant-care-cloud-store.json')

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', chunk => {
      body += chunk
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error('Payload too large'))
      }
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'))
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

function sendJson(res, statusCode, payload) {
  res.setHeader('Content-Type', 'application/json')
  res.statusCode = statusCode
  res.end(JSON.stringify(payload))
}

// Real-Time Cloud Sync & Persistent Reminder Scheduler Server Plugin
function cloudSyncPlugin(env) {
  const sseClients = new Set()

  function loadCloudData() {
    try {
      if (fs.existsSync(CLOUD_DATA_FILE)) {
        return JSON.parse(fs.readFileSync(CLOUD_DATA_FILE, 'utf-8'))
      }
    } catch (e) {
      console.warn('[CloudSync] Error loading cloud data file:', e.message)
    }
    return null
  }

  function saveCloudData(data) {
    try {
      fs.writeFileSync(CLOUD_DATA_FILE, JSON.stringify(data, null, 2), 'utf-8')
    } catch (e) {
      console.warn('[CloudSync] Error writing cloud data file:', e.message)
    }
  }

  let cloudStoresByUser = loadCloudData() || {}

  function broadcastSse(payloadObj) {
    const msg = `data: ${JSON.stringify(payloadObj)}\n\n`
    for (const client of sseClients) {
      try {
        client.write(msg)
      } catch {
        sseClients.delete(client)
      }
    }
  }

  const scheduler = createSchedulerEngine({
    supabaseUrl: env.VITE_SUPABASE_URL || '',
    supabaseAnonKey: env.VITE_SUPABASE_ANON_KEY || '',
    resendApiKey: env.RESEND_API_KEY || '',
    gmailUser: env.GMAIL_USER || '',
    gmailAppPassword: env.GMAIL_APP_PASSWORD || '',
    smtpHost: env.SMTP_HOST || '',
    smtpPort: env.SMTP_PORT || '',
    smtpUser: env.SMTP_USER || '',
    smtpPass: env.SMTP_PASS || '',
    smtpFrom: env.SMTP_FROM || '',
    webhookUrl: env.NOTIFICATION_WEBHOOK_URL || '',
    appUrl: env.APP_URL || 'http://localhost:5173',
    onEvents: (createdNotifications) => {
      // Group by user and push live SSE notifications to any connected tabs
      const byUser = {}
      for (const notif of createdNotifications) {
        if (!byUser[notif.user_id]) byUser[notif.user_id] = []
        byUser[notif.user_id].push(notif)
      }
      for (const [targetUserId, notifications] of Object.entries(byUser)) {
        broadcastSse({
          type: 'notification_created',
          targetUserId,
          notifications,
          timestamp: new Date().toISOString()
        })
      }
    }
  })

  return {
    name: 'cloud-sync-server',
    configureServer(server) {
      // Persistent server-side scheduler loop (runs every 60s even when browser tabs are closed)
      const schedulerInterval = setInterval(async () => {
        try {
          scheduler.runDueScheduler()
          await scheduler.processEmailReminders()
        } catch (err) {
          console.warn('[SchedulerCron] Tick error:', err.message)
        }
      }, 60 * 1000)

      server.httpServer?.on('close', () => {
        clearInterval(schedulerInterval)
      })

      // Middleware for API routes
      server.middlewares.use(async (req, res, next) => {
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-User-Id')

        if (req.method === 'OPTIONS') {
          res.statusCode = 204
          res.end()
          return
        }

        const urlObj = new URL(req.url, 'http://localhost:5173')
        const pathname = urlObj.pathname
        const queryUserId = urlObj.searchParams.get('userId') || req.headers['x-user-id'] || ''

        try {
          // 1. Real-time Server-Sent Events (SSE) stream
          if (pathname === '/api/sync/events' && req.method === 'GET') {
            res.writeHead(200, {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive',
              'Access-Control-Allow-Origin': '*'
            })
            res.write(`data: ${JSON.stringify({ type: 'connected', updatedAt: new Date().toISOString() })}\n\n`)

            sseClients.add(res)
            req.on('close', () => {
              sseClients.delete(res)
            })
            return
          }

          // 2. GET current user-scoped cloud data
          if (pathname === '/api/sync' && req.method === 'GET') {
            const reqUserId = normalizeUserId(queryUserId || 'guest')
            const userStore = cloudStoresByUser[reqUserId] || null
            return sendJson(res, 200, {
              success: true,
              data: userStore,
              updatedAt: userStore?.updatedAt || new Date().toISOString()
            })
          }

          // 3. POST updated user-scoped cloud data
          if (pathname === '/api/sync' && req.method === 'POST') {
            const payload = await readJsonBody(req)
            const reqUserId = normalizeUserId(payload.userId || payload.user?.email || payload.user?.id || 'guest')

            cloudStoresByUser[reqUserId] = {
              ...(cloudStoresByUser[reqUserId] || {}),
              ...(payload.plants !== undefined && { plants: payload.plants }),
              ...(payload.activityLogs !== undefined && { activityLogs: payload.activityLogs }),
              ...(payload.settings !== undefined && { settings: payload.settings }),
              ...(payload.user !== undefined && { user: payload.user }),
              updatedAt: new Date().toISOString()
            }
            saveCloudData(cloudStoresByUser)

            const loginEmail = payload.user?.email || (reqUserId.includes('@') ? reqUserId : '')
            if (loginEmail) {
              scheduler.bindLoginEmail(reqUserId, loginEmail, payload.timezone || 'UTC')
            }
            if (Array.isArray(payload.plants)) {
              scheduler.syncPlantSchedules(reqUserId, payload.plants, {
                isWinterMode: Boolean(payload.settings?.winterMode)
              })
            }

            broadcastSse({
              type: 'sync_update',
              data: cloudStoresByUser[reqUserId],
              targetUserId: reqUserId,
              senderId: payload.senderId || 'unknown',
              updatedAt: cloudStoresByUser[reqUserId].updatedAt
            })

            return sendJson(res, 200, { success: true, updatedAt: cloudStoresByUser[reqUserId].updatedAt })
          }

          // 4. Google Auth profile persistence
          if (pathname === '/api/auth/google' && req.method === 'POST') {
            const data = await readJsonBody(req)
            const userProfile = {
              id: data.id || `google-user-${Date.now()}`,
              name: data.name || 'Google User',
              email: data.email || 'user@gmail.com',
              picture: data.picture || '/default-avatar.jpg',
              authProvider: 'google',
              verified: true,
              role: 'Collection Curator',
              lastLogin: new Date().toISOString()
            }
            const reqUserId = normalizeUserId(userProfile.email || userProfile.id)
            if (userProfile.email) {
              scheduler.bindLoginEmail(reqUserId, userProfile.email)
            }
            cloudStoresByUser[reqUserId] = {
              ...(cloudStoresByUser[reqUserId] || {}),
              user: userProfile,
              updatedAt: new Date().toISOString()
            }
            saveCloudData(cloudStoresByUser)
            return sendJson(res, 200, { success: true, user: userProfile })
          }

          // 5. Notification Preferences GET / PUT
          if (pathname === '/api/preferences' && req.method === 'GET') {
            const userId = normalizeUserId(queryUserId || 'guest')
            const tz = urlObj.searchParams.get('timezone') || 'UTC'
            const loginEmail = urlObj.searchParams.get('email') || ''
            if (loginEmail || userId.includes('@')) {
              scheduler.bindLoginEmail(userId, loginEmail, tz)
            }
            return sendJson(res, 200, {
              success: true,
              preferences: scheduler.getPreferences(userId, tz),
              emailStatus: scheduler.getEmailStatus(userId)
            })
          }

          if (pathname === '/api/preferences' && req.method === 'PUT') {
            const payload = await readJsonBody(req)
            const userId = normalizeUserId(payload.userId || queryUserId || 'guest')
            const result = scheduler.updatePreferences(userId, payload.preferences || payload)
            if (result.error) return sendJson(res, result.status, { success: false, error: result.error })
            return sendJson(res, 200, { success: true, preferences: result.preferences })
          }

          // 6. Notifications Collection & Batch Operations
          if (pathname === '/api/notifications' && req.method === 'GET') {
            const userId = normalizeUserId(queryUserId || 'guest')
            const result = scheduler.getNotifications(userId)
            return sendJson(res, 200, { success: true, ...result })
          }

          if (pathname === '/api/notifications' && req.method === 'DELETE') {
            const userId = normalizeUserId(queryUserId || 'guest')
            const result = scheduler.clearNotifications(userId)
            return sendJson(res, 200, { success: true, ...result })
          }

          if (pathname === '/api/notifications/sync-schedules' && req.method === 'POST') {
            const payload = await readJsonBody(req)
            const userId = normalizeUserId(payload.userId || queryUserId || 'guest')
            if (payload.userEmail || userId.includes('@')) {
              scheduler.bindLoginEmail(userId, payload.userEmail || '', payload.timezone || 'UTC')
            }
            const result = scheduler.syncPlantSchedules(userId, payload.plants, {
              isWinterMode: Boolean(payload.isWinterMode),
              timezone: payload.timezone
            })
            if (result.error) return sendJson(res, result.status, { success: false, error: result.error })
            return sendJson(res, 200, { success: true, ...result, emailStatus: scheduler.getEmailStatus(userId) })
          }

          if (pathname === '/api/notifications/mark-all-read' && req.method === 'POST') {
            const payload = await readJsonBody(req)
            const userId = normalizeUserId(payload.userId || queryUserId || 'guest')
            return sendJson(res, 200, { success: true, ...scheduler.markAllRead(userId) })
          }

          if (pathname === '/api/notifications/complete-care' && req.method === 'POST') {
            const payload = await readJsonBody(req)
            const userId = normalizeUserId(payload.userId || queryUserId || 'guest')
            if (!payload.plantId || !payload.careType) {
              return sendJson(res, 400, { success: false, error: 'plantId and careType are required.' })
            }
            const result = scheduler.completeCareAction(userId, payload)
            return sendJson(res, 200, { success: true, ...result })
          }

          if (pathname === '/api/notifications/test-email' && req.method === 'POST') {
            const payload = await readJsonBody(req)
            const userId = normalizeUserId(payload.userId || queryUserId || 'guest')
            const prefs = scheduler.getPreferences(userId)
            const targetEmail = payload.email || prefs.email_address
            const dispatchResult = await scheduler.dispatchEmailReminder(
              { ...prefs, email_enabled: true, email_address: targetEmail },
              {
                title: 'Chène Botanical — Test Email Reminder',
                message: 'Your plant care email reminder channel is connected and working.',
                plant_name: 'Chène Conservatory',
                status: 'due',
                scheduled_at: new Date().toISOString()
              }
            )
            return sendJson(res, 200, {
              success: dispatchResult.sent,
              configured: dispatchResult.configured,
              provider: dispatchResult.provider,
              to: dispatchResult.to,
              emailStatus: scheduler.getEmailStatus(userId),
              message: dispatchResult.sent
                ? `Test email dispatched via ${dispatchResult.provider} to ${dispatchResult.to}!`
                : !dispatchResult.configured
                  ? 'Email server credentials missing in .env. Add GMAIL_USER & GMAIL_APP_PASSWORD (or RESEND_API_KEY / SMTP_HOST) and restart npm run dev.'
                  : dispatchResult.reason || 'Email delivery failed.'
            })
          }

          if (pathname === '/api/notifications/send-pending-email' && req.method === 'POST') {
            const payload = await readJsonBody(req)
            const userId = normalizeUserId(payload.userId || queryUserId || 'guest')
            const result = await scheduler.sendPendingSummaryToEmail(userId, payload.email || null)
            return sendJson(res, 200, {
              success: result.sent,
              ...result,
              emailStatus: scheduler.getEmailStatus(userId),
              message: result.sent
                ? `Sent ${result.pendingCount} pending task${result.pendingCount === 1 ? '' : 's'} to ${result.to} via ${result.provider}.`
                : result.pendingCount === 0
                  ? 'All plant care tasks are currently up to date — no pending reminders to email.'
                  : !result.configured
                    ? `Found ${result.pendingCount} pending task(s) for ${result.to || 'your account'}, but no email transport is configured in .env yet (add GMAIL_USER + GMAIL_APP_PASSWORD or RESEND_API_KEY).`
                    : result.reason || 'Failed to send pending email.'
            })
          }

          // Single notification PATCH / DELETE: /api/notifications/:id
          if (pathname.startsWith('/api/notifications/') && pathname.split('/').length === 4) {
            const notifId = decodeURIComponent(pathname.split('/')[3])
            if (req.method === 'PATCH') {
              const payload = await readJsonBody(req)
              const userId = normalizeUserId(payload.userId || queryUserId || 'guest')
              const result = scheduler.updateNotification(userId, notifId, payload)
              if (result.error) return sendJson(res, result.status, { success: false, error: result.error })
              return sendJson(res, 200, { success: true, notification: result.notification })
            }
            if (req.method === 'DELETE') {
              const userId = normalizeUserId(queryUserId || 'guest')
              const result = scheduler.deleteNotification(userId, notifId)
              if (result.error) return sendJson(res, result.status, { success: false, error: result.error })
              return sendJson(res, 200, { success: true, deletedId: result.deletedId })
            }
          }

          // 7. Reminder Schedules & Custom Reminders
          if (pathname === '/api/schedules' && req.method === 'GET') {
            const userId = normalizeUserId(queryUserId || 'guest')
            return sendJson(res, 200, { success: true, schedules: scheduler.getSchedules(userId) })
          }

          if (pathname === '/api/schedules/custom' && req.method === 'POST') {
            const payload = await readJsonBody(req)
            const userId = normalizeUserId(payload.userId || queryUserId || 'guest')
            const result = scheduler.createCustomReminder(userId, payload)
            if (result.error) return sendJson(res, result.status, { success: false, error: result.error })
            return sendJson(res, 201, { success: true, ...result })
          }

          if (pathname.startsWith('/api/schedules/') && pathname.split('/').length === 4) {
            const scheduleId = decodeURIComponent(pathname.split('/')[3])
            if (req.method === 'PATCH') {
              const payload = await readJsonBody(req)
              const userId = normalizeUserId(payload.userId || queryUserId || 'guest')
              const result = scheduler.toggleScheduleActive(userId, scheduleId, payload.is_active)
              if (result.error) return sendJson(res, result.status, { success: false, error: result.error })
              return sendJson(res, 200, { success: true, schedule: result.schedule })
            }
            if (req.method === 'DELETE') {
              const userId = normalizeUserId(queryUserId || 'guest')
              const result = scheduler.deleteSchedule(userId, scheduleId)
              if (result.error) return sendJson(res, result.status, { success: false, error: result.error })
              return sendJson(res, 200, { success: true, deletedId: result.deletedId })
            }
          }

          // 7b. Scheduled Email Reminders CRUD (Automatic 3x/day + Custom Time-Based)
          if (pathname === '/api/email-reminders' && req.method === 'GET') {
            const userId = normalizeUserId(queryUserId || 'guest')
            const loginEmail = urlObj.searchParams.get('email') || ''
            const tz = urlObj.searchParams.get('timezone') || 'Asia/Kolkata'
            if (loginEmail || userId.includes('@')) {
              scheduler.bindLoginEmail(userId, loginEmail, tz)
            }
            scheduler.ensureDailyRandomEmailJobs(userId)
            return sendJson(res, 200, { success: true, ...scheduler.getEmailReminders(userId) })
          }

          if (pathname === '/api/email-reminders' && req.method === 'POST') {
            const payload = await readJsonBody(req)
            const userId = normalizeUserId(payload.userId || queryUserId || 'guest')
            const result = scheduler.createCustomEmailReminder(userId, payload)
            if (result.error) return sendJson(res, result.status, { success: false, error: result.error })
            return sendJson(res, 201, {
              success: true,
              reminder: result.reminder,
              ...scheduler.getEmailReminders(userId)
            })
          }

          if (pathname.startsWith('/api/email-reminders/') && pathname.split('/').length === 4) {
            const reminderId = decodeURIComponent(pathname.split('/')[3])
            if (req.method === 'PATCH') {
              const payload = await readJsonBody(req)
              const userId = normalizeUserId(payload.userId || queryUserId || 'guest')
              const result =
                payload.action === 'cancel'
                  ? scheduler.cancelEmailReminder(userId, reminderId, payload.reason)
                  : scheduler.updateCustomEmailReminder(userId, reminderId, payload)
              if (result.error) return sendJson(res, result.status, { success: false, error: result.error })
              return sendJson(res, 200, {
                success: true,
                reminder: result.reminder,
                ...scheduler.getEmailReminders(userId)
              })
            }
            if (req.method === 'DELETE') {
              const userId = normalizeUserId(queryUserId || 'guest')
              const result = scheduler.deleteEmailReminder(userId, reminderId)
              if (result.error) return sendJson(res, result.status, { success: false, error: result.error })
              return sendJson(res, 200, {
                success: true,
                deletedId: result.deletedId,
                ...scheduler.getEmailReminders(userId)
              })
            }
          }

          // 8. Manual / Cron Scheduler Trigger
          if ((pathname === '/api/scheduler/run' || pathname === '/api/cron/run-reminders') && (req.method === 'POST' || req.method === 'GET')) {
            const payload = req.method === 'POST' ? await readJsonBody(req) : {}
            const targetUser = payload.userId || urlObj.searchParams.get('userId') || null
            const result = scheduler.runDueScheduler({
              targetUserId: targetUser || null,
              bypassQuietHours: Boolean(payload.bypassQuietHours)
            })
            const emailResult = await scheduler.processEmailReminders({
              targetUserId: targetUser || null
            })
            return sendJson(res, 200, { success: true, ...result, emailResult })
          }
        } catch (err) {
          return sendJson(res, 400, { success: false, error: err.message })
        }

        next()
      })
    }
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [
      tailwindcss(),
      react(),
      cloudSyncPlugin(env)
    ],
    server: {
      port: 5173,
      host: true,
      watch: {
        ignored: [
          '**/cloud-data-store.json',
          '**/.cloud-data-store.json',
          '**/cloud-data*.json',
          '**/chene-*.json',
          '**/server/**'
        ]
      }
    }
  }
})
