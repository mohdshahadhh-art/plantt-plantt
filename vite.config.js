import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

// Store sync data outside the Vite project directory so saving state NEVER triggers HMR reloads
const CLOUD_DATA_FILE = path.join(os.tmpdir(), 'chene-plant-care-cloud-store.json')

// Real-Time Cloud Synchronization Server Plugin
function cloudSyncPlugin() {
  const sseClients = new Set()

  function loadCloudData() {
    try {
      if (fs.existsSync(CLOUD_DATA_FILE)) {
        const raw = fs.readFileSync(CLOUD_DATA_FILE, 'utf-8')
        return JSON.parse(raw)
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

  return {
    name: 'cloud-sync-server',
    configureServer(server) {
      // Middleware for API routes
      server.middlewares.use((req, res, next) => {
        // Enable CORS for mobile devices on local network
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

        if (req.method === 'OPTIONS') {
          res.statusCode = 204
          res.end()
          return
        }

        // 1. Real-time Server-Sent Events (SSE) stream
        if (req.url === '/api/sync/events') {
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
        if (req.url.startsWith('/api/sync') && req.method === 'GET') {
          const urlObj = new URL(req.url, 'http://localhost:5173')
          const reqUserId = urlObj.searchParams.get('userId') || 'guest'
          const userStore = cloudStoresByUser[reqUserId] || null

          res.setHeader('Content-Type', 'application/json')
          res.statusCode = 200
          res.end(JSON.stringify({
            success: true,
            data: userStore,
            updatedAt: userStore?.updatedAt || new Date().toISOString()
          }))
          return
        }

        // 3. POST updated user-scoped cloud data
        if (req.url === '/api/sync' && req.method === 'POST') {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', () => {
            try {
              const payload = JSON.parse(body || '{}')
              const reqUserId = payload.userId || payload.user?.email || payload.user?.id || 'guest'

              cloudStoresByUser[reqUserId] = {
                ...(cloudStoresByUser[reqUserId] || {}),
                ...(payload.plants !== undefined && { plants: payload.plants }),
                ...(payload.activityLogs !== undefined && { activityLogs: payload.activityLogs }),
                ...(payload.settings !== undefined && { settings: payload.settings }),
                ...(payload.user !== undefined && { user: payload.user }),
                updatedAt: new Date().toISOString()
              }
              saveCloudData(cloudStoresByUser)

              // Broadcast update to all connected mobile & desktop devices for this user
              const broadcastMsg = `data: ${JSON.stringify({ 
                type: 'sync_update', 
                data: cloudStoresByUser[reqUserId], 
                targetUserId: reqUserId,
                senderId: payload.senderId || 'unknown',
                updatedAt: cloudStoresByUser[reqUserId].updatedAt 
              })}\n\n`

              for (const client of sseClients) {
                try {
                  client.write(broadcastMsg)
                } catch (err) {
                  sseClients.delete(client)
                }
              }

              res.setHeader('Content-Type', 'application/json')
              res.statusCode = 200
              res.end(JSON.stringify({ success: true, updatedAt: cloudStoresByUser[reqUserId].updatedAt }))
            } catch (err) {
              res.statusCode = 400
              res.end(JSON.stringify({ success: false, error: err.message }))
            }
          })
          return
        }

        // 4. Mock / Verified Google Auth API
        if (req.url === '/api/auth/google' && req.method === 'POST') {
          let body = ''
          req.on('data', chunk => { body += chunk })
          req.on('end', () => {
            try {
              const data = JSON.parse(body || '{}')
              const userProfile = {
                id: data.id || `google-user-${Date.now()}`,
                name: data.name || 'Google User',
                email: data.email || 'user@gmail.com',
                picture: data.picture || '/default-avatar.jpg',
                authProvider: 'google',
                verified: true,
                role: 'Botanical Curator',
                lastLogin: new Date().toISOString()
              }

              cloudStore.user = userProfile
              saveCloudData(cloudStore)

              res.setHeader('Content-Type', 'application/json')
              res.statusCode = 200
              res.end(JSON.stringify({ success: true, user: userProfile }))
            } catch (err) {
              res.statusCode = 400
              res.end(JSON.stringify({ success: false, error: err.message }))
            }
          })
          return
        }

        next()
      })
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
    cloudSyncPlugin()
  ],
  server: {
    port: 5173,
    host: true,
    watch: {
      ignored: [
        '**/cloud-data-store.json',
        '**/.cloud-data-store.json',
        '**/cloud-data*.json',
        '**/chene-*.json'
      ]
    }
  }
})
